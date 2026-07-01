import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { Layout } from './components/Layout'
import { HazardMap } from './pages/HazardMap'
import { ReportIntake } from './pages/ReportIntake'
import { CopilotChat } from './pages/CopilotChat'
import { ResponderDashboard } from './pages/ResponderDashboard'
import { LoadingSpinner } from './components/ui/LoadingSpinner'

function ProtectedRoute({ children, roles = [] }) {
  const { user, loading, userRole } = useAuth()
  
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    )
  }
  
  if (!user) {
    return <Navigate to="/login" replace />
  }
  
  if (roles.length > 0 && !roles.includes(userRole)) {
    return <Navigate to="/" replace />
  }
  
  return children
}

function AppRoutes() {
  const { user, loading, isResponder, isAdmin } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return (
    <Routes>
      <Route path="/" element={<Navigate to="/map" replace />} />
      <Route path="/map" element={<Layout><HazardMap /></Layout>} />
      <Route path="/report" element={<Layout><ReportIntake /></Layout>} />
      <Route path="/copilot" element={<Layout><CopilotChat /></Layout>} />
      <Route
        path="/dashboard"
        element={
          isResponder ? (
            <Layout><ResponderDashboard /></Layout>
          ) : (
            <Navigate to="/map" replace />
          )
        }
      />
      <Route
        path="/admin"
        element={
          isAdmin ? (
            <Layout><ResponderDashboard /></Layout>
          ) : (
            <Navigate to="/map" replace />
          )
        }
      />
      <Route path="*" element={<Navigate to="/map" replace />} />
    </Routes>
  )
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  )
}

function LoginPage() {
  const { login, loading } = useAuth()
  const [email, setEmail] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [error, setError] = React.useState('')
  const [role, setRole] = React.useState('citizen')
  
  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await login(email, password, role)
    } catch (err) {
      setError(err.message)
    }
  }
  
  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-50 px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary-600 text-white mb-4">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-surface-900">Disaster Intelligence Copilot</h1>
          <p className="text-surface-500 mt-1">AI-powered disaster response platform</p>
        </div>
        
        <div className="card p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="role" className="label">Role</label>
              <select
                id="role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="input"
              >
                <option value="citizen">Citizen</option>
                <option value="responder">Responder</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            
            <div>
              <label htmlFor="email" className="label">Email</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input"
                placeholder="Enter your email"
                required
              />
            </div>
            
            <div>
              <label htmlFor="password" className="label">Password</label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input"
                placeholder="Enter password (demo: any password)"
                required
              />
            </div>
            
            {error && (
              <div className="p-3 rounded-lg bg-danger-50 text-danger-700 text-sm" role="alert">
                {error}
              </div>
            )}
            
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <LoadingSpinner size="sm" />
                  Signing in...
                </span>
              ) : (
                'Sign In'
              )}
            </button>
          </form>
          
          <p className="mt-6 text-center text-sm text-surface-500">
            Demo mode: Use any email/password. Select role to access different views.
          </p>
        </div>
      </div>
    </div>
  )
}

export default App