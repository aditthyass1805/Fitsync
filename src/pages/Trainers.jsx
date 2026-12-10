import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Search, Pencil, Trash2 } from 'lucide-react'
import Modal from '../components/Modal'
import ConfirmDialog from '../components/ConfirmDialog'
import SearchBar from '../components/SearchBar'
import TrainerCard from '../components/TrainerCard'
import { FormInput } from '../components/FormInput'
import { useToast } from '../components/Toast'
import DataState from '../components/DataState'
import { useRemoteData } from '../hooks/useRemoteData'
import { getTrainers, saveTrainer, deleteTrainer } from '../services/trainerService'
import { getMembers } from '../services/memberService'
import { useAuth } from '../context/AuthContext'

const blank = { full_name: '', email: '', phone: '', specialization: 'Strength & conditioning', experience: '1 year', availability: 'Available', initials: '', color: 'lime' }
const emptyData = { trainers: [], members: [] }
export default function Trainers() {
  const [query] = useSearchParams()
  const { user } = useAuth()
  const loadData = useCallback(async () => {
    const [trainers, members] = await Promise.all([
      getTrainers(),
      user?.role === 'Admin' ? getMembers() : Promise.resolve(null),
    ])
    return { trainers, members }
  }, [user?.role])
  const { data, setData, loading, error, reload } = useRemoteData(loadData, emptyData)
  const { trainers, members } = data
  const [search, setSearch] = useState(() => query.get('q') || '')
  useEffect(() => setSearch(query.get('q') || ''), [query])
  const [specialty, setSpecialty] = useState('All specialties')
  const [form, setForm] = useState(blank)
  const [open, setOpen] = useState(false)
  const [detail, setDetail] = useState(null)
  const [remove, setRemove] = useState(null)
  const [saving, setSaving] = useState(false)
  const notify = useToast()
  const specializations = [...new Set(trainers.map(t => t.specialization))]
  const filtered = useMemo(() => trainers.filter(t => (specialty === 'All specialties' || t.specialization === specialty) && `${t.full_name} ${t.email} ${t.specialization}`.toLowerCase().includes(search.toLowerCase())), [trainers, specialty, search])
  const showForm = trainer => { setForm(trainer ? { ...trainer } : { ...blank }); setOpen(true) }
  const submit = async event => {
    event.preventDefault()
    setSaving(true)
    try {
      const saved = await saveTrainer(form)
      setData(current => ({ ...current, trainers: form.id ? current.trainers.map(item => item.id === saved.id ? saved : item) : [saved, ...current.trainers] }))
      setOpen(false)
      notify(form.id ? 'Trainer profile updated.' : 'Trainer added successfully.')
    } catch (error) { notify(error.message, 'error') }
    finally { setSaving(false) }
  }
  const confirmDelete = async () => {
    try {
      await deleteTrainer(remove.id)
      setData(current => ({ ...current, trainers: current.trainers.filter(trainer => trainer.id !== remove.id) }))
      setRemove(null)
      notify('Trainer removed.')
    } catch (error) { notify(error.message, 'error') }
  }
  if (loading || error) return <div className="page-content"><DataState loading={loading} error={error} onRetry={() => reload(true)} /></div>
  return <div className="page-content">
    <div className="page-title-row"><div><p>Meet the people helping your community get stronger.</p><span className="subtle-count">{trainers.length} trainers on your team</span></div>{user?.role === 'Admin' && <button className="button primary" onClick={() => showForm()}><Plus size={17} /> Add trainer</button>}</div>
    <div className="table-toolbar trainer-toolbar"><SearchBar value={search} onChange={setSearch} placeholder="Search trainers..." /><select className="filter-select" value={specialty} onChange={e => setSpecialty(e.target.value)}><option>All specialties</option>{specializations.map(value => <option key={value}>{value}</option>)}</select></div>
    <div className="trainer-grid">{filtered.map(trainer => <TrainerCard key={trainer.id} trainer={trainer} memberCount={members ? members.filter(m => m.trainer_id === trainer.id).length : null} onEdit={() => showForm(trainer)} onDelete={() => setRemove(trainer)} onView={() => setDetail(trainer)} canManage={user?.role === 'Admin'} />)}</div>
    {!filtered.length && <div className="panel empty-state"><Search size={20} /><h3>No trainers found</h3><p>Try a different search or specialization.</p></div>}
    <Modal open={open} title={form.id ? 'Edit trainer profile' : 'Add a trainer'} onClose={() => setOpen(false)}>
      <form className="form-grid" onSubmit={submit}>
        <FormInput id="trainer-name" label="Full name" value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} required placeholder="e.g. Jamie Rivera" readOnly={Boolean(form.id)} />
        <FormInput id="trainer-email" label="Email address" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required placeholder="jamie@fitsync.com" readOnly={Boolean(form.id)} />
        <FormInput id="trainer-phone" label="Phone number" type="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} required placeholder="+1 (555) 000-0000" readOnly={Boolean(form.id)} />
        {!form.id && <p className="profile-lookup-note">The email must match an existing Trainer profile visible under your RLS policy.</p>}
        <FormInput id="trainer-specialization" label="Specialization" value={form.specialization} options={['Strength & conditioning', 'Yoga & mobility', 'HIIT & cardio', 'Personal training', 'Pilates']} onChange={e => setForm({ ...form, specialization: e.target.value })} />
        <FormInput id="trainer-exp" label="Experience" value={form.experience} onChange={e => setForm({ ...form, experience: e.target.value })} required placeholder="e.g. 5 years" />
        <FormInput id="trainer-availability" label="Availability" value={form.availability} options={['Available', 'In session', 'Away']} onChange={e => setForm({ ...form, availability: e.target.value })} />
        <div className="form-actions"><button type="button" className="button secondary" onClick={() => setOpen(false)}>Cancel</button><button className="button primary" disabled={saving}>{saving ? 'Saving…' : form.id ? 'Save changes' : 'Add trainer'}</button></div>
      </form>
    </Modal>
    <Modal open={Boolean(detail)} title="Trainer profile" onClose={() => setDetail(null)} size="small">{detail && <div className="trainer-detail"><div className={`trainer-avatar ${detail.color}`}>{detail.initials}</div><h3>{detail.full_name}</h3><p>{detail.specialization}</p><div className="detail-list"><span>Experience<strong>{detail.experience}</strong></span><span>Assigned members<strong>{members ? members.filter(m => m.trainer_id === detail.id).length : 'Restricted by role'}</strong></span><span>Availability<strong>{detail.availability}</strong></span><span>Email<strong>{detail.email}</strong></span><span>Phone<strong>{detail.phone}</strong></span></div>{user?.role === 'Admin' && <button className="button primary full-button" onClick={() => { setDetail(null); showForm(detail) }}><Pencil size={15} /> Edit profile</button>}</div>}</Modal>
    <ConfirmDialog open={Boolean(remove)} message={`Remove ${remove?.full_name} from your trainer team?`} onCancel={() => setRemove(null)} onConfirm={confirmDelete} />
  </div>
}
