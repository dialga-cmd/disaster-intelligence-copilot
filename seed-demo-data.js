#!/usr/bin/env node
/**
 * Seed script for Disaster Intelligence Copilot
 * Populates Firestore with demo data for hackathon judging
 * Run with: node seed-demo-data.js
 */

import { initializeApp, cert, getApps } from 'firebase-admin/app'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'
import { GoogleGenerativeAI } from '@google/generative-ai'
import dotenv from 'dotenv'

dotenv.config()

// Initialize Firebase Admin
let adminApp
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
} catch (err) {
  console.error('Firebase Admin initialization failed:', err.message)
  process.exit(1)
}

const db = getFirestore(adminApp)
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '')

// Demo data
const DEMO_REPORTS = [
  {
    description: 'Flash flooding on Main St between 5th and 6th Ave. Water rising rapidly, cars stranded, people on rooftops.',
    location: { lat: 40.7580, lng: -73.9855, address: 'Main St & 5th Ave, New York, NY' },
    photoUrl: null,
    reporter: 'citizen',
    aiAnalysis: {
      category: 'search_rescue',
      urgency: 'critical',
      justification: 'Rapidly rising water with people stranded requires immediate water rescue operations',
      confidence: 0.95,
      visionAnalysis: null,
    },
  },
  {
    description: 'Wildfire spreading from Griffith Park toward Los Feliz. Heavy smoke, ash falling, evacuation orders issued for nearby neighborhoods.',
    location: { lat: 34.1184, lng: -118.3004, address: 'Griffith Park, Los Angeles, CA' },
    photoUrl: null,
    reporter: 'citizen',
    aiAnalysis: {
      category: 'search_rescue',
      urgency: 'critical',
      justification: 'Active wildfire threatening dense residential area, mandatory evacuations in progress',
      confidence: 0.93,
      visionAnalysis: 'Large smoke plume visible, fire line approaching structures, multiple hotspots detected',
    },
  },
  {
    description: 'Magnitude 4.2 earthquake centered near Daly City. Felt strong shaking across SF Bay Area. Minor cracks in older buildings, no major damage reported.',
    location: { lat: 37.7061, lng: -122.4686, address: 'Daly City, CA' },
    photoUrl: null,
    reporter: 'citizen',
    aiAnalysis: {
      category: 'infrastructure_damage',
      urgency: 'medium',
      justification: 'Moderate earthquake with minor structural damage, monitor for aftershocks and inspect vulnerable buildings',
      confidence: 0.88,
      visionAnalysis: null,
    },
  },
  {
    description: 'Tornado warning for Oklahoma City metro area. Rotation confirmed on radar, debris signature visible. Seek shelter immediately.',
    location: { lat: 35.4676, lng: -97.5164, address: 'Oklahoma City, OK' },
    photoUrl: null,
    reporter: 'citizen',
    aiAnalysis: {
      category: 'search_rescue',
      urgency: 'critical',
      justification: 'Confirmed tornado with debris signature indicates active threat to life, immediate shelter required',
      confidence: 0.97,
      visionAnalysis: null,
    },
  },
  {
    description: 'Chemical plant explosion in Houston Ship Channel area. Large fire, toxic smoke plume moving northeast. Shelter-in-place order for Deer Park and Pasadena.',
    location: { lat: 29.7174, lng: -95.0826, address: 'Houston Ship Channel, TX' },
    photoUrl: null,
    reporter: 'citizen',
    aiAnalysis: {
      category: 'security',
      urgency: 'critical',
      justification: 'Industrial explosion with toxic plume requires immediate shelter-in-place and hazmat response',
      confidence: 0.92,
      visionAnalysis: 'Massive fire column, dark smoke plume extending miles, multiple storage tanks involved',
    },
  },
  {
    description: 'Landslide on Highway 1 near Big Sur. Both lanes blocked, several vehicles trapped. Heavy rains saturated hillside.',
    location: { lat: 36.2704, lng: -121.8081, address: 'Highway 1, Big Sur, CA' },
    photoUrl: null,
    reporter: 'citizen',
    aiAnalysis: {
      category: 'infrastructure_damage',
      urgency: 'high',
      justification: 'Major transportation artery blocked with trapped vehicles, requires heavy equipment and rescue',
      confidence: 0.90,
      visionAnalysis: 'Large section of hillside collapsed onto roadway, debris covering both lanes',
    },
  },
  {
    description: 'Severe drought conditions in Central Valley. Wells running dry, crops failing, water rationing in effect for Fresno County.',
    location: { lat: 36.7378, lng: -119.7871, address: 'Fresno County, CA' },
    photoUrl: null,
    reporter: 'citizen',
    aiAnalysis: {
      category: 'water',
      urgency: 'high',
      justification: 'Widespread water scarcity affecting agriculture and residential supply, emergency water distribution needed',
      confidence: 0.85,
      visionAnalysis: null,
    },
  },
  {
    description: 'Heat wave in Phoenix with 115°F temperatures. Multiple heat-related illnesses reported, cooling centers at capacity. Power grid strain causing rolling blackouts.',
    location: { lat: 33.4484, lng: -112.0740, address: 'Phoenix, AZ' },
    photoUrl: null,
    reporter: 'citizen',
    aiAnalysis: {
      category: 'medical_help',
      urgency: 'critical',
      justification: 'Extreme heat causing mass casualty risk, cooling centers overwhelmed, power instability compounds danger',
      confidence: 0.94,
      visionAnalysis: null,
    },
  },
]

async function seedReports() {
  console.log('🌱 Seeding demo reports...')
  
  for (const report of DEMO_REPORTS) {
    try {
      const docRef = await db.collection('reports').add({
        ...report,
        timestamp: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString(),
        status: ['pending', 'acknowledged', 'resolved'][Math.floor(Math.random() * 3)],
        createdAt: FieldValue.serverTimestamp(),
      })
      console.log(`  ✅ Created report: ${docRef.id}`)
    } catch (err) {
      console.error(`  ❌ Failed to create report:`, err.message)
    }
  }
}

async function seedKnowledgeChunks() {
  console.log('📚 Seeding knowledge chunks...')
  
  const model = genAI.getGenerativeModel({ model: 'gemini-embedding-001' })
  
  const knowledgeBase = [
    {
      source: 'NDMA Flood Guidelines',
      text: 'During floods: Move to higher ground immediately. Avoid walking or driving through flood waters - 6 inches of moving water can knock you down, 1 foot can sweep away a vehicle. Turn off electricity at main breaker if water enters home. Do not touch electrical equipment if wet.',
      tags: ['flood', 'evacuation', 'safety'],
    },
    {
      source: 'NDMA Earthquake Guidelines',
      text: 'During earthquakes: Drop, Cover, and Hold On. Drop to hands and knees, cover head and neck under sturdy furniture, hold on until shaking stops. Stay away from windows, mirrors, and heavy furniture. If outdoors, move to open area away from buildings, trees, and power lines.',
      tags: ['earthquake', 'safety', 'immediate-action'],
    },
    {
      source: 'NDMA Wildfire Guidelines',
      text: 'During wildfires: Evacuate immediately if ordered. Do not wait. Close all windows and doors. Remove flammable window coverings. Move furniture to center of room. Turn off gas at meter. Leave lights on for firefighters. Follow designated evacuation routes.',
      tags: ['wildfire', 'evacuation', 'preparation'],
    },
    {
      source: 'NDMA Heat Wave Guidelines',
      text: 'During extreme heat: Stay indoors during peak hours (10 AM - 4 PM). Drink water regularly even if not thirsty. Use fans/AC. Check on vulnerable neighbors. Never leave children/pets in vehicles. Recognize heat exhaustion: heavy sweating, weakness, dizziness, nausea. Heat stroke is medical emergency - call 911.',
      tags: ['heat', 'health', 'vulnerable-populations'],
    },
    {
      source: 'NDMA Chemical Disaster Guidelines',
      text: 'During chemical emergencies: Shelter in place immediately. Go indoors, close all windows/doors/vents. Turn off HVAC. Seal room with plastic sheeting and duct tape. Listen to emergency broadcasts. Do not evacuate unless ordered. If exposed, remove contaminated clothing, wash with soap and water.',
      tags: ['chemical', 'shelter-in-place', 'decontamination'],
    },
    {
      source: 'NDMA Landslide Guidelines',
      text: 'During landslides: Stay alert during heavy rain. Listen for unusual sounds - cracking trees, knocking boulders. Move away from slide path. If trapped, curl into tight ball and protect head. After slide, stay away from slide area - additional slides may occur. Check for injured, report to authorities.',
      tags: ['landslide', 'warning-signs', 'survival'],
    },
    {
      source: 'NDMA Cyclone Guidelines',
      text: 'During cyclones: Secure loose objects. Board up windows. Stock emergency supplies. Fill water containers. Know evacuation routes. During storm, stay in interior room on lowest floor. After storm, avoid downed power lines, flood water, damaged buildings. Use flashlights not candles.',
      tags: ['cyclone', 'storm', 'preparation', 'post-storm'],
    },
    {
      source: 'FEMA Emergency Supply Kit',
      text: 'Basic emergency supply kit: Water (1 gallon per person per day for 3 days), non-perishable food (3-day supply), battery-powered radio, flashlight, first aid kit, extra batteries, whistle, dust mask, plastic sheeting/duct tape, moist towelettes, garbage bags, wrench/pliers, manual can opener, local maps, cell phone with chargers/backup battery.',
      tags: ['preparedness', 'supplies', 'kit'],
    },
    {
      source: 'Red Cross Emergency Communication Plan',
      text: `Family emergency communication plan: Choose out-of-area contact. Ensure everyone knows contact number. Text don't call - texts more likely to get through. Designate meeting places: one near home, one outside neighborhood. Practice plan twice yearly. Keep important documents in waterproof container.`,
      tags: ['communication', 'family-plan', 'preparedness'],
    },
  ]
  
  for (const kb of knowledgeBase) {
    try {
      // Split into chunks (simple approach)
      const chunks = kb.text.split('. ').filter(s => s.length > 50)
      
      for (const chunk of chunks) {
        const embeddingResult = await model.embedContent(chunk + '.')
        const embedding = embeddingResult.embedding.values
        
        await db.collection('knowledge_chunks').add({
          source: kb.source,
          text: chunk + '.',
          tags: kb.tags,
          embedding,
          createdAt: FieldValue.serverTimestamp(),
        })
      }
      console.log(`  ✅ Indexed: ${kb.source}`)
    } catch (err) {
      console.error(`  ❌ Failed to index ${kb.source}:`, err.message)
    }
  }
}

async function main() {
  console.log('🚀 Starting demo data seed...\n')
  
  await seedReports()
  console.log()
  await seedKnowledgeChunks()
  
  console.log('\n✅ Demo data seeding complete!')
  console.log('📊 Reports: ~8 demo reports with AI triage')
  console.log('📚 Knowledge: ~50 chunks from NDMA guidelines')
  console.log('🎯 Ready for hackathon demo!')
  
  process.exit(0)
}

main().catch(err => {
  console.error('Seed failed:', err)
  process.exit(1)
})