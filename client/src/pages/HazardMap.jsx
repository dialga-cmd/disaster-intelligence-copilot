import { useEffect, useState, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { MapContainer, TileLayer, Marker, Popup, LayerGroup, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { Search, Filter, AlertTriangle, MapPin, Loader2, RefreshCw, Info, Globe } from 'lucide-react'
import { HazardEventService } from '../services/hazardEvents'
import { HazardMarker, CitizenReportMarker } from '../components/HazardMarker'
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

function MapFixer() {
  const map = useMap()
  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize()
    }, 250)
    return () => clearTimeout(timer)
  }, [map])
  return null
}


function MapComponent({ events, selectedEvent, onEventClick, filters, reports, selectedReport, onReportClick, mapRef }) {

  return (
    <MapContainer
      ref={mapRef}
      center={[20, 0]}
      zoom={3}
      minZoom={2}
      maxZoom={18}
      worldCopyJump={false}
      className="w-full h-full rounded-xl z-0"
      zoomControl={true}
      attributionControl={false}
    >
      <MapFixer />
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        maxZoom={19}
        noWrap={true}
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
          <CitizenReportMarker
            key={report.id}
            report={report}
            isSelected={selectedReport?.id === report.id}
            onClick={onReportClick}
          />
        ))}
      </LayerGroup>

      <div className="leaflet-bottom leaflet-left" style={{ zIndex: 400 }}>
        <div className="m-2 flex flex-col gap-2">
          <button
            className="btn-secondary p-2"
            onClick={() => mapRef.current?.setView([20, 0], 2)}
            title="Reset view"
            aria-label="Reset map view"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            className="btn-secondary p-2"
            onClick={() => mapRef.current?.locate({ setView: true, maxZoom: 12 })}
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
  const navigate = useNavigate()
  const mapRef = useRef(null)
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

  const handleCenterMap = useCallback((item) => {
    const mapInstance = mapRef.current
    if (!mapInstance) return
    const coords = item.geometry?.coordinates
      ? [item.geometry.coordinates[1], item.geometry.coordinates[0]]
      : item.location?.lat
        ? [item.location.lat, item.location.lng]
        : null
    if (coords) mapInstance.flyTo(coords, 8, { animate: true, duration: 2.5, easeLinearity: 0.1 })
  }, [])

  const handleGetGuidance = useCallback((item, isReport) => {
    const topic = isReport
      ? `${item.type} disaster - ${item.description?.slice(0, 80)}`
      : item.title
    navigate(`/copilot?q=${encodeURIComponent(`What should I do during a ${topic}?`)}`)
  }, [navigate])

  const filteredEvents = events.filter((event) => {
    if (filters.hazardTypes.length > 0 && !filters.hazardTypes.includes(event.type)) return false
    if (filters.searchQuery) {
      const query = filters.searchQuery.toLowerCase()
      const title = event.title?.toLowerCase() || ''
      const location = event.location?.toLowerCase() || ''
      if (!title.includes(query) && !location.includes(query)) return false
    }
    return true
  }).slice(0, 300)

  return (
    <div className="h-full flex flex-col">
      <div className="bg-gradient-to-r from-primary-900 to-primary-700 -mx-4 -mt-4 p-6 sm:p-8 sm:-mx-8 sm:-mt-8 shadow-md rounded-b-2xl sm:rounded-b-3xl mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/10 backdrop-blur-md rounded-xl">
              <Globe className="w-8 h-8 text-primary-50" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Global Hazard Map
              </h1>
              <p className="text-primary-100 mt-1 flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-success-500"></span>
                </span>
                Live Intelligence Feed
              </p>
            </div>
          </div>
        </div>
      </div>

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
          <div className="flex items-center gap-2">
            <select
              value={filters.hazardTypes.length === 1 ? filters.hazardTypes[0] : ''}
              onChange={(e) => {
                const val = e.target.value;
                setFilters(prev => ({ ...prev, hazardTypes: val ? [val] : [] }));
              }}
              className="input py-2.5 min-w-[170px]"
            >
              <option value="">All Hazards</option>
              {['Earthquake', 'Flood', 'Wildfire', 'Storm', 'Volcano', 'Landslide', 'Drought', 'ExtremeTemperature'].map(type => (
                <option key={type} value={type}>{HAZARD_ICONS[type]} {type}</option>
              ))}
            </select>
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

      <div className="flex flex-row items-stretch gap-4 min-h-0">
        <div
          className={cn('flex-1 min-w-0 min-h-0', sidePanelOpen ? '' : 'w-full')}
          style={{ height: 'calc(100vh - 180px)' }}
        >
        <div className="h-full min-h-0 rounded-xl border border-surface-200 bg-white overflow-hidden shadow-card">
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
              mapRef={mapRef}
            />
          )}
        </div>
      </div>

      <aside
        className={cn(
          'w-80 flex-shrink-0 flex flex-col min-h-0 transition-all duration-300',
          sidePanelOpen ? 'block' : 'hidden'
        )}
        style={{ height: 'calc(100vh - 180px)' }}
      >
        <EventSidePanel
          events={filteredEvents}
          selectedEvent={selectedEvent}
          selectedReport={selectedReport}
          onClose={() => { setSelectedEvent(null); setSelectedReport(null); }}
          onEventSelect={handleEventClick}
          onReportSelect={handleReportClick}
          onCenterMap={handleCenterMap}
          onGetGuidance={handleGetGuidance}
          loading={loading}
        />
      </aside>
    </div>{/* end flex-row */}

    {(!sidePanelOpen || window.innerWidth < 1024) && (selectedEvent || selectedReport) && (
      <button
        onClick={() => setSidePanelOpen(true)}
        className="fixed bottom-4 right-4 z-50 btn-primary shadow-lg"
        aria-label="Open event details"
      >
        <Info className="w-5 h-5 mr-2" />
        View Details
      </button>
    )}
  </div>
  )
}