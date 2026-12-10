import { Bell, ChevronDown, Menu } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from './Toast'
import SearchBar from './SearchBar'

const titles = { '/': 'Dashboard', '/members': 'Members', '/trainers': 'Trainers', '/workouts': 'Workout plans', '/schedule': 'Schedule', '/bookings': 'Bookings', '/progress': 'Progress', '/settings': 'Settings' }
export default function Navbar({ onMenu, globalSearch, setGlobalSearch, onSearch }) {
  const { pathname } = useLocation()
  const { user } = useAuth()
  const notify = useToast()
  return <header className="topbar"><button className="icon-btn mobile-menu" onClick={onMenu} aria-label="Open navigation"><Menu size={21} /></button>
    <div className="topbar-title"><h1>{titles[pathname] || 'Dashboard'}</h1><span className="breadcrumb">Workspace <b>/</b> {titles[pathname] || 'Dashboard'}</span></div>
    <div className="topbar-actions"><div className="nav-search"><SearchBar value={globalSearch} onChange={setGlobalSearch} onKeyDown={event => { if (event.key === 'Enter') onSearch() }} placeholder="Search anything..." /><kbd onClick={onSearch}>↵</kbd></div>
      <button className="icon-btn notification-btn" aria-label="Notifications" onClick={() => notify('You’re all caught up — no new notifications.')}><Bell size={19} /><i /></button>
      <div className="nav-user"><div className="avatar avatar-small">{user?.name?.split(' ').map(part => part[0]).slice(0, 2).join('')}</div><div><strong>{user?.name}</strong><span>{user?.role}</span></div><ChevronDown size={15} /></div>
    </div>
  </header>
}
