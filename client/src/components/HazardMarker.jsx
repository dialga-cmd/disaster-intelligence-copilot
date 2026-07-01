import { Marker, Popup } from 'react-leaflet'
import L from 'leaflet'

const HAZARD_ICONS = {
  Wildfire: '🔥',
  Flood: '🌊',
  Storm: '⛈️',
  Volcano: '🌋',
  Earthquake: '🌍',
  Landslide: '🪨',
  Drought: '☀️',
  ExtremeTemperature: '🌡️',
  default: '⚠️',
}

const HAZARD_COLORS = {
  Wildfire: 'danger',
  Flood: 'primary',
  Storm: 'warning',
  Volcano: 'danger',
  Earthquake: 'surface',
  Landslide: 'warning',
  Drought: 'warning',
  ExtremeTemperature: 'danger',
  default: 'surface',
}

const URGENCY_COLORS = {
  critical: 'danger',
  high: 'warning',
  medium: 'primary',
  low: 'success',
  default: 'surface',
}

const URGENCY_ICONS = {
  critical: '🔴',
  high: '🟠',
  medium: '🟡',
  low: '🟢',
  default: '⚪',
}

const customIcon = (type, isSelected, urgency) => {
  const color = HAZARD_COLORS[type] || 'surface'
  const iconChar = HAZARD_ICONS[type] || HAZARD_ICONS.default
  
  const bgColor = urgency ? `bg-${URGENCY_COLORS[urgency]}-500` : `bg-${color}-500`
  
  return L.divIcon({
    className: 'custom-marker',
    html: `
      <div class="marker-wrapper relative ${isSelected ? 'selected' : ''} ${urgency === 'critical' ? 'marker-pulse' : ''}">
        <div class="marker-bg w-10 h-10 rounded-full flex items-center justify-center shadow-lg border-2 border-white
          ${bgColor}
          ${isSelected ? 'ring-2 ring-primary-500 ring-offset-2' : ''}
        ">
          <span class="text-lg">${iconChar}</span>
        </div>
        ${isSelected ? '<div class="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-primary-600 rotate-45"></div>' : ''}
      </div>
    `,
    iconSize: [40, 40],
    iconAnchor: [20, 40],
    popupAnchor: [0, -40],
  })
}

export function HazardMarker({ event, isSelected, onClick }) {
  const color = HAZARD_COLORS[event.type] || 'surface'
  const urgencyColor = URGENCY_COLORS[event.severity] || 'surface'
  
  const handleClick = (e) => {
    e.originalEvent.stopPropagation()
    onClick(event)
  }

  return (
    <Marker
      position={[event.geometry.coordinates[1], event.geometry.coordinates[0]]}
      icon={customIcon(event.type, isSelected, event.severity)}
      onClick={handleClick}
    >
      <Popup
        offset={[0, -20]}
        className="custom-popup"
        autoClose={false}
        closeOnClick={false}
      >
        <div className="p-2 min-w-[200px]">
          <div className="flex items-start gap-2">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-lg bg-${color}-100`}>
              {HAZARD_ICONS[event.type] || HAZARD_ICONS.default}
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="font-semibold text-surface-900 truncate">{event.title}</h4>
              <p className="text-xs text-surface-500">{event.location}</p>
              <div className="flex items-center gap-2 mt-1">
                <span className={`badge-${urgencyColor} text-xs`}>
                  {event.severity?.charAt(0).toUpperCase() + event.severity?.slice(1) || 'Unknown'}
                </span>
                {event.magnitude && (
                  <span className="text-xs text-surface-500">{event.magnitude}</span>
                )}
              </div>
              <p className="text-xs text-surface-400 mt-1">
                {new Date(event.date).toLocaleString()}
              </p>
            </div>
          </div>
        </div>
      </Popup>
    </Marker>
  )
}

export function CitizenReportMarker({ report, isSelected, onClick }) {
  const urgency = report.aiAnalysis?.urgency || report.urgency || 'medium'
  const urgencyColor = URGENCY_COLORS[urgency] || 'surface'
  const urgencyIcon = URGENCY_ICONS[urgency] || URGENCY_ICONS.default
  
  const handleClick = (e) => {
    e.originalEvent.stopPropagation()
    onClick(report)
  }

  return (
    <Marker
      position={[report.location.lat, report.location.lng]}
      icon={L.divIcon({
        className: 'custom-marker',
        html: `
          <div class="marker-wrapper relative ${isSelected ? 'selected' : ''} ${urgency === 'critical' ? 'marker-pulse' : ''}">
            <div class="marker-bg w-10 h-10 rounded-full flex items-center justify-center shadow-lg border-2 border-white
 bg-${urgencyColor}-500
              ${isSelected ? 'ring-2 ring-primary-500 ring-offset-2' : ''}
            ">
              <span class="text-lg">${urgencyIcon}</span>
            </div>
            ${isSelected ? '<div class="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-primary-600 rotate-45"></div>' : ''}
          </div>
        `,
        iconSize: [40, 40],
        iconAnchor: [20, 40],
        popupAnchor: [0, -40],
      })}
      onClick={handleClick}
    >
      <Popup
        offset={[0, -20]}
        className="custom-popup"
        autoClose={false}
        closeOnClick={false}
      >
        <div className="p-2 min-w-[200px]">
          <div className="flex items-start gap-2">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-lg bg-${urgencyColor}-100`}>
              {urgencyIcon}
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="font-semibold text-surface-900 truncate">Citizen Report</h4>
              <p className="text-xs text-surface-500">{report.location.address || 'Location pinned on map'}</p>
              <div className="flex items-center gap-2 mt-1">
                <span className={`badge-${urgencyColor} text-xs`}>
                  {urgency.charAt(0).toUpperCase() + urgency.slice(1)}
                </span>
                <span className="text-xs text-surface-500">{report.type}</span>
              </div>
              <p className="text-xs text-surface-400 mt-1">
                {new Date(report.timestamp).toLocaleString()}
              </p>
            </div>
          </div>
        </div>
      </Popup>
    </Marker>
  )
}