import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import { GoogleGenerativeAI } from '@google/generative-ai'
import { initializeApp, cert, getApps } from 'firebase-admin/app'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'
import axios from 'axios'
import cosineSimilarity from 'cosine-similarity'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 3001

// Initialize Firebase Admin
let adminApp
let db

try {
  if (!getApps().length) {
    if (process.env.FIREBASE_SERVICE_ACCOUNT) {
      const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
      adminApp = initializeApp({ credential: cert(serviceAccount) })
    } else {
      adminApp = initializeApp()
    }
  } else {
    adminApp = getApps()[0]
  }
  db = getFirestore(adminApp)
} catch (err) {
  console.warn('Firebase Admin initialization failed:', err.message)
}

// Initialize Gemini
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '')

app.use(cors())
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// API Routes
app.get('/api/events', async (req, res) => {
  try {
    const timeRange = req.query.timeRange || '24h'
    const [gdacsRes, usgsRes, noaaRes] = await Promise.allSettled([
      fetchGDACSEvents(timeRange),
      fetchUSGSEarthquakes(timeRange),
      fetchNOAAAlerts(),
    ])
    
    const events = []
    if (gdacsRes.status === 'fulfilled') events.push(...gdacsRes.value)
    if (usgsRes.status === 'fulfilled') events.push(...usgsRes.value)
    if (noaaRes.status === 'fulfilled') events.push(...noaaRes.value)
    
    res.json(events)
  } catch (err) {
    console.error('Events fetch error:', err)
    res.status(500).json({ error: 'Failed to fetch events' })
  }
})

app.get('/api/reports', async (req, res) => {
  try {
    if (!db) return res.json(getMockReports())
    
    const snapshot = await db.collection('reports')
      .orderBy('timestamp', 'desc')
      .limit(100)
      .get()
    
    const reports = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
    res.json(reports)
  } catch (err) {
    console.error('Reports fetch error:', err)
    res.json(getMockReports())
  }
})

app.post('/api/reports', async (req, res) => {
  try {
    if (!req.body) {
      return res.status(400).json({ error: 'No data provided' })
    }
    
    const { description, category, lat, lng, photo } = req.body
    
    if (!description?.trim()) {
      return res.status(400).json({ error: 'Description is required' })
    }
    
    // Analyze with Gemini
    const analysis = await analyzeReport(description, photo)
    
    const report = {
      description: description.trim(),
      category: category || analysis.category,
      location: lat && lng ? { lat: parseFloat(lat), lng: parseFloat(lng) } : null,
      photoUrl: photo || null,
      timestamp: new Date().toISOString(),
      reporter: 'citizen',
      status: 'pending',
      aiAnalysis: analysis,
      createdAt: FieldValue.serverTimestamp(),
    }
    
    let reportId
    if (db) {
      const docRef = await db.collection('reports').add(report)
      reportId = docRef.id
    } else {
      reportId = `mock-${Date.now()}`
    }
    
    res.json({ id: reportId, ...report, aiAnalysis: analysis })
  } catch (err) {
    console.error('Report creation error:', err)
    res.status(500).json({ error: 'Failed to create report' })
  }
})

app.patch('/api/reports/:id', async (req, res) => {
  try {
    const { id } = req.params
    const { status } = req.body
    
    if (!['pending', 'acknowledged', 'resolved'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' })
    }
    
    if (db) {
      await db.collection('reports').doc(id).update({ status, updatedAt: FieldValue.serverTimestamp() })
    }
    
    res.json({ success: true })
  } catch (err) {
    console.error('Report update error:', err)
    res.status(500).json({ error: 'Failed to update report' })
  }
})

app.post('/api/reports/analyze', async (req, res) => {
  try {
    const { description, photo } = req.body
    if (!description?.trim()) {
      return res.status(400).json({ error: 'Description required' })
    }
    const analysis = await analyzeReport(description, photo)
    res.json(analysis)
  } catch (err) {
    console.error('Analysis error:', err)
    res.status(500).json({ error: 'Analysis failed' })
  }
})

app.post('/api/ai/summarize-event', async (req, res) => {
  try {
    const { event } = req.body
    if (!event) return res.status(400).json({ error: 'Event required' })
    
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' })
    const prompt = `Summarize this disaster event in one clear sentence for the public:
Title: ${event.title}
Type: ${event.type}
Location: ${event.location}
Date: ${event.date}
Magnitude: ${event.magnitude || 'N/A'}
Description: ${event.description || 'N/A'}

Provide a concise, actionable summary.`
    
    const result = await model.generateContent(prompt)
    const summary = result.response.text().trim()
    
    res.json({ summary })
  } catch (err) {
    console.error('Summary error:', err)
    res.status(500).json({ error: 'Summary generation failed' })
  }
})

app.post('/api/copilot/chat', async (req, res) => {
  try {
    const { message, history = [] } = req.body
    if (!message?.trim()) {
      return res.status(400).json({ error: 'Message required' })
    }
    
    // Get relevant context from RAG
    const context = await getRAGContext(message)
    
    // Get relevant live events
    const events = await fetchRelevantEvents(message)
    
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' })
    
    const systemPrompt = `You are the Disaster Intelligence Copilot, an AI assistant for disaster response.
Answer ONLY using the provided context. If the context doesn't contain relevant information, say so.
Cite which guideline/document you drew from. Be concise, actionable, and empathetic.
Current time: ${new Date().toISOString()}`
    
    const userPrompt = `User question: ${message}

CONTEXT FROM GUIDELINES:
${context || 'No relevant guidelines found.'}

RELEVANT LIVE EVENTS:
${events.length > 0 ? events.map(e => `- ${e.title} (${e.type}) at ${e.location} - ${e.severity}`).join('\n') : 'No relevant live events.'}

Recent conversation:
${history.slice(-4).map(h => `${h.role}: ${h.content}`).join('\n')}

Provide a helpful, grounded response.`
    
    const result = await model.generateContent([systemPrompt, userPrompt])
    const answer = result.response.text().trim()
    
    res.json({ 
      answer,
      sources: context ? [{ source: 'guidelines', relevance: 0.8 }] : [],
    })
  } catch (err) {
    console.error('Chat error:', err)
    res.status(500).json({ error: 'Chat failed' })
  }
})

app.get('/api/alerts/surge', async (req, res) => {
  try {
    const alerts = await detectSurgeAlerts()
    res.json(alerts)
  } catch (err) {
    console.error('Surge detection error:', err)
    res.json([])
  }
})

// Helper functions
async function fetchEONETEvents(timeRange) {
  const params = { days: timeRange === '24h' ? 1 : timeRange === '7d' ? 7 : 30, status: 'open' }
  const url = `https://eonet.gsfc.nasa.gov/api/v3/events?${new URLSearchParams(params)}`
  
  try {
    const response = await axios.get(url, { timeout: 10000 })
    return transformEONETEvents(response.data.events || [])
  } catch (err) {
    console.warn('EONET fetch failed:', err.message)
    return []
  }
}

async function fetchUSGSEarthquakes(timeRange) {
  const feedMap = { '24h': 'all_day.geojson', '7d': 'all_week.geojson', '30d': 'all_month.geojson' }
  const feed = feedMap[timeRange] || 'all_day.geojson'
  const url = `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/${feed}`
  
  try {
    const response = await axios.get(url, { timeout: 10000 })
    return transformUSGSEvents(response.data.features || [])
  } catch (err) {
    console.warn('USGS fetch failed:', err.message)
    return []
  }
}

async function fetchNOAAAlerts() {
  // NOAA/NWS Active Weather Alerts — free, no API key
  const url = 'https://api.weather.gov/alerts/active?status=actual&message_type=alert&urgency=Immediate,Expected'
  try {
    const response = await axios.get(url, {
      timeout: 10000,
      headers: { 'User-Agent': 'DisasterIntelligence/1.0 (hackathon)' },
    })
    return transformNOAAAlerts(response.data.features || [])
  } catch (err) {
    console.warn('NOAA fetch failed:', err.message)
    return []
  }
}

function extractPointFromGeometry(geometries) {
  if (!geometries || geometries.length === 0) return null
  // Prefer the most recent geometry entry
  for (let i = geometries.length - 1; i >= 0; i--) {
    const g = geometries[i]
    if (!g.coordinates) continue
    if (g.type === 'Point') return g
    // Polygon: use the centroid of the first ring
    if ((g.type === 'Polygon' || Array.isArray(g.coordinates[0])) && g.coordinates[0]?.length) {
      const ring = Array.isArray(g.coordinates[0][0]) ? g.coordinates[0] : g.coordinates
      const lons = ring.map(p => p[0])
      const lats = ring.map(p => p[1])
      const centroidLon = (Math.min(...lons) + Math.max(...lons)) / 2
      const centroidLat = (Math.min(...lats) + Math.max(...lats)) / 2
      return { ...g, type: 'Point', coordinates: [centroidLon, centroidLat] }
    }
  }
  return null
}

function transformEONETEvents(events) {
  const HAZARD_CATEGORIES = {
    'Wildfires': 'Wildfire',
    'Floods': 'Flood',
    'Severe Storms': 'Storm',
    'Volcanoes': 'Volcano',
    'Landslides': 'Landslide',
    'Drought': 'Drought',
    'Extreme Temperatures': 'ExtremeTemperature',
    'Sea and Lake Ice': 'ExtremeTemperature',
    'Earthquakes': 'Earthquake',
  }
  
  return events
    .filter(e => e.categories?.length)
    .map(e => {
      const cat = e.categories[0]
      const type = HAZARD_CATEGORIES[cat.title] || cat.title
      const geom = extractPointFromGeometry(e.geometries)
      if (!geom) return null
      return {
        id: `eonet-${e.id}`,
        source: 'EONET',
        type,
        category: cat.title,
        title: e.title,
        description: e.description,
        geometry: { type: 'Point', coordinates: geom.coordinates },
        location: `${geom.coordinates[1].toFixed(2)}°, ${geom.coordinates[0].toFixed(2)}°`,
        date: geom.date ? new Date(geom.date).toISOString() : new Date().toISOString(),
        magnitude: geom.magnitudeValue ? `${geom.magnitudeValue} ${geom.magnitudeUnit || ''}`.trim() : null,
        severity: estimateSeverity(type, geom.magnitudeValue),
        url: e.sources?.[0]?.url || e.link,
      }
    })
    .filter(Boolean)
}

function transformNOAAAlerts(features) {
  const EVENT_TYPE_MAP = {
    'Tornado Warning':          'Storm',
    'Tornado Watch':            'Storm',
    'Hurricane Warning':        'Storm',
    'Hurricane Watch':          'Storm',
    'Tropical Storm Warning':   'Storm',
    'Tropical Storm Watch':     'Storm',
    'Severe Thunderstorm':      'Storm',
    'Flash Flood Warning':      'Flood',
    'Flash Flood Watch':        'Flood',
    'Flood Warning':            'Flood',
    'Flood Watch':              'Flood',
    'Winter Storm Warning':     'ExtremeTemperature',
    'Blizzard Warning':         'ExtremeTemperature',
    'Extreme Cold Warning':     'ExtremeTemperature',
    'Excessive Heat Warning':   'ExtremeTemperature',
    'Fire Weather Watch':       'Wildfire',
    'Red Flag Warning':         'Wildfire',
    'Tsunami Warning':          'Storm',
  }

  const SEVERITY_MAP = { Extreme: 'critical', Severe: 'high', Moderate: 'medium', Minor: 'low' }

  return features
    .filter(f => f.geometry && f.properties)
    .map(f => {
      const p = f.properties
      const eventType = Object.keys(EVENT_TYPE_MAP).find(k => (p.event || '').includes(k))
      const type = EVENT_TYPE_MAP[eventType] || 'Storm'

      // Extract centroid from polygon geometry
      let coords = null
      if (f.geometry.type === 'Point') {
        coords = f.geometry.coordinates
      } else if (f.geometry.type === 'Polygon' && f.geometry.coordinates[0]) {
        const ring = f.geometry.coordinates[0]
        const lons = ring.map(c => c[0])
        const lats = ring.map(c => c[1])
        coords = [
          (Math.min(...lons) + Math.max(...lons)) / 2,
          (Math.min(...lats) + Math.max(...lats)) / 2,
        ]
      } else if (f.geometry.type === 'MultiPolygon' && f.geometry.coordinates[0]?.[0]) {
        const ring = f.geometry.coordinates[0][0]
        const lons = ring.map(c => c[0])
        const lats = ring.map(c => c[1])
        coords = [
          (Math.min(...lons) + Math.max(...lons)) / 2,
          (Math.min(...lats) + Math.max(...lats)) / 2,
        ]
      }

      if (!coords) return null

      return {
        id: `noaa-${f.id || p.id}`,
        source: 'NOAA/NWS',
        type,
        category: p.event || 'Severe Weather',
        title: p.headline || p.event,
        description: p.description?.slice(0, 300) || p.event,
        geometry: { type: 'Point', coordinates: coords },
        location: p.areaDesc || `${coords[1].toFixed(2)}°, ${coords[0].toFixed(2)}°`,
        date: p.effective || p.onset || new Date().toISOString(),
        magnitude: null,
        severity: SEVERITY_MAP[p.severity] || 'medium',
        url: p['@id'],
        expires: p.expires,
      }
    })
    .filter(Boolean)
    .slice(0, 100) // cap NOAA alerts
}

function transformUSGSEvents(features) {
  return features
    .filter(f => f.geometry && f.properties)
    .map(f => {
      const props = f.properties
      const coords = f.geometry.coordinates
      return {
        id: `usgs-${f.id}`,
        source: 'USGS',
        type: 'Earthquake',
        category: 'Earthquake',
        title: props.title || `M${props.mag} Earthquake`,
        description: props.place,
        geometry: { type: 'Point', coordinates: [coords[0], coords[1]] },
        location: props.place || `${coords[1].toFixed(2)}°, ${coords[0].toFixed(2)}°`,
        date: new Date(props.time).toISOString(),
        magnitude: props.mag ? `M${props.mag}` : null,
        depth: coords[2] ? `${coords[2]} km` : null,
        severity: estimateEarthquakeSeverity(props.mag),
        url: props.url,
        tsunami: props.tsunami === 1,
        alert: props.alert,
      }
    })
}

function estimateSeverity(type, magnitude) {
  if (!magnitude) return 'medium'
  const num = parseFloat(magnitude)
  if (isNaN(num)) return 'medium'
  switch (type) {
    case 'Wildfire': return num > 1000 ? 'critical' : num > 100 ? 'high' : 'medium'
    case 'Flood': return num > 10 ? 'critical' : num > 5 ? 'high' : 'medium'
    case 'Storm': return num > 100 ? 'critical' : num > 50 ? 'high' : 'medium'
    case 'Volcano': return num >= 3 ? 'critical' : num >= 2 ? 'high' : 'medium'
    default: return num > 100 ? 'high' : 'medium'
  }
}

function estimateEarthquakeSeverity(mag) {
  if (!mag) return 'medium'
  if (mag >= 7) return 'critical'
  if (mag >= 6) return 'high'
  if (mag >= 5) return 'medium'
  return 'low'
}

async function analyzeReport(description, photoBase64) {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' })
    
    let prompt = `Analyze this citizen disaster report and provide triage:
Description: "${description}"

Classify into ONE category:
- medical_help
- water
- food
- shelter
- search_rescue
- infrastructure_damage
- security
- other

Assign urgency: low, medium, high, critical
Provide brief justification.
Return JSON only: { "category": "...", "urgency": "...", "justification": "...", "confidence": 0.XX }`
    
    if (photoBase64) {
      prompt = `Analyze this citizen disaster report with photo:
Description: "${description}"

Photo analysis: Describe visible damage/hazard severity.

Classify into ONE category:
- medical_help
- water
- food
- shelter
- search_rescue
- infrastructure_damage
- security
- other

Assign urgency: low, medium, high, critical (factor in photo evidence)
Provide brief justification.
Return JSON only: { "category": "...", "urgency": "...", "justification": "...", "visionAnalysis": "...", "confidence": 0.XX }`
      
      const imagePart = {
        inlineData: {
          data: photoBase64.split(',')[1] || photoBase64,
          mimeType: 'image/jpeg',
        },
      }
      
      const result = await model.generateContent([prompt, imagePart])
      const text = result.response.text().trim()
      return parseAnalysis(text)
    } else {
      const result = await model.generateContent(prompt)
      const text = result.response.text().trim()
      return parseAnalysis(text)
    }
  } catch (err) {
    console.error('Gemini analysis error:', err)
    return getDefaultAnalysis()
  }
}

function parseAnalysis(text) {
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/)
    if (jsonMatch) return JSON.parse(jsonMatch[0])
  } catch (e) {
    console.warn('Failed to parse analysis JSON:', e)
  }
  return getDefaultAnalysis()
}

function getDefaultAnalysis() {
  return {
    category: 'other',
    urgency: 'medium',
    justification: 'Automatic analysis unavailable, manual review recommended',
    confidence: 0.5,
  }
}

async function getRAGContext(query) {
  if (!db) return null
  
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-embedding-001' })
    const embeddingResult = await model.embedContent(query)
    const queryEmbedding = embeddingResult.embedding.values
    
    const snapshot = await db.collection('knowledge_chunks').get()
    const chunks = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
    
    const scored = chunks.map(chunk => ({
      ...chunk,
      similarity: cosineSimilarity(queryEmbedding, chunk.embedding),
    }))
    
    scored.sort((a, b) => b.similarity - a.similarity)
    const topChunks = scored.slice(0, 5).filter(c => c.similarity > 0.3)
    
    if (topChunks.length === 0) return null
    
    return topChunks.map(c => 
      `[Source: ${c.source || 'guideline'}] ${c.text}`
    ).join('\n\n')
  } catch (err) {
    console.error('RAG context error:', err)
    return null
  }
}

async function fetchRelevantEvents(query) {
  try {
    const [eonetRes, usgsRes] = await Promise.allSettled([
      fetchEONETEvents('7d'),
      fetchUSGSEarthquakes('7d'),
    ])
    
    const allEvents = []
    if (eonetRes.status === 'fulfilled') allEvents.push(...eonetRes.value)
    if (usgsRes.status === 'fulfilled') allEvents.push(...usgsRes.value)
    
    // Simple keyword matching
    const queryLower = query.toLowerCase()
    return allEvents.filter(e => 
      e.title?.toLowerCase().includes(queryLower) ||
      e.location?.toLowerCase().includes(queryLower) ||
      e.type?.toLowerCase().includes(queryLower)
    ).slice(0, 5)
  } catch (err) {
    return []
  }
}

async function detectSurgeAlerts() {
  if (!db) return getMockAlerts()
  
  try {
    const now = Date.now()
    const hourAgo = now - 3600000
    const dayAgo = now - 86400000
    
    const [recentSnap, pastSnap] = await Promise.all([
      db.collection('reports')
        .where('timestamp', '>', new Date(hourAgo).toISOString())
        .get(),
      db.collection('reports')
        .where('timestamp', '>', new Date(dayAgo).toISOString())
        .where('timestamp', '<', new Date(hourAgo).toISOString())
        .get(),
    ])
    
    const recentReports = recentSnap.docs.map(d => d.data())
    const pastReports = pastSnap.docs.map(d => d.data())
    
    // Group by category and approximate area
    const recentByCat = groupByCategoryAndArea(recentReports)
    const pastByCat = groupByCategoryAndArea(pastReports)
    
    const alerts = []
    for (const [key, recent] of Object.entries(recentByCat)) {
      const past = pastByCat[key] || []
      const baseline = past.length / 23 // per hour average
      const current = recent.length
      const increase = baseline > 0 ? ((current - baseline) / baseline) * 100 : 0
      
      if (current >= 3 && increase > 100) {
        const [category, area] = key.split('|')
        alerts.push({
          id: `surge-${key}-${now}`,
          category,
          area,
          count: current,
          baseline: Math.round(baseline * 10) / 10,
          increase: Math.round(increase),
          timestamp: new Date().toISOString(),
        })
      }
    }
    
    return alerts
  } catch (err) {
    console.error('Surge detection error:', err)
    return []
  }
}

function groupByCategoryAndArea(reports) {
  const groups = {}
  for (const r of reports) {
    const cat = r.aiAnalysis?.category || r.type || 'unknown'
    const area = r.location ? `${Math.round(r.location.lat)},${Math.round(r.location.lng)}` : 'unknown'
    const key = `${cat}|${area}`
    if (!groups[key]) groups[key] = []
    groups[key].push(r)
  }
  return groups
}

function getMockReports() {
  return [
    {
      id: 'report-1',
      type: 'flood',
      description: 'Flash flooding on Main St, water level rising rapidly',
      location: { lat: 40.7128, lng: -74.0060, address: 'Main St, New York, NY' },
      timestamp: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
      reporter: 'citizen',
      status: 'pending',
      aiAnalysis: {
        category: 'infrastructure_damage',
        urgency: 'high',
        justification: 'Rapidly rising water levels indicate immediate danger to life and property',
        confidence: 0.9,
      },
    },
    {
      id: 'report-2',
      type: 'wildfire',
      description: 'Wildfire spreading near residential area, smoke visible',
      location: { lat: 34.0522, lng: -118.2437, address: 'Los Angeles, CA' },
      timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      reporter: 'citizen',
      status: 'acknowledged',
      aiAnalysis: {
        category: 'search_rescue',
        urgency: 'critical',
        justification: 'Fire proximity to residential area requires immediate evacuation',
        confidence: 0.95,
        visionAnalysis: 'Heavy smoke plume visible, structures threatened',
      },
    },
    {
      id: 'report-3',
      type: 'earthquake',
      description: 'Felt shaking, minor cracks in walls',
      location: { lat: 37.7749, lng: -122.4194, address: 'San Francisco, CA' },
      timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
      reporter: 'citizen',
      status: 'resolved',
      aiAnalysis: {
        category: 'infrastructure_damage',
        urgency: 'medium',
        justification: 'Minor structural damage reported, monitor for aftershocks',
        confidence: 0.8,
      },
    },
  ]
}

function getMockAlerts() {
  return [
    {
      id: 'surge-1',
      category: 'infrastructure_damage',
      area: '40,-74',
      count: 8,
      baseline: 2.5,
      increase: 220,
      timestamp: new Date().toISOString(),
    },
  ]
}

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`)
  })
}

export default app