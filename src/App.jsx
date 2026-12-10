import { lazy, Suspense, useState } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import Navbar from './components/Navbar'
import { ToastProvider } from './components/Toast'
import { useAuth } from './context/AuthContext'

const Login = lazy(() => import('./pages/Login'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Members = lazy(() => import('./pages/Members'))
const Trainers = lazy(() => import('./pages/Trainers'))
const Workouts = lazy(() => import('./pages/Workouts'))
const Schedule = lazy(() => import('./pages/Schedule'))
const Bookings = lazy(() => import('./pages/Bookings'))
const Progress = lazy(() => import('./pages/Progress'))
const Settings = lazy(() => import('./pages/Settings'))

function PrivateRoute({ children, roles }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="app-loading"><div className="loading-mark" /><span>Loading your workspace…</span></div>
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />
  return children
}

function Workspace() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [globalSearch, setGlobalSearch] = useState('')
  const navigate = useNavigate()
  const { user } = useAuth()
  const runSearch = () => {
    if (!globalSearch.trim()) return
    const destination = user?.role === 'Member' ? '/trainers' : '/members'
    navigate(`${destination}?q=${encodeURIComponent(globalSearch.trim())}`)
  }
  return <div className="app-shell">
    <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
    <div className="main-shell"><Navbar onMenu={() => setSidebarOpen(true)} globalSearch={globalSearch} setGlobalSearch={setGlobalSearch} onSearch={runSearch} />
      <main className="page-area"><Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/members" element={<PrivateRoute roles={['Admin', 'Trainer']}><Members /></PrivateRoute>} />
        <Route path="/trainers" element={<PrivateRoute roles={['Admin', 'Member']}><Trainers /></PrivateRoute>} />
        <Route path="/workouts" element={<Workouts />} />
        <Route path="/schedule" element={<Schedule />} />
        <Route path="/bookings" element={<PrivateRoute roles={['Admin', 'Member']}><Bookings /></PrivateRoute>} />
        <Route path="/progress" element={<Progress />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes></main>
    </div>
  </div>
}

function AppRoutes() {
  const { user, loading } = useAuth()
  if (loading) return <div className="app-loading"><div className="loading-mark" /><span>Loading your workspace…</span></div>
  return <Routes><Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} /><Route path="/*" element={<PrivateRoute><Workspace /></PrivateRoute>} /></Routes>
}

export default function App() {
  return <ToastProvider><Suspense fallback={<div className="app-loading"><div className="loading-mark" /><span>Loading your workspace…</span></div>}><AppRoutes /></Suspense></ToastProvider>
}
