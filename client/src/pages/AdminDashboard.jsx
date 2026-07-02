import { useState, useEffect } from 'react'
import { 
  Shield, Users, Activity, Server, Cpu, Database, CheckCircle,
  RefreshCw, Globe, Settings, Trash2, Edit2, UserCheck, UserX,
  ToggleLeft, ToggleRight, AlertTriangle, Bell, Lock
} from 'lucide-react'
import { format } from 'date-fns'
import { cn } from '../utils/cn'
import { LoadingSpinner } from '../components/ui/LoadingSpinner'

const MOCK_USERS = [
  { id: 1, email: 'admin@disaster.io', role: 'admin',     status: 'active',   joined: '2026-06-01', reports: 0,  logins: 48 },
  { id: 2, email: 'responder1@fdny.gov', role: 'responder', status: 'active', joined: '2026-06-10', reports: 0,  logins: 31 },
  { id: 3, email: 'responder2@fema.gov', role: 'responder', status: 'active', joined: '2026-06-15', reports: 0,  logins: 12 },
  { id: 4, email: 'citizen@gmail.com',  role: 'citizen',  status: 'active',   joined: '2026-06-20', reports: 5,  logins: 8  },
  { id: 5, email: 'reporter2@yahoo.com',role: 'citizen',  status: 'suspended',joined: '2026-06-22', reports: 12, logins: 3  },
  { id: 6, email: 'field@redcross.org', role: 'responder',status: 'active',   joined: '2026-06-25', reports: 0,  logins: 19 },
]

const ROLE_COLORS = {
  admin:     'badge-danger',
  responder: 'badge-primary',
  citizen:   'badge-surface',
}

const STATUS_COLORS = {
  active:    'badge-success',
  suspended: 'badge-warning',
}

const API_CONFIGS = [
  { id: 'eonet',   name: 'NASA EONET',      desc: 'Global natural hazards',  enabled: true,  syncInterval: '5 min',  lastSync: '2 mins ago' },
  { id: 'usgs',    name: 'USGS Earthquakes',desc: 'Real-time seismic data',  enabled: true,  syncInterval: '5 min',  lastSync: '5 mins ago' },
  { id: 'gdacs',   name: 'GDACS Alerts',    desc: 'Global disaster alerts',  enabled: false, syncInterval: '15 min', lastSync: 'Never'      },
  { id: 'openweather', name: 'OpenWeather', desc: 'Severe weather warnings', enabled: false, syncInterval: '10 min', lastSync: 'Never'      },
]

const ACTIVITY_LOG = [
  { event: 'Surge detection triggered (Wildfire, CA)', service: 'Analytics Engine', status: 'warning', time: '2 mins ago' },
  { event: 'Scheduled sync with USGS completed',       service: 'Data Fetcher',     status: 'success', time: '5 mins ago' },
  { event: 'New responder account provisioned',         service: 'Auth Service',     status: 'success', time: '1 hour ago' },
  { event: 'Gemini context embedding updated (NDMA v3)', service: 'RAG Pipeline',   status: 'success', time: '3 hours ago' },
  { event: 'Citizen report spam flagged & auto-removed', service: 'Moderation AI',  status: 'warning', time: '4 hours ago' },
  { event: 'Firebase backup snapshot created',          service: 'Cloud Storage',   status: 'success', time: '6 hours ago' },
]

export function AdminDashboard() {
  const [loading, setLoading]         = useState(true)
  const [lastRefreshed, setLastRefreshed] = useState(new Date())
  const [users, setUsers]             = useState(MOCK_USERS)
  const [apis, setApis]               = useState(API_CONFIGS)
  const [activeTab, setActiveTab]     = useState('overview') // overview | users | apis | logs

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 600)
    return () => clearTimeout(timer)
  }, [])

  const handleRefresh = () => {
    setLoading(true)
    setTimeout(() => { setLoading(false); setLastRefreshed(new Date()) }, 600)
  }

  const toggleUserStatus = (userId) => {
    setUsers(prev => prev.map(u => u.id === userId
      ? { ...u, status: u.status === 'active' ? 'suspended' : 'active' }
      : u
    ))
  }

  const cycleUserRole = (userId) => {
    const order = ['citizen', 'responder', 'admin']
    setUsers(prev => prev.map(u => {
      if (u.id !== userId) return u
      const next = order[(order.indexOf(u.role) + 1) % order.length]
      return { ...u, role: next }
    }))
  }

  const toggleApi = (apiId) => {
    setApis(prev => prev.map(a => a.id === apiId ? { ...a, enabled: !a.enabled } : a))
  }

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'users',    label: `Users (${users.length})` },
    { id: 'apis',     label: 'API Config' },
    { id: 'logs',     label: 'Activity Log' },
  ]

  return (
    <div className="h-full flex flex-col">
      {/* Premium Header */}
      <div className="bg-gradient-to-r from-primary-900 to-primary-700 -mx-4 -mt-4 p-6 sm:p-8 sm:-mx-8 sm:-mt-8 shadow-md rounded-b-2xl sm:rounded-b-3xl mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/10 backdrop-blur-md rounded-xl">
              <Shield className="w-8 h-8 text-primary-50" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Admin Console</h1>
              <p className="text-primary-100 mt-1 flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-success-500" />
                </span>
                System Operational • Last synced: {format(lastRefreshed, 'HH:mm:ss')}
              </p>
            </div>
          </div>
          <button
            onClick={handleRefresh}
            disabled={loading}
            className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg font-medium transition-colors border border-white/20 flex items-center gap-2 backdrop-blur-sm"
          >
            <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin-slow')} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>

        {/* Tabs inside header */}
        <div className="flex gap-1 mt-5 overflow-x-auto">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors',
                activeTab === tab.id
                  ? 'bg-white text-primary-900 shadow'
                  : 'text-primary-100 hover:bg-white/10'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex-1 flex items-center justify-center">
          <LoadingSpinner size="lg" />
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto pb-6 space-y-6">

          {/* ===== OVERVIEW TAB ===== */}
          {activeTab === 'overview' && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { icon: Users,    label: 'Total Users',       value: users.length,                         badge: `${users.filter(u=>u.status==='active').length} active`,    color: 'primary' },
                  { icon: Activity, label: 'Reports (24h)',      value: 342,                                  badge: '+18 today',                                                  color: 'success' },
                  { icon: Cpu,      label: 'AI Engine Load',     value: '24%',                                badge: 'Optimal',                                                    color: 'info'    },
                  { icon: Database, label: 'DB Latency',         value: '42ms',                               badge: 'EU-West1',                                                   color: 'warning' },
                ].map(({ icon: Icon, label, value, badge, color }) => (
                  <div key={label} className="card p-5 bg-white border border-surface-200">
                    <div className="flex items-start justify-between mb-2">
                      <div className={`p-2 bg-${color}-50 rounded-lg`}>
                        <Icon className={`w-5 h-5 text-${color}-600`} />
                      </div>
                      <span className="badge badge-surface text-xs">{badge}</span>
                    </div>
                    <p className="text-surface-500 text-sm font-medium">{label}</p>
                    <p className="text-2xl font-bold text-surface-900 mt-1">{value}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* API Summary */}
                <div className="card p-6 border border-surface-200">
                  <h3 className="text-lg font-bold text-surface-900 mb-4 flex items-center gap-2">
                    <Server className="w-5 h-5 text-surface-400" /> API Connections
                  </h3>
                  <div className="space-y-3">
                    {apis.map(api => (
                      <div key={api.id} className="flex items-center justify-between p-3 rounded-lg bg-surface-50 border border-surface-100">
                        <div>
                          <p className="font-medium text-surface-900 text-sm">{api.name}</p>
                          <p className="text-xs text-surface-500">Sync every {api.syncInterval}</p>
                        </div>
                        <span className={cn('badge', api.enabled ? 'badge-success' : 'badge-surface')}>
                          {api.enabled ? 'Active' : 'Disabled'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recent log preview */}
                <div className="card border border-surface-200 col-span-1 lg:col-span-2">
                  <div className="p-6 border-b border-surface-100">
                    <h3 className="text-lg font-bold text-surface-900">Recent Activity</h3>
                  </div>
                  <div className="divide-y divide-surface-100">
                    {ACTIVITY_LOG.slice(0, 4).map((log, i) => (
                      <div key={i} className="px-6 py-3 flex items-center gap-3 hover:bg-surface-50">
                        <span className={cn('w-2 h-2 rounded-full flex-shrink-0',
                          log.status === 'warning' ? 'bg-warning-500' : 'bg-success-500'
                        )} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-surface-900 truncate">{log.event}</p>
                          <p className="text-xs text-surface-500">{log.service} • {log.time}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="p-4">
                    <button onClick={() => setActiveTab('logs')} className="text-sm text-primary-600 hover:underline font-medium">
                      View full log →
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ===== USERS TAB ===== */}
          {activeTab === 'users' && (
            <div className="card border border-surface-200 overflow-hidden">
              <div className="p-6 border-b border-surface-100 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-surface-900">User Management</h3>
                  <p className="text-sm text-surface-500 mt-1">Click a role badge to cycle it. Toggle the switch to suspend/activate.</p>
                </div>
                <div className="flex items-center gap-2 text-sm text-surface-500">
                  <Users className="w-4 h-4" />
                  {users.filter(u => u.status === 'active').length} active / {users.length} total
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-surface-500 uppercase bg-surface-50 border-b border-surface-200">
                    <tr>
                      <th className="px-6 py-3">Email</th>
                      <th className="px-6 py-3">Role</th>
                      <th className="px-6 py-3">Status</th>
                      <th className="px-6 py-3">Reports</th>
                      <th className="px-6 py-3">Logins</th>
                      <th className="px-6 py-3">Joined</th>
                      <th className="px-6 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-100">
                    {users.map(user => (
                      <tr key={user.id} className={cn('hover:bg-surface-50 transition-colors', user.status === 'suspended' && 'opacity-60')}>
                        <td className="px-6 py-4 font-medium text-surface-900">{user.email}</td>
                        <td className="px-6 py-4">
                          <button
                            onClick={() => cycleUserRole(user.id)}
                            className={cn('badge cursor-pointer hover:opacity-80 transition-opacity', ROLE_COLORS[user.role])}
                            title="Click to cycle role"
                          >
                            {user.role}
                          </button>
                        </td>
                        <td className="px-6 py-4">
                          <span className={cn('badge', STATUS_COLORS[user.status])}>{user.status}</span>
                        </td>
                        <td className="px-6 py-4 text-surface-600">{user.reports}</td>
                        <td className="px-6 py-4 text-surface-600">{user.logins}</td>
                        <td className="px-6 py-4 text-surface-500">{user.joined}</td>
                        <td className="px-6 py-4 text-right">
                          <button
                            onClick={() => toggleUserStatus(user.id)}
                            className={cn(
                              'inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-lg transition-colors',
                              user.status === 'active'
                                ? 'bg-warning-50 text-warning-700 hover:bg-warning-100'
                                : 'bg-success-50 text-success-700 hover:bg-success-100'
                            )}
                          >
                            {user.status === 'active' ? <UserX className="w-3 h-3" /> : <UserCheck className="w-3 h-3" />}
                            {user.status === 'active' ? 'Suspend' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ===== API CONFIG TAB ===== */}
          {activeTab === 'apis' && (
            <div className="space-y-4">
              <div className="card border border-surface-200 overflow-hidden">
                <div className="p-6 border-b border-surface-100">
                  <h3 className="text-lg font-bold text-surface-900">Data Source Configuration</h3>
                  <p className="text-sm text-surface-500 mt-1">Enable or disable external data feeds. Changes apply on next sync cycle.</p>
                </div>
                <div className="divide-y divide-surface-100">
                  {apis.map(api => (
                    <div key={api.id} className="p-6 flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', api.enabled ? 'bg-primary-50' : 'bg-surface-100')}>
                          <Globe className={cn('w-5 h-5', api.enabled ? 'text-primary-600' : 'text-surface-400')} />
                        </div>
                        <div>
                          <p className="font-semibold text-surface-900">{api.name}</p>
                          <p className="text-sm text-surface-500">{api.desc}</p>
                          <p className="text-xs text-surface-400 mt-1">Sync interval: {api.syncInterval} • Last synced: {api.lastSync}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className={cn('badge', api.enabled ? 'badge-success' : 'badge-surface')}>
                          {api.enabled ? 'Enabled' : 'Disabled'}
                        </span>
                        <button
                          onClick={() => toggleApi(api.id)}
                          className={cn(
                            'relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none',
                            api.enabled ? 'bg-primary-600' : 'bg-surface-300'
                          )}
                          role="switch"
                          aria-checked={api.enabled}
                        >
                          <span className={cn(
                            'inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform',
                            api.enabled ? 'translate-x-6' : 'translate-x-1'
                          )} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card p-6 border border-warning-200 bg-warning-50">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-warning-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-warning-900">Surge Alert Thresholds</p>
                    <p className="text-sm text-warning-700 mt-1">
                      A surge alert fires when a category receives <strong>≥3 reports</strong> in the last hour with a <strong>&gt;100% increase</strong> vs the prior 23-hour baseline. Contact the platform admin to adjust these thresholds.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ===== LOGS TAB ===== */}
          {activeTab === 'logs' && (
            <div className="card border border-surface-200 overflow-hidden">
              <div className="p-6 border-b border-surface-100 flex items-center justify-between">
                <h3 className="text-lg font-bold text-surface-900">System Activity Log</h3>
                <span className="text-xs text-surface-400">Showing last 24 hours</span>
              </div>
              <div className="divide-y divide-surface-100">
                {ACTIVITY_LOG.map((log, i) => (
                  <div key={i} className="px-6 py-4 flex items-start gap-4 hover:bg-surface-50">
                    <span className={cn(
                      'w-2.5 h-2.5 rounded-full flex-shrink-0 mt-1.5',
                      log.status === 'warning' ? 'bg-warning-500' : 'bg-success-500'
                    )} />
                    <div className="flex-1">
                      <p className="font-medium text-surface-900">{log.event}</p>
                      <p className="text-sm text-surface-500 mt-0.5">{log.service}</p>
                    </div>
                    <div className="text-right">
                      <span className={cn('badge', log.status === 'warning' ? 'badge-warning' : 'badge-success')}>
                        {log.status}
                      </span>
                      <p className="text-xs text-surface-400 mt-1">{log.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      )}
    </div>
  )
}
