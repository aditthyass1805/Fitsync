import { Activity, CalendarDays, ChartNoAxesCombined, Dumbbell, LayoutDashboard, LogOut, Settings, Users, UserRound, X, ClipboardList } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from './Toast'

const allItems = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard, roles: ['Admin', 'Trainer', 'Member'] },
  { label: 'Members', to: '/members', icon: Users, roles: ['Admin', 'Trainer'] },
  { label: 'Trainers', to: '/trainers', icon: UserRound, roles: ['Admin', 'Member'] },
  { label: 'Workout plans', to: '/workouts', icon: Dumbbell, roles: ['Admin', 'Trainer', 'Member'] },
  { label: 'Schedule', to: '/schedule', icon: CalendarDays, roles: ['Admin', 'Trainer', 'Member'] },
  { label: 'Bookings', to: '/bookings', icon: ClipboardList, roles: ['Admin', 'Member'] },
  { label: 'Progress', to: '/progress', icon: ChartNoAxesCombined, roles: ['Admin', 'Trainer', 'Member'] },
]

export default function Sidebar({ open, onClose }) {
  const { user, logout } = useAuth()
  const notify = useToast()
  const handleLogout = async () => {
    try { await logout() }
    catch (error) { notify(error.message, 'error') }
  }
  return <><div className={`sidebar-scrim ${open ? 'visible' : ''}`} onClick={onClose} />
    <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><Activity size={21} strokeWidth={2.8} /></div><span>fit<span>sync</span></span><button className="icon-btn sidebar-close" onClick={onClose}><X size={19} /></button></div>
      <div className="workspace-label">WORKSPACE</div>
      <nav className="side-nav">{allItems.filter(item => item.roles.includes(user?.role)).map(item => <NavLink key={item.to} to={item.to} end={item.to === '/'} onClick={onClose} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><item.icon size={18} strokeWidth={1.8} /><span>{item.label}</span>{item.label === 'Bookings' && user?.role === 'Member' && <i className="nav-indicator" />}</NavLink>)}</nav>
      <div className="sidebar-bottom"><NavLink to="/settings" onClick={onClose} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><Settings size={18} /><span>Settings</span></NavLink>
        <div className="sidebar-profile"><div className="avatar avatar-small">{user?.name?.split(' ').map(part => part[0]).slice(0, 2).join('')}</div><div className="profile-copy"><strong>{user?.name}</strong><span>{user?.role} account</span></div><button className="logout-btn" title="Log out" onClick={handleLogout}><LogOut size={17} /></button></div>
      </div>
    </aside>
  </>
}
