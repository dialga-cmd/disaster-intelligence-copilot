const EONET_API = 'https://eonet.gsfc.nasa.gov/api/v3/events'
const USGS_API = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary'

const TIME_RANGE_PARAMS = {
  '24h': 'days=1',
  '7d': 'days=7',
  '30d': 'days=30',
}

const HAZARD_CATEGORIES = {
  'Wildfires': 'Wildfire',
  'Floods': 'Flood',
  'Severe Storms': 'Storm',
  'Volcanoes': 'Volcano',
  'Landslides': 'Landslide',
  'Drought': 'Drought',
  'Extreme Temperatures': 'ExtremeTemperature',
}

export class HazardEventService {
  static async fetchEONETEvents(timeRange = '24h') {
    const params = TIME_RANGE_PARAMS[timeRange] || 'days=1'
    const url = `${EONET_API}?${params}&status=open`
    
    const response = await fetch(url)
    if (!response.ok) throw new Error(`EONET API error: ${response.status}`)
    
    const data = await response.json()
    const events = this.transformEONETEvents(data.events || [])

    // EONET can legitimately return an empty feed; keep the map useful in demo mode.
    return events.length > 0 ? events : this.getMockHazardEvents()
  }

  static async fetchUSGSEarthquakes(timeRange = '24h') {
    const feedMap = {
      '24h': 'all_day.geojson',
      '7d': 'all_week.geojson',
      '30d': 'all_month.geojson',
    }
    const feed = feedMap[timeRange] || 'all_day.geojson'
    const url = `${USGS_API}/${feed}`
    
    const response = await fetch(url)
    if (!response.ok) throw new Error(`USGS API error: ${response.status}`)
    
    const data = await response.json()
    return this.transformUSGSEvents(data.features || [])
  }

  static transformEONETEvents(events) {
    return events
      .filter(event => event.categories && event.categories.length > 0)
      .map(event => {
        const category = event.categories[0]
        const type = HAZARD_CATEGORIES[category.title] || category.title
        const geometry = event.geometries?.[0] || {}
        
        return {
          id: `eonet-${event.id}`,
          source: 'EONET',
          type,
          category: category.title,
          title: event.title,
          description: event.description,
          geometry: geometry.coordinates ? {
            type: 'Point',
            coordinates: geometry.coordinates,
          } : null,
          location: geometry.coordinates ? this.reverseGeocode(geometry.coordinates[1], geometry.coordinates[0]) : 'Unknown location',
          date: geometry.date ? new Date(geometry.date) : new Date(),
          magnitude: geometry.magnitudeValue ? `${geometry.magnitudeValue} ${geometry.magnitudeUnit || ''}` : null,
          severity: this.estimateSeverity(type, geometry.magnitudeValue),
          url: event.sources?.[0]?.url || event.link,
        }
      })
      .filter(event => event.geometry)
  }

  static transformUSGSEvents(features) {
    return features
      .filter(f => f.geometry && f.properties)
      .map(feature => {
        const props = feature.properties
        const coords = feature.geometry.coordinates
        const mag = props.mag
        
        return {
          id: `usgs-${feature.id}`,
          source: 'USGS',
          type: 'Earthquake',
          category: 'Earthquake',
          title: props.title || `M${mag} Earthquake`,
          description: props.place || 'Earthquake event',
          geometry: {
            type: 'Point',
            coordinates: [coords[0], coords[1]],
          },
          location: props.place || this.reverseGeocode(coords[1], coords[0]),
          date: new Date(props.time),
          magnitude: mag ? `M${mag}` : null,
          depth: coords[2] ? `${coords[2]} km` : null,
          severity: this.estimateEarthquakeSeverity(mag),
          url: props.url,
          tsunami: props.tsunami === 1,
          alert: props.alert,
        }
      })
  }

  static estimateSeverity(type, magnitude) {
    if (!magnitude) return 'medium'
    
    const numMag = parseFloat(magnitude)
    if (isNaN(numMag)) return 'medium'
    
    switch (type) {
      case 'Wildfire':
        return numMag > 1000 ? 'critical' : numMag > 100 ? 'high' : 'medium'
      case 'Flood':
        return numMag > 10 ? 'critical' : numMag > 5 ? 'high' : 'medium'
      case 'Storm':
        return numMag > 100 ? 'critical' : numMag > 50 ? 'high' : 'medium'
      case 'Volcano':
        return numMag >= 3 ? 'critical' : numMag >= 2 ? 'high' : 'medium'
      default:
        return numMag > 100 ? 'high' : 'medium'
    }
  }

  static estimateEarthquakeSeverity(mag) {
    if (!mag) return 'medium'
    if (mag >= 7) return 'critical'
    if (mag >= 6) return 'high'
    if (mag >= 5) return 'medium'
    return 'low'
  }

  static async fetchCitizenReports() {
    try {
      const response = await fetch('/api/reports')
      if (!response.ok) throw new Error('Failed to fetch reports')
      return await response.json()
    } catch {
      return this.getMockReports()
    }
  }

  static getMockReports() {
    return [
      {
        id: 'report-1',
        type: 'flood',
        urgency: 'high',
        description: 'Flash flooding on Main St, water level rising rapidly',
        location: { lat: 40.7128, lng: -74.0060 },
        timestamp: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
        reporter: 'citizen',
        photoUrl: null,
        aiAnalysis: {
          category: 'infrastructure_damage',
          urgency: 'high',
          justification: 'Rapidly rising water levels indicate immediate danger to life and property',
        },
      },
      {
        id: 'report-2',
        type: 'wildfire',
        urgency: 'critical',
        description: 'Wildfire spreading near residential area, smoke visible',
        location: { lat: 34.0522, lng: -118.2437 },
        timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        reporter: 'citizen',
        photoUrl: null,
        aiAnalysis: {
          category: 'search_rescue',
          urgency: 'critical',
          justification: 'Fire proximity to residential area requires immediate evacuation',
        },
      },
      {
        id: 'report-3',
        type: 'earthquake',
        urgency: 'medium',
        description: 'Felt shaking, minor cracks in walls',
        location: { lat: 37.7749, lng: -122.4194 },
        timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
        reporter: 'citizen',
        photoUrl: null,
        aiAnalysis: {
          category: 'infrastructure_damage',
          urgency: 'medium',
          justification: 'Minor structural damage reported, monitor for aftershocks',
        },
      },
    ]
  }

  static getMockHazardEvents() {
    const now = Date.now()

    return [
      {
        id: 'demo-wildfire-1',
        source: 'Demo',
        type: 'Wildfire',
        category: 'Wildfires',
        title: 'Wildfire near Griffith Park',
        description: 'Active wildfire with smoke plume near urban interface area.',
        geometry: { type: 'Point', coordinates: [-118.3004, 34.1184] },
        location: 'Griffith Park, Los Angeles, CA',
        date: new Date(now - 18 * 60 * 1000),
        magnitude: '320 acres',
        severity: 'critical',
        url: null,
      },
      {
        id: 'demo-flood-1',
        source: 'Demo',
        type: 'Flood',
        category: 'Floods',
        title: 'Flash flooding in downtown corridor',
        description: 'Rapid runoff causing street flooding and stranded vehicles.',
        geometry: { type: 'Point', coordinates: [-73.9855, 40.758] },
        location: 'New York, NY',
        date: new Date(now - 32 * 60 * 1000),
        magnitude: '2.8 ft',
        severity: 'high',
        url: null,
      },
      {
        id: 'demo-storm-1',
        source: 'Demo',
        type: 'Storm',
        category: 'Severe Storms',
        title: 'Severe thunderstorm line moving east',
        description: 'Strong winds, lightning, and heavy rain affecting multiple counties.',
        geometry: { type: 'Point', coordinates: [-97.5164, 35.4676] },
        location: 'Oklahoma City, OK',
        date: new Date(now - 47 * 60 * 1000),
        magnitude: '65 mph',
        severity: 'high',
        url: null,
      },
      {
        id: 'demo-volcano-1',
        source: 'Demo',
        type: 'Volcano',
        category: 'Volcanoes',
        title: 'Volcanic unrest detected',
        description: 'Elevated seismicity and gas emissions near active volcano.',
        geometry: { type: 'Point', coordinates: [14.4282, 40.8214] },
        location: 'Naples, Italy',
        date: new Date(now - 61 * 60 * 1000),
        magnitude: 'Alert level 2',
        severity: 'medium',
        url: null,
      },
      {
        id: 'demo-landslide-1',
        source: 'Demo',
        type: 'Landslide',
        category: 'Landslides',
        title: 'Landslide blocking mountain road',
        description: 'Slope failure after prolonged rain has blocked the main access route.',
        geometry: { type: 'Point', coordinates: [-121.8081, 36.2704] },
        location: 'Big Sur, CA',
        date: new Date(now - 78 * 60 * 1000),
        magnitude: 'Road closure',
        severity: 'high',
        url: null,
      },
      {
        id: 'demo-drought-1',
        source: 'Demo',
        type: 'Drought',
        category: 'Drought',
        title: 'Severe drought conditions persist',
        description: 'Reservoir levels remain critically low across the region.',
        geometry: { type: 'Point', coordinates: [-119.7871, 36.7378] },
        location: 'Fresno County, CA',
        date: new Date(now - 93 * 60 * 1000),
        magnitude: 'D3',
        severity: 'medium',
        url: null,
      },
      {
        id: 'demo-heat-1',
        source: 'Demo',
        type: 'ExtremeTemperature',
        category: 'Extreme Temperatures',
        title: 'Extreme heat emergency',
        description: 'Dangerous heat is pushing temperatures above safe thresholds.',
        geometry: { type: 'Point', coordinates: [-112.074, 33.4484] },
        location: 'Phoenix, AZ',
        date: new Date(now - 109 * 60 * 1000),
        magnitude: '115 F',
        severity: 'critical',
        url: null,
      },
    ]
  }

  static reverseGeocode(lat, lng) {
    return `${lat.toFixed(2)}°, ${lng.toFixed(2)}°`
  }

  static async fetchSurgeAlerts() {
    try {
      const response = await fetch('/api/alerts/surge')
      if (!response.ok) throw new Error('Failed to fetch alerts')
      return await response.json()
    } catch {
      return []
    }
  }
}