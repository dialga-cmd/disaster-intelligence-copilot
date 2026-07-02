import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { 
  AlertTriangle, 
  MapPin, 
  Clock, 
  CheckCircle, 
  XCircle, 
  TrendingUp,
  Filter,
  Search,
  Eye,
  Download,
  RefreshCw,
  Shield,
  User,
  Bell,
  ChevronDown,
  ChevronUp,
  Image,
  Inbox,
} from 'lucide-react'
import { formatDistanceToNow, format } from 'date-fns'
import { cn } from '../utils/cn'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'
import { HazardEventService } from '../services/hazardEvents'

const URGENCY_COLORS = {
  critical: 'danger',
  high: 'warning',
  medium: 'primary',
  low: 'success',
}

const URGENCY_LABELS = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}

const URGENCY_ORDER = { critical: 0, high: 1, medium: 2, low: 3 }

export function ResponderDashboard() {
  const { user, userRole } = useAuth()
  const [reports, setReports] = useState([])
  const [alerts, setAlerts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [filters, setFilters] = useState({
    urgency: '',
    category: '',
    search: '',
    status: 'all',
  })
  const [sortConfig, setSortConfig] = useState({ key: 'urgency', direction: 'asc' })
  const [expandedReport, setExpandedReport] = useState(null)

  useEffect(() => {
    fetchData()
    const interval = setInterval(fetchData, 30000)
    return () => clearInterval(interval)
  }, [])

  const fetchData = async () => {
    try {
      setLoading(true)
      const [reportsData, alertsData] = await Promise.allSettled([
        HazardEventService.fetchCitizenReports(),
        HazardEventService.fetchSurgeAlerts(),
      ])
      
      if (reportsData.status === 'fulfilled') setReports(reportsData.value)
      if (alertsData.status === 'fulfilled') setAlerts(alertsData.value)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleStatusChange = async (reportId, newStatus) => {
    try {
      await fetch('/api/reports/' + reportId, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      })
      setReports(prev => prev.map(r => r.id === reportId ? { ...r, status: newStatus } : r))
    } catch (err) {
      console.error('Failed to update status:', err)
    }
  }

  const handleAcknowledge = (reportId) => handleStatusChange(reportId, 'acknowledged')
  const handleResolve = (reportId) => handleStatusChange(reportId, 'resolved')

  const handleExport = () => {
    const rows = [
      ['ID', 'Timestamp', 'Status', 'Urgency', 'Category', 'Description', 'Location', 'AI Confidence'],
      ...filteredReports.map(r => [
        r.id,
        r.timestamp,
        r.status || 'pending',
        r.aiAnalysis?.urgency || '',
        r.aiAnalysis?.category?.replace(/_/g, ' ') || r.type || '',
        `"${(r.description || '').replace(/"/g, '""')}"`,
        r.location?.address || (r.location ? `${r.location.lat},${r.location.lng}` : ''),
        r.aiAnalysis?.confidence ? `${(r.aiAnalysis.confidence * 100).toFixed(0)}%` : '',
      ])
    ]
    const csv = rows.map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `reports-export-${new Date().toISOString().slice(0,10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const filteredReports = reports
    .filter(r => {
      if (filters.urgency && r.aiAnalysis?.urgency !== filters.urgency) return false
      if (filters.category && r.aiAnalysis?.category !== filters.category) return false
      if (filters.status !== 'all' && r.status !== filters.status) return false
      if (filters.search) {
        const query = filters.search.toLowerCase()
        const desc = r.description?.toLowerCase() || ''
        const loc = r.location?.address?.toLowerCase() || ''
        if (!desc.includes(query) && !loc.includes(query)) return false
      }
      return true
    })
    .sort((a, b) => {
      if (sortConfig.key === 'urgency') {
        return sortConfig.direction === 'asc' 
          ? URGENCY_ORDER[a.aiAnalysis?.urgency] - URGENCY_ORDER[b.aiAnalysis?.urgency]
          : URGENCY_ORDER[b.aiAnalysis?.urgency] - URGENCY_ORDER[a.aiAnalysis?.urgency]
      }
      const aVal = a[sortConfig.key]
      const bVal = b[sortConfig.key]
      if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1
      if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1
      return 0
    })

  const categories = [...new Set(reports.map(r => r.aiAnalysis?.category).filter(Boolean))]
  const urgencyLevels = ['critical', 'high', 'medium', 'low']

  const requestSort = (key) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }))
  }

  return (
    <div className="h-full flex flex-col">
      <div className="bg-gradient-to-r from-primary-900 to-primary-700 -mx-4 -mt-4 p-6 sm:p-8 sm:-mx-8 sm:-mt-8 shadow-md rounded-b-2xl sm:rounded-b-3xl mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/10 backdrop-blur-md rounded-xl">
              <Shield className="w-8 h-8 text-primary-50" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Responder Dashboard
              </h1>
              <p className="text-primary-100 mt-1 flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-warning-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-warning-500"></span>
                </span>
                {reports.length} active reports • {alerts.length} surge alerts • Last updated: {format(new Date(), 'HH:mm:ss')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={fetchData}
              disabled={loading}
              className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg font-medium transition-colors border border-white/20 flex items-center gap-2 backdrop-blur-sm"
            >
              <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin-slow')} />
              <span className="hidden sm:inline">Refresh Data</span>
            </button>
            <button onClick={handleExport} className="px-4 py-2 bg-white hover:bg-primary-50 text-primary-900 rounded-lg font-medium transition-colors flex items-center gap-2 shadow-sm">
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Export List</span>
            </button>
          </div>
        </div>
      </div>

      {alerts.length > 0 && (
        <div className="mb-6 animate-slide-down">
          <div className="bg-warning-50 border border-warning-200 rounded-xl p-4">
            <h3 className="font-semibold text-warning-800 flex items-center gap-2 mb-2">
              <Bell className="w-5 h-5" />
              Surge Alerts ({alerts.length})
            </h3>
            <div className="space-y-2">
              {alerts.map((alert) => (
                <div key={alert.id} className="bg-white rounded-lg p-3 border border-warning-200">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-5 h-5 text-warning-600" />
                      <span className="font-medium text-warning-800">
                        {alert.category} surge in {alert.area}
                      </span>
                    </div>
                    <span className="text-sm text-warning-600">
                      +{alert.increase}% vs baseline
                    </span>
                  </div>
                  <p className="text-sm text-warning-700 mt-1">
                    {alert.count} reports in last hour (baseline: {alert.baseline}/hr)
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="card flex-1 overflow-hidden flex flex-col">
        <div className="p-4 border-b border-surface-200 bg-surface-50">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400" />
              <input
                type="text"
                placeholder="Search reports..."
                value={filters.search}
                onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                className="input pl-10"
              />
            </div>
            <select
              value={filters.urgency}
              onChange={(e) => setFilters(prev => ({ ...prev, urgency: e.target.value }))}
              className="input w-auto min-w-[140px]"
            >
              <option value="">All Urgencies</option>
              {urgencyLevels.map(u => (
                <option key={u} value={u}>{URGENCY_LABELS[u]}</option>
              ))}
            </select>
            <select
              value={filters.category}
              onChange={(e) => setFilters(prev => ({ ...prev, category: e.target.value }))}
              className="input w-auto min-w-[160px]"
            >
              <option value="">All Categories</option>
              {categories.map(c => (
                <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>
              ))}
            </select>
            <select
              value={filters.status}
              onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
              className="input w-auto min-w-[140px]"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="acknowledged">Acknowledged</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>
        </div>

        <div className="flex-1 overflow-hidden">
          {loading && reports.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <LoadingSpinner size="lg" />
            </div>
          ) : error ? (
            <div className="flex items-center justify-center h-full p-4">
              <div className="text-center">
                <AlertTriangle className="w-12 h-12 text-danger-500 mx-auto mb-4" />
                <p className="text-danger-700">{error}</p>
                <button onClick={fetchData} className="btn-primary mt-4">Retry</button>
              </div>
            </div>
          ) : filteredReports.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center p-8">
              <Inbox className="w-12 h-12 text-surface-300 mb-4" />
              <p className="text-lg text-surface-500">No reports match your filters</p>
              <p className="text-sm text-surface-400">Try adjusting your search or filter criteria</p>
            </div>
          ) : (
            <div className="h-full overflow-y-auto">
              <table className="w-full" role="table">
                <thead className="sticky top-0 bg-surface-50 border-b border-surface-200">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">
                      Urgency
                    </th>
                    <th 
                      className="px-4 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider cursor-pointer hover:text-surface-700"
                      onClick={() => requestSort('timestamp')}
                    >
                      Time
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">
                      Location
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">
                      Category
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">
                      Description
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-surface-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
<tbody className="divide-y divide-surface-200">
                  {filteredReports.map((report) => [
                    <tr 
                      key={report.id}
                      className={cn(
                        'hover:bg-surface-50 transition-colors',
                        expandedReport === report.id && 'bg-primary-50'
                      )}
                    >
                      <td className="px-4 py-3">
                        <span className={cn(
                          'badge',
                          `badge-${URGENCY_COLORS[report.aiAnalysis?.urgency] || 'surface'}`
                        )}>
                          {URGENCY_LABELS[report.aiAnalysis?.urgency] || 'Unknown'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-surface-600">
                        <div className="font-medium">
                          {formatDistanceToNow(new Date(report.timestamp), { addSuffix: true })}
                        </div>
                        <div className="text-xs text-surface-400">
                          {format(new Date(report.timestamp), 'MMM d, HH:mm')}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 text-sm text-surface-600">
                          <MapPin className="w-4 h-4 text-surface-400" />
                          <span className="truncate max-w-[200px] block">
                            {report.location?.address || `Lat: ${report.location?.lat?.toFixed(4)}, Lng: ${report.location?.lng?.toFixed(4)}`}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="badge-surface text-xs capitalize">
                          {report.aiAnalysis?.category?.replace(/_/g, ' ') || report.type}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm text-surface-700 truncate max-w-[300px]">
                          {report.description}
                        </p>
                        {report.photoUrl && (
                          <span className="text-xs text-primary-600 flex items-center gap-1">
                            <Image className="w-3 h-3" />
                            Photo attached
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn(
                          'badge',
                          report.status === 'resolved' && 'badge-success',
                          report.status === 'acknowledged' && 'badge-primary',
                          report.status === 'pending' && 'badge-warning',
                        )}>
                          {report.status || 'pending'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => setExpandedReport(expandedReport === report.id ? null : report.id)}
                            className="p-2 rounded-lg hover:bg-surface-100 text-surface-500 hover:text-surface-700"
                            aria-label={expandedReport === report.id ? 'Collapse' : 'Expand'}
                          >
                            {expandedReport === report.id ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                          </button>
                          {report.status === 'pending' && (
                            <button
                              onClick={() => handleAcknowledge(report.id)}
                              className="btn-primary btn-sm"
                            >
                              Acknowledge
                            </button>
                          )}
                          {report.status === 'acknowledged' && (
                            <button
                              onClick={() => handleResolve(report.id)}
                              className="btn-success btn-sm"
                            >
                              Resolve
                            </button>
                          )}
                          {report.status === 'resolved' && (
                            <CheckCircle className="w-5 h-5 text-success-600" />
                          )}
                        </div>
                      </td>
                    </tr>,
                    expandedReport === report.id && (
                      <tr key={`${report.id}-expanded`} className="bg-primary-50">
                        <td colSpan={7} className="px-4 pb-4">
                          <div className="p-4 bg-white rounded-lg border border-surface-200 space-y-3">
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                              <div>
                                <p className="text-surface-500">Reporter</p>
                                <p className="font-medium capitalize">{report.reporter || 'citizen'}</p>
                              </div>
                              <div>
                                <p className="text-surface-500">AI Urgency</p>
                                <p className="font-medium">
                                  <span className={cn('badge', `badge-${URGENCY_COLORS[report.aiAnalysis?.urgency] || 'surface'}`)}>
                                    {URGENCY_LABELS[report.aiAnalysis?.urgency]}
                                  </span>
                                </p>
                              </div>
                              <div>
                                <p className="text-surface-500">AI Category</p>
                                <p className="font-medium capitalize">{report.aiAnalysis?.category?.replace(/_/g, ' ')}</p>
                              </div>
                              <div>
                                <p className="text-surface-500">AI Confidence</p>
                                <p className="font-medium">{report.aiAnalysis?.confidence ? `${(report.aiAnalysis.confidence * 100).toFixed(0)}%` : 'N/A'}</p>
                              </div>
                            </div>
                            
                            {report.aiAnalysis?.justification && (
                              <div className="p-3 bg-surface-50 rounded-lg">
                                <p className="text-sm font-medium text-surface-700 mb-1">AI Justification</p>
                                <p className="text-sm text-surface-600">{report.aiAnalysis.justification}</p>
                              </div>
                            )}
                            
                            {report.aiAnalysis?.visionAnalysis && (
                              <div className="p-3 bg-primary-50 border border-primary-200 rounded-lg">
                                <p className="text-sm font-medium text-primary-700 mb-1 flex items-center gap-1">
                                  <Image className="w-4 h-4" />
                                  Vision Analysis
                                </p>
                                <p className="text-sm text-primary-800">{report.aiAnalysis.visionAnalysis}</p>
                              </div>
                            )}
                            
                            {report.photoUrl && (
                              <div>
                                <p className="text-sm font-medium text-surface-700 mb-2">Attached Photo</p>
                                <img src={report.photoUrl} alt="Report photo" className="max-h-64 rounded-lg" />
                              </div>
                            )}
                            
                            <div className="flex gap-2 pt-2">
                              {report.status === 'pending' && (
                                <button
                                  onClick={() => handleAcknowledge(report.id)}
                                  className="btn-primary btn-sm flex-1"
                                >
                                  Acknowledge
                                </button>
                              )}
                              {report.status === 'acknowledged' && (
                                <button
                                  onClick={() => handleResolve(report.id)}
                                  className="btn-success btn-sm flex-1"
                                >
                                  Resolve
                                </button>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    ),
                  ])}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}