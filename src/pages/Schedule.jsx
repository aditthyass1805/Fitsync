import { useCallback, useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import Modal from '../components/Modal'
import ConfirmDialog from '../components/ConfirmDialog'
import SearchBar from '../components/SearchBar'
import SessionCard from '../components/SessionCard'
import StatusBadge from '../components/StatusBadge'
import { FormInput } from '../components/FormInput'
import { useToast } from '../components/Toast'
import DataState from '../components/DataState'
import { useRemoteData } from '../hooks/useRemoteData'
import { useAuth } from '../context/AuthContext'
import { deleteSchedule, getSchedules, saveSchedule } from '../services/scheduleService'
import { getTrainers } from '../services/trainerService'

const dateKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const blank = { name: '', trainer_id: '', date: dateKey(new Date()), start_time: '09:00', end_time: '10:00', available_slots: 10, capacity: 10, booked_count: 0, status: 'Scheduled' }
const emptyData = { sessions: [], trainers: [] }
export default function Schedule() {
  const { user } = useAuth()
  const loadData = useCallback(async () => {
    const [sessions, trainers] = await Promise.all([
      getSchedules({ includeBookingCounts: user?.role === 'Admin' }),
      getTrainers(),
    ])
    return { sessions, trainers }
  }, [user?.role])
  const { data, setData, loading, error, reload } = useRemoteData(loadData, emptyData)
  const { sessions, trainers } = data
  const [search, setSearch] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const [form, setForm] = useState(blank)
  const [open, setOpen] = useState(false)
  const [remove, setRemove] = useState(null)
  const [saving, setSaving] = useState(false)
  const notify = useToast()
  const currentTrainer = trainers.find(trainer => trainer.profile_id === user?.id)
  const filtered = useMemo(() => sessions.filter(session => (!dateFilter || session.date === dateFilter) && `${session.name} ${trainers.find(t => t.id === session.trainer_id)?.full_name || ''}`.toLowerCase().includes(search.toLowerCase()) && (user?.role !== 'Trainer' || session.trainer_id === currentTrainer?.id)), [sessions, trainers, search, dateFilter, user, currentTrainer?.id])
  const showForm = session => { setForm(session ? { ...session } : { ...blank, date: dateKey(new Date()) }); setOpen(true) }
  const submit = async event => {
    event.preventDefault()
    if (form.end_time <= form.start_time) { notify('End time must be after start time.', 'error'); return }
    if (Number(form.capacity) < 1) { notify('Capacity must be at least one.', 'error'); return }
    if (form.booked_count !== null && Number(form.capacity) < Number(form.booked_count)) { notify(`Capacity cannot be lower than the ${form.booked_count} active booking(s) for this session.`, 'error'); return }
    setSaving(true)
    try {
      await saveSchedule(form)
      const next = await getSchedules({ includeBookingCounts: user?.role === 'Admin' })
      setData(current => ({ ...current, sessions: next }))
      setOpen(false)
      notify(form.id ? 'Session updated.' : 'Session scheduled.')
    } catch (error) { notify(error.message, 'error') }
    finally { setSaving(false) }
  }
  const confirmDelete = async () => {
    try {
      await deleteSchedule(remove.id)
      setData(current => ({ ...current, sessions: current.sessions.filter(session => session.id !== remove.id) }))
      setRemove(null)
      notify('Session deleted.')
    } catch (error) { notify(error.message, 'error') }
  }
  if (loading || error) return <div className="page-content"><DataState loading={loading} error={error} onRetry={() => reload(true)} /></div>
  return <div className="page-content">
    <div className="page-title-row"><div><p>Plan your week and make every training session count.</p><span className="subtle-count">{filtered.length} sessions scheduled</span></div>{user?.role === 'Admin' && <button className="button primary" onClick={() => showForm()}><Plus size={17} /> Create session</button>}</div>
    <div className="table-toolbar trainer-toolbar"><SearchBar value={search} onChange={setSearch} placeholder="Search sessions..." /><label className="date-filter"><span>Filter date</span><input type="date" value={dateFilter} onChange={e => setDateFilter(e.target.value)} /></label>{dateFilter && <button className="text-button" onClick={() => setDateFilter('')}>Clear</button>}</div>
    {user?.role === 'Member' ? <div className="session-grid">{filtered.map(session => <SessionCard key={session.id} session={session} trainerName={trainers.find(t => t.id === session.trainer_id)?.full_name} />)}</div> : <section className="panel schedule-panel"><div className="schedule-heading"><div><h2>Session calendar</h2><p>Upcoming classes and training sessions</p></div><span className="calendar-month">{new Date(`${(filtered[0]?.date || dateKey(new Date()))}T12:00:00`).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }).toUpperCase()}</span></div><div className="schedule-list">{filtered.map(session => <article className="schedule-row" key={session.id}><div className="schedule-date"><strong>{new Date(`${session.date}T12:00:00`).getDate()}</strong><span>{new Date(`${session.date}T12:00:00`).toLocaleDateString('en-US', { month: 'short' })}</span></div><div className="schedule-time"><strong>{session.start_time}</strong><span>{session.end_time}</span></div><div className="schedule-info"><strong>{session.name}</strong><span>{trainers.find(t => t.id === session.trainer_id)?.full_name || 'Trainer unassigned'}</span></div><div className="schedule-capacity"><span>{session.available_slots === null ? 'Availability' : 'Available spots'}</span><strong>{session.available_slots === null ? 'Managed by bookings' : <>{session.available_slots}<small> / {session.capacity}</small></>}</strong></div><StatusBadge status={session.status} />{user?.role === 'Admin' && <div className="row-actions"><button title="Edit session" onClick={() => showForm(session)}>Edit</button><button title="Delete session" className="danger-text" onClick={() => setRemove(session)}>Delete</button></div>}</article>)}
      {!filtered.length && <div className="empty-state"><Search size={20} /><h3>No sessions found</h3><p>Try another search or schedule a new session.</p></div>}</div></section>}
    <Modal open={open} title={form.id ? 'Edit session' : 'Schedule a session'} onClose={() => setOpen(false)}>
      <form className="form-grid" onSubmit={submit}>
        <FormInput id="session-name" label="Session name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required placeholder="e.g. Strength foundations" />
        <FormInput id="session-trainer" label="Trainer" value={form.trainer_id} options={[{ value: '', label: 'Select a trainer' }, ...trainers.map(t => ({ value: t.id, label: t.full_name }))]} onChange={e => setForm({ ...form, trainer_id: e.target.value })} required />
        <FormInput id="session-date" label="Date" type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} required />
        <FormInput id="session-status" label="Status" value={form.status} options={['Scheduled', 'In progress', 'Completed', 'Cancelled', 'Full']} onChange={e => setForm({ ...form, status: e.target.value })} />
        <FormInput id="session-start" label="Start time" type="time" value={form.start_time} onChange={e => setForm({ ...form, start_time: e.target.value })} required />
        <FormInput id="session-end" label="End time" type="time" value={form.end_time} onChange={e => setForm({ ...form, end_time: e.target.value })} required />
        <FormInput id="session-capacity" label="Maximum capacity" type="number" min="1" value={form.capacity} onChange={e => setForm({ ...form, capacity: e.target.value })} required />
        <FormInput id="session-slots" label="Available slots" type={form.available_slots === null ? 'text' : 'number'} value={form.available_slots ?? 'Managed by booking data'} readOnly />
        <div className="form-actions"><button type="button" className="button secondary" onClick={() => setOpen(false)}>Cancel</button><button className="button primary" disabled={saving}>{saving ? 'Saving…' : form.id ? 'Save changes' : 'Create session'}</button></div>
      </form>
    </Modal>
    <ConfirmDialog open={Boolean(remove)} message={`Delete “${remove?.name}” from the schedule?`} onCancel={() => setRemove(null)} onConfirm={confirmDelete} />
  </div>
}
