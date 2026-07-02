import { useState, useEffect } from 'react'
import { X, MapPin, Clock, AlertTriangle, ExternalLink, ChevronDown, ChevronUp, Image, FileText, Shield, Loader2 } from 'lucide-react'
import { formatDistanceToNow, format } from 'date-fns'
import { LoadingSpinner } from './ui/LoadingSpinner'
import { cn } from '../utils/cn'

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

const URGENCY_LABELS = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}

export function EventSidePanel({ events, selectedEvent, selectedReport, onClose, onEventSelect, onReportSelect, onCenterMap, onGetGuidance, loading }) {
  const [expandedEvent, setExpandedEvent] = useState(null)
  const [aiSummary, setAiSummary] = useState(null)
  const [summaryLoading, setSummaryLoading] = useState(false)

  useEffect(() => {
    if (selectedEvent && !aiSummary) {
      generateSummary(selectedEvent)
    }
  }, [selectedEvent])

  const generateSummary = async (event) => {
    setSummaryLoading(true)
    try {
      const response = await fetch('/api/ai/summarize-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event }),
      })
      if (response.ok) {
        const data = await response.json()
        setAiSummary(data.summary)
      }
    } catch (err) {
      console.error('Failed to generate summary:', err)
    } finally {
      setSummaryLoading(false)
    }
  }

  if (!selectedEvent && !selectedReport) {
    return (
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <div className="p-4 border-b border-surface-200">
          <h2 className="text-lg font-semibold text-surface-900">Events & Reports</h2>
          <p className="text-sm text-surface-500 mt-1">
            {events.length} active events • Click an event on the map to view details
          </p>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto p-4">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <LoadingSpinner size="lg" />
            </div>
          ) : events.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-center text-surface-500">
              <AlertTriangle className="w-12 h-12 mb-4 text-surface-300" />
              <p className="text-lg">No events found</p>
              <p className="text-sm">Try adjusting your filters or time range</p>
            </div>
          ) : (
            <ul className="space-y-2" role="list" aria-label="Active hazard events">
              {events.slice(0, 50).map((event) => (
                <li key={event.id}>
                  <EventListItem
                    event={event}
                    onClick={() => onEventSelect(event)}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    )
  }

  const item = selectedEvent || selectedReport
  const isReport = !!selectedReport
  const color = isReport 
    ? URGENCY_COLORS[item.aiAnalysis?.urgency || item.urgency || 'medium']
    : HAZARD_COLORS[item.type] || 'surface'
  const urgency = isReport 
    ? item.aiAnalysis?.urgency || item.urgency || 'medium'
    : item.severity || 'medium'
  const urgencyLabel = URGENCY_LABELS[urgency] || urgency

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-white rounded-xl border border-surface-200 shadow-card overflow-hidden animate-slide-up">
      <div className="flex items-center justify-between p-4 border-b border-surface-200">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl bg-${color}-100`}>
            {isReport ? '📍' : (HAZARD_ICONS[item.type] || HAZARD_ICONS.default)}
          </div>
          <div>
            <h3 className="font-semibold text-surface-900 truncate max-w-[200px]">
              {isReport ? 'Citizen Report' : item.title}
            </h3>
            <div className="flex items-center gap-2 mt-0.5">
              <span className={`badge-${color} text-xs`}>{urgencyLabel}</span>
              {isReport && (
                <span className="badge-surface text-xs">{item.type}</span>
              )}
            </div>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-2 rounded-lg hover:bg-surface-100 text-surface-500 hover:text-surface-700 transition-colors"
          aria-label="Close panel"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm text-surface-600">
            <MapPin className="w-4 h-4 text-surface-400 flex-shrink-0" />
            <span className="truncate">{isReport ? (item.location.address || 'Pinned location') : item.location}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-surface-600">
            <Clock className="w-4 h-4 text-surface-400 flex-shrink-0" />
            <span>
              {formatDistanceToNow(new Date(item.date || item.timestamp), { addSuffix: true })}
              {' '}
              <span className="text-surface-400">({format(new Date(item.date || item.timestamp), 'PPpp')})</span>
            </span>
          </div>
          {item.magnitude && (
            <div className="flex items-center gap-2 text-sm text-surface-600">
              <AlertTriangle className="w-4 h-4 text-surface-400 flex-shrink-0" />
              <span>Magnitude: {item.magnitude}</span>
            </div>
          )}
          {item.depth && (
            <div className="flex items-center gap-2 text-sm text-surface-600">
              <span className="w-4 h-4 flex-shrink-0" />
              <span>Depth: {item.depth}</span>
            </div>
          )}
          {item.tsunami && (
            <div className="flex items-center gap-2 text-sm text-warning-600 bg-warning-50 px-2 py-1 rounded-lg">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span className="font-medium">Tsunami Warning Active</span>
            </div>
          )}
          {item.alert && (
            <div className="flex items-center gap-2 text-sm text-surface-600">
              <Shield className="w-4 h-4 text-surface-400 flex-shrink-0" />
              <span>Alert Level: {item.alert}</span>
            </div>
          )}
        </div>

        {isReport && item.description && (
          <div className="p-3 rounded-lg bg-surface-50">
            <h4 className="text-sm font-medium text-surface-700 mb-1">Description</h4>
            <p className="text-sm text-surface-600">{item.description}</p>
          </div>
        )}

        {isReport && item.aiAnalysis && (
          <div className="space-y-3 p-3 rounded-lg bg-primary-50 border border-primary-100">
            <h4 className="text-sm font-medium text-primary-700 flex items-center gap-2">
              <Shield className="w-4 h-4" />
              AI Triage Analysis
            </h4>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <span className="text-primary-600">Category:</span>
                <span className="ml-1 text-surface-700 capitalize">{item.aiAnalysis.category?.replace(/_/g, ' ')}</span>
              </div>
              <div>
                <span className="text-primary-600">Urgency:</span>
                <span className="ml-1">
                  <span className={`badge-${URGENCY_COLORS[item.aiAnalysis.urgency] || 'surface'} text-xs`}>
                    {URGENCY_LABELS[item.aiAnalysis.urgency] || item.aiAnalysis.urgency}
                  </span>
                </span>
              </div>
            </div>
            <p className="text-sm text-primary-600 mt-2">{item.aiAnalysis.justification}</p>
          </div>
        )}

        {!isReport && (
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-surface-700">AI Summary</h4>
            {summaryLoading ? (
              <div className="flex items-center gap-2">
                <LoadingSpinner size="sm" />
                <span className="text-sm text-surface-500">Generating summary...</span>
              </div>
            ) : aiSummary ? (
              <p className="text-sm text-surface-600">{aiSummary}</p>
            ) : (
              <button
                onClick={() => generateSummary(item)}
                className="btn-secondary btn-sm w-full"
              >
                Generate AI Summary
              </button>
            )}
          </div>
        )}

        {item.description && !isReport && (
          <details className="group">
            <summary className="flex items-center justify-between cursor-pointer text-sm font-medium text-surface-700 p-2 rounded-lg hover:bg-surface-50">
              <span>Full Description</span>
              <ChevronDown className="w-4 h-4 text-surface-400 group-open:rotate-180 transition-transform" />
            </summary>
            <div className="mt-2 p-3 bg-surface-50 rounded-lg text-sm text-surface-600">
              {item.description}
            </div>
          </details>
        )}

        {item.url && (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-sm text-primary-600 hover:text-primary-700 font-medium"
          >
            <ExternalLink className="w-4 h-4" />
            View Official Source
          </a>
        )}

        {isReport && item.photoUrl && (
          <div className="p-3 rounded-lg bg-surface-50">
            <h4 className="text-sm font-medium text-surface-700 mb-2 flex items-center gap-1">
              <Image className="w-4 h-4" />
              Attached Photo
            </h4>
            <img
              src={item.photoUrl}
              alt="Report photo"
              className="w-full h-48 object-cover rounded-lg"
            />
          </div>
        )}
      </div>

      <div className="p-4 border-t border-surface-200 bg-surface-50">
        <div className="flex gap-2">
          <button
            className="btn-secondary flex-1 btn-sm"
            onClick={() => onCenterMap && onCenterMap(item)}
          >
            <MapPin className="w-4 h-4 mr-1" />
            Center on Map
          </button>
          <button
            className="btn-primary flex-1 btn-sm"
            onClick={() => onGetGuidance && onGetGuidance(item, isReport)}
          >
            <Shield className="w-4 h-4 mr-1" />
            {isReport ? 'Ask Gemini' : 'Ask Gemini'}
          </button>
        </div>
      </div>
    </div>
  )
}

function EventListItem({ event, onClick }) {
  const color = HAZARD_COLORS[event.type] || 'surface'
  const urgencyColor = URGENCY_COLORS[event.severity] || 'surface'

  return (
    <button
      onClick={onClick}
      className="w-full text-left p-3 rounded-lg hover:bg-surface-50 transition-colors border border-surface-100 hover:border-surface-200"
    >
      <div className="flex items-start gap-3">
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-base bg-${color}-100 flex-shrink-0`}>
          {HAZARD_ICONS[event.type] || HAZARD_ICONS.default}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-medium text-surface-900 truncate">{event.title}</h4>
            <span className={`badge-${urgencyColor} text-xs whitespace-nowrap flex-shrink-0`}>
              {event.severity?.charAt(0).toUpperCase() + event.severity?.slice(1) || 'Unknown'}
            </span>
          </div>
          <p className="text-xs text-surface-500 mt-1 truncate">{event.location}</p>
          <p className="text-xs text-surface-400 mt-0.5">
            {formatDistanceToNow(new Date(event.date), { addSuffix: true })}
          </p>
        </div>
      </div>
    </button>
  )
}