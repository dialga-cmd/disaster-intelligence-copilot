import { useEffect, useState, useRef, useCallback } from 'react'
import { MapContainer, TileLayer, Marker, Popup, LayerGroup, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { Search, Filter, AlertTriangle, MapPin, Loader2, RefreshCw, Info } from 'lucide-react'
import { HazardEventService } from '../services/hazardEvents'
import { HazardMarker } from '../components/HazardMarker'
import { EventSidePanel } from '../components/EventSidePanel'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { formatDistanceToNow, format } from 'date-fns'
import { cn } from '../utils/cn'

const HAZARD_ICONS = {
  Wildfire: '🔥',
  Flood: '🌊',
  Storm: '⛈️',
  Volcano: '🌋',
  Earthquake: '🌍',
  Landslide: '🏔️',
  Drought: '☀️',
  ExtremeTemperature: '🌡️',
  default: '⚠️',
}

const HAZARD_COLORS = {
  Wildfire: 'danger',
  Flood: 'primary',
  Storm: 'warning',
  Volcano: 'danger',
  Earthquake: 'danger',
  Landslide: 'warning',
  Drought: 'warning',
  ExtremeTemperature: 'danger',
  default: 'surface',
}

function MapComponent({ events, selectedEvent, onEventClick, filters, reports, selectedReport, onReportClick }) {
  const mapRef = useRef(null)
  const [map, setMap] = useState(null)

  useEffect(() => {
    if (mapRef.current && mapRef.current.leafletElement) {
      setMap(mapRef.current.leafletElement)
    }
  }, [])

  useEffect(() => {
    if (map && selectedEvent) {
      const { geometry } = selectedEvent
      if (geometry?.coordinates) {
        const [lon, lat] = geometry.coordinates
        map.setView([lat, lon], 10, { animate: true })
      }
    }
  }, [map, selectedEvent])

  return (
    <MapContainer
      ref={mapRef}
      center={[20, 0]}
      zoom={2}
      className="h-full w-full rounded-xl"
      zoomControl={false}
      attributionControl={false}
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        maxZoom={19}
      />
      <TileLayer
        url="https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://opentopomap.org">OpenTopoMap</a> contributors'
        maxZoom={17}
        opacity={0.3}
      />
      
      <LayerGroup>
        {events.map((event) => (
          <HazardMarker
            key={event.id}
            event={event}
            isSelected={selectedEvent?.id === event.id}
            onClick={onEventClick}
          />
        ))}
      </LayerGroup>

      <LayerGroup>
        {reports.map((report) => (
          <Marker
            key={report.id}
            position={[report.location.lat, report.location.lng]}
            onClick={() => onReportClick(report)}
          >
            <div
              className={cn(
                'w-4 h-4 rounded-full border-2 border-white shadow-lg transition-transform hover:scale-110',
                `bg-${HAZARD_COLORS[report.urgency] || 'surface'}-500`
              )}
            />
          </Marker>
        ))}
      </LayerGroup>

      <div className="leaflet-bottom leaflet-left" style={{ zIndex: 400 }}>
        <div className="m-2 flex flex-col gap-2">
          <button
            className="btn-secondary p-2"
            onClick={() => map?.setView([20, 0], 2)}
            title="Reset view"
            aria-label="Reset map view"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            className="btn-secondary p-2"
            onClick={() => map?.locate({ setView: true, maxZoom: 12 })}
            title="Locate me"
            aria-label="Locate me on map"
          >
            <MapPin className="w-4 h-4" />
          </button>
        </div>
      </div>
    </MapContainer>
  )
}

export function HazardMap() {
  const [events, setEvents] = useState([])
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selectedEvent, setSelectedEvent] = useState(null)
  const [selectedReport, setSelectedReport] = useState(null)
  const [filters, setFilters] = useState({
    timeRange: '24h',
    hazardTypes: [],
    searchQuery: '',
  })
  const [sidePanelOpen, setSidePanelOpen] = useState(true)

  const fetchEvents = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [eonetEvents, usgsEvents] = await Promise.allSettled([
        HazardEventService.fetchEONETEvents(filters.timeRange),
        HazardEventService.fetchUSGSEarthquakes(filters.timeRange),
      ])

      const allEvents = []
      if (eonetEvents.status === 'fulfilled') allEvents.push(...eonetEvents.value)
      if (usgsEvents.status === 'fulfilled') allEvents.push(...usgsEvents.value)

      setEvents(allEvents)
    } catch (err) {
      setError(err.message)
      console.error('Failed to fetch events:', err)
    } finally {
      setLoading(false)
    }
  }, [filters.timeRange])

  const fetchReports = useCallback(async () => {
    try {
      const reportsData = await HazardEventService.fetchCitizenReports()
      setReports(reportsData)
    } catch (err) {
      console.error('Failed to fetch reports:', err)
    }
  }, [])

  useEffect(() => {
    fetchEvents()
    fetchReports()
  }, [fetchEvents, fetchReports])

  const handleEventClick = (event) => {
    setSelectedEvent(event)
    setSelectedReport(null)
    setSidePanelOpen(true)
  }

  const handleReportClick = (report) => {
    setSelectedReport(report)
    setSelectedEvent(null)
    setSidePanelOpen(true)
  }

  const filteredEvents = events.filter((event) => {
    if (filters.hazardTypes.length > 0 && !filters.hazardTypes.includes(event.type)) return false
    if (filters.searchQuery) {
      const query = filters.searchQuery.toLowerCase()
      const title = event.title?.toLowerCase() || ''
      const location = event.location?.toLowerCase() || ''
      if (!title.includes(query) && !location.includes(query)) return false
    }
    return true
  })

  const hazardTypes = [...new Set(events.map(e => e.type))].sort()

  return (
    <div className="h-full flex flex-col">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-surface-400" />
            <input
              type="text"
              placeholder="Search events by location or title..."
              value={filters.searchQuery}
              onChange={(e) => setFilters(prev => ({ ...prev, searchQuery: e.target.value }))}
              className="input pl-10"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="w-5 h-5 text-surface-400" />
            <select
              value={filters.timeRange}
              onChange={(e) => setFilters(prev => ({ ...prev, timeRange: e.target.value }))}
              className="input py-2.5 min-w-[150px]"
            >
              <option value="24h">Last 24 hours</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-1">
            {hazardTypes.map((type) => (
              <button
                key={type}
                onClick={() => setFilters(prev => ({
                  ...prev,
                  hazardTypes: prev.hazardTypes.includes(type)
                    ? prev.hazardTypes.filter(t => t !== type)
                    : [...prev.hazardTypes, type]
                }))}
                className={cn(
                  'badge text-xs px-2 py-1',
                  filters.hazardTypes.includes(type)
                    ? `badge-${HAZARD_COLORS[type] || 'surface'}`
                    : 'badge-surface'
                )}
              >
                {HAZARD_ICONS[type] || HAZARD_ICONS.default} {type}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => { fetchEvents(); fetchReports(); }}
            disabled={loading}
            className="btn-secondary"
          >
            <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin-slow')} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-danger-50 border border-danger-200 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-danger-600 flex-shrink-0" />
          <span className="text-sm text-danger-700">{error}</span>
          <button
            onClick={() => { fetchEvents(); fetchReports(); }}
            className="ml-auto text-sm text-danger-600 hover:underline"
          >
            Retry
          </button>
        </div>
      )}

      <div className="flex-1 flex flex-col lg:flex-row gap-4 min-h-0">
        <div className={cn(
          'flex-1 lg:w-3/4 h-full min-h-0',
          sidePanelOpen ? 'lg:w-3/4' : 'lg:w-full'
        )}>
          <div className="h-full rounded-xl border border-surface-200 bg-white overflow-hidden shadow-card">
            {loading ? (
              <div className="h-full flex items-center justify-center">
                <LoadingSpinner size="lg" />
              </div>
            ) : (
              <MapComponent
                events={filteredEvents}
                selectedEvent={selectedEvent}
                onEventClick={handleEventClick}
                filters={filters}
                reports={reports}
                selectedReport={selectedReport}
                onReportClick={handleReportClick}
              />
            )}
          </div>
        </div>

        <aside
          className={cn(
            'lg:w-1/4 h-full flex flex-col transition-all duration-300',
            sidePanelOpen ? 'block' : 'hidden lg:block w-0 overflow-hidden'
          )}
        >
          <EventSidePanel
            events={filteredEvents}
            selectedEvent={selectedEvent}
            selectedReport={selectedReport}
            onClose={() => { setSelectedEvent(null); setSelectedReport(null); }}
            onEventSelect={handleEventClick}
            onReportSelect={handleReportClick}
            loading={loading}
          />
        </aside>
      </div>

      {(!sidePanelOpen || window.innerWidth < 1024) && (selectedEvent || selectedReport) && (
        <button
          onClick={() => setSidePanelOpen(true)}
          className="fixed bottom-4 right-4 z-50 btn-primary shadow-lg lg:hidden"
          aria-label="Open event details"
        >
          <Info className="w-5 h-5 mr-2" />
          View Details
        </button>
      )}
    </div>
  )
}