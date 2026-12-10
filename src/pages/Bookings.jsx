import { useCallback, useMemo, useState } from 'react'
import { CalendarDays, X } from 'lucide-react'
import DataTable from '../components/DataTable'
import DataState from '../components/DataState'
import SearchBar from '../components/SearchBar'
import StatusBadge from '../components/StatusBadge'
import SessionCard from '../components/SessionCard'
import { useToast } from '../components/Toast'
import { useRemoteData } from '../hooks/useRemoteData'
import { useAuth } from '../context/AuthContext'
import { bookSession, cancelBooking, getBookings } from '../services/bookingService'
import { getSchedules } from '../services/scheduleService'

const emptyData = { bookings: [], schedules: [] }
export default function Bookings() {
  const { user } = useAuth()
  const loadData = useCallback(async () => {
    const [bookings, schedules] = await Promise.all([
      getBookings(),
      getSchedules({ includeBookingCounts: user?.role === 'Admin' }),
    ])
    return { bookings, schedules }
  }, [user?.role])
  const { data, setData, loading, error, reload } = useRemoteData(loadData, emptyData)
  const { bookings, schedules } = data
  const [statusFilter, setStatusFilter] = useState('All statuses')
  const [search, setSearch] = useState('')
  const [cancelling, setCancelling] = useState(null)
  const [bookingId, setBookingId] = useState(null)
  const notify = useToast()
  const memberMode = user?.role === 'Member'
  const visible = useMemo(() => bookings.filter(booking =>
    (statusFilter === 'All statuses' || booking.status === statusFilter) &&
    `${booking.member_name} ${booking.session_name}`.toLowerCase().includes(search.toLowerCase()),
  ), [bookings, statusFilter, search])

  const cancel = async booking => {
    if (!window.confirm(`Cancel ${booking.session_name || 'this booking'}?`)) return
    setCancelling(booking.id)
    try {
      const saved = await cancelBooking(booking.id)
      setData(current => ({ ...current, bookings: current.bookings.map(item => item.id === saved.id ? saved : item) }))
      const nextSchedules = await getSchedules({ includeBookingCounts: user?.role === 'Admin' })
      setData(current => ({ ...current, schedules: nextSchedules }))
      notify('Booking cancelled.')
    } catch (cancelError) { notify(cancelError.message, 'error') }
    finally { setCancelling(null) }
  }

  const book = async session => {
    if (bookingId) return
    setBookingId(session.id)
    try {
      await bookSession(session.id)
      notify('Session booked successfully.')
      try {
        const [nextBookings, nextSchedules] = await Promise.all([
          getBookings(),
          getSchedules({ includeBookingCounts: user?.role === 'Admin' }),
        ])
        setData({ bookings: nextBookings, schedules: nextSchedules })
      } catch (refreshError) {
        notify(`The booking succeeded, but the latest booking and schedule information could not be refreshed: ${refreshError.message}`, 'error')
      }
    } catch (bookingError) {
      notify(bookingError.message, 'error')
    } finally {
      setBookingId(null)
    }
  }

  const columns = [
    { key: 'member_name', label: 'Member', render: row => <div className="table-person"><div className="avatar avatar-small">{(row.member_name || '?').split(' ').map(part => part[0]).join('')}</div><div><strong>{row.member_name || 'Profile restricted'}</strong><span>Booked {row.booking_date ? new Date(row.booking_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—'}</span></div></div> },
    { key: 'session_name', label: 'Session', render: row => <div className="cell-stack"><strong>{row.session_name || 'Session unavailable'}</strong><span>{row.session_date ? new Date(`${row.session_date}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'} · {row.start_time || ''}</span></div> },
    { key: 'trainer_name', label: 'Trainer', render: row => row.trainer_name || 'Profile restricted' },
    { key: 'status', label: 'Status', render: row => <StatusBadge status={row.status} /> },
    { key: 'actions', label: '', render: row => row.status !== 'Cancelled' ? <button className="button danger compact" disabled={cancelling === row.id} onClick={() => cancel(row)}><X size={14} />{cancelling === row.id ? 'Cancelling…' : 'Cancel'}</button> : <span className="muted">—</span> },
  ]
  const available = schedules.filter(session => !['Cancelled', 'Completed', 'Full'].includes(session.status) && (session.available_slots === null || session.available_slots > 0))

  if (loading || error) return <div className="page-content"><DataState loading={loading} error={error} onRetry={() => reload(true)} /></div>
  return <div className="page-content">
    <div className="page-title-row"><div><p>{memberMode ? 'Find a session that fits your goals and schedule.' : 'Stay on top of member reservations and attendance.'}</p><span className="subtle-count">{memberMode ? `${visible.filter(booking => booking.status === 'Confirmed').length} upcoming bookings` : `${visible.length} bookings total`}</span></div></div>
    {memberMode && <>
      <div className="section-title"><div><h2>Find a session</h2><p>Choose from classes with open spots</p></div></div>
      <div className="booking-notice" role="status"><CalendarDays size={17} /><span>Bookings are confirmed by the server, which checks for duplicate reservations and session capacity.</span></div>
      <div className="session-grid booking-session-grid">{available.map(session => <SessionCard key={session.id} session={session} trainerName={session.trainer_name} onBook={() => book(session)} isBooking={bookingId === session.id} bookingDisabled={Boolean(bookingId)} />)}</div>
      {!available.length && <div className="panel empty-state"><CalendarDays size={20} /><h3>No sessions available</h3><p>Check back soon for new classes.</p></div>}
    </>}
    <div className={`section-title ${memberMode ? 'bookings-history-title' : ''}`}><div><h2>{memberMode ? 'Your bookings' : 'All bookings'}</h2><p>{memberMode ? 'Your reservation history' : 'Member reservations and session details'}</p></div></div>
    <section className="panel data-panel"><div className="table-toolbar"><SearchBar value={search} onChange={setSearch} placeholder="Search bookings..." /><select className="filter-select" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option>All statuses</option><option>Confirmed</option><option>Cancelled</option></select></div><DataTable columns={columns} rows={visible} emptyMessage={memberMode ? 'Your reservations will appear here.' : 'No bookings match your filters.'} /></section>
  </div>
}
