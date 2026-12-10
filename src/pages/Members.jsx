import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import DataTable from '../components/DataTable'
import SearchBar from '../components/SearchBar'
import Modal from '../components/Modal'
import ConfirmDialog from '../components/ConfirmDialog'
import StatusBadge from '../components/StatusBadge'
import { FormInput } from '../components/FormInput'
import { useToast } from '../components/Toast'
import DataState from '../components/DataState'
import { useRemoteData } from '../hooks/useRemoteData'
import { useAuth } from '../context/AuthContext'
import { deleteMember, getMembers, getMembersForTrainer, saveMember } from '../services/memberService'
import { getTrainerForProfile, getTrainers } from '../services/trainerService'

const dateKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const blank = { full_name: '', email: '', phone: '', membership_type: 'Standard', status: 'Active', trainer_id: '', joined_at: dateKey(new Date()) }
export default function Members() {
  const [query] = useSearchParams()
  const { user } = useAuth()
  const loadMemberData = useCallback(async () => {
    if (user?.role === 'Trainer') {
      const trainer = await getTrainerForProfile(user.id)
      if (!trainer) throw new Error('No trainer record is visible for your signed-in profile. Verify trainers.profile_id matches your profile ID and that RLS allows you to read your own trainer record.')
      const members = await getMembersForTrainer(trainer.id)
      return { members, trainers: [trainer] }
    }
    const [members, trainers] = await Promise.all([getMembers(), getTrainers()])
    return { members, trainers }
  }, [user?.id, user?.role])
  const { data, setData, loading, error, reload } = useRemoteData(loadMemberData, { members: [], trainers: [] })
  const { members, trainers } = data
  const [search, setSearch] = useState(() => query.get('q') || '')
  useEffect(() => setSearch(query.get('q') || ''), [query])
  const [filter, setFilter] = useState('All statuses')
  const [form, setForm] = useState(blank)
  const [open, setOpen] = useState(false)
  const [remove, setRemove] = useState(null)
  const [saving, setSaving] = useState(false)
  const notify = useToast()
  const filtered = useMemo(() => members.filter(member => (filter === 'All statuses' || member.status === filter) && `${member.full_name} ${member.email} ${member.phone}`.toLowerCase().includes(search.toLowerCase())), [members, filter, search])
  const showForm = member => { setForm(member ? { ...member } : { ...blank, joined_at: dateKey(new Date()) }); setOpen(true) }
  const submit = async event => {
    event.preventDefault()
    setSaving(true)
    try {
      const saved = await saveMember(form)
      setData(current => ({ ...current, members: form.id ? current.members.map(item => item.id === saved.id ? saved : item) : [saved, ...current.members] }))
      setOpen(false)
      notify(form.id ? 'Member details updated.' : 'Member added successfully.')
    }
    catch (error) { notify(error.message, 'error') }
    finally { setSaving(false) }
  }
  const confirmDelete = async () => {
    try {
      await deleteMember(remove.id)
      setData(current => ({ ...current, members: current.members.filter(member => member.id !== remove.id) }))
      setRemove(null)
      notify('Member removed.')
    } catch (error) { notify(error.message, 'error') }
  }
  const columns = [
    { key: 'full_name', label: 'Member', render: row => <div className="table-person"><div className="avatar avatar-small">{row.full_name.split(' ').map(part => part[0]).join('')}</div><div><strong>{row.full_name}</strong><span>{row.email}</span></div></div> },
    { key: 'phone', label: 'Phone' }, { key: 'membership_type', label: 'Plan', render: row => <span className="plan-tag">{row.membership_type}</span> },
    { key: 'status', label: 'Status', render: row => <StatusBadge status={row.status} /> },
    { key: 'trainer_id', label: 'Trainer', render: row => row.trainer_name || 'Unassigned' },
    { key: 'joined_at', label: 'Joined', render: row => new Date(`${row.joined_at}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) },
    ...(user?.role === 'Admin' ? [{ key: 'actions', label: '', render: row => <div className="row-actions"><button title="Edit member" onClick={() => showForm(row)}><Pencil size={15} /></button><button title="Delete member" className="danger-text" onClick={() => setRemove(row)}><Trash2 size={15} /></button></div> }] : []),
  ]
  if (loading || error) return <div className="page-content"><DataState loading={loading} error={error} onRetry={() => reload(true)} /></div>
  return <div className="page-content">
    <div className="page-title-row"><div><p>Keep track of your community and their memberships.</p><span className="subtle-count">{members.length} members total</span></div>{user?.role === 'Admin' && <button className="button primary" onClick={() => showForm()}><Plus size={17} /> Add member</button>}</div>
    <section className="panel data-panel">    <div className="table-toolbar"><SearchBar value={search} onChange={setSearch} placeholder="Search members..." /><select className="filter-select" value={filter} onChange={event => setFilter(event.target.value)}><option>All statuses</option><option>Active</option><option>Pending</option><option>Expired</option></select><button className="icon-btn filter-more" aria-label="Reset filters" title="Reset filters" onClick={() => { setSearch(''); setFilter('All statuses') }}><MoreHorizontal size={19} /></button></div>
      <DataTable columns={columns} rows={filtered} emptyMessage={user?.role === 'Trainer' ? 'No assigned members are visible. If you expect members, verify their trainer assignment and your RLS policies.' : 'Try changing your search or add your first member.'} />
      <div className="table-footer">Showing <strong>{filtered.length}</strong> of <strong>{members.length}</strong> members<span>Live Supabase data · access follows your role</span></div>
    </section>
    <Modal open={open} title={form.id ? 'Edit member' : 'Add a member'} onClose={() => setOpen(false)}>
      <form className="form-grid" onSubmit={submit}>
        <FormInput id="member-name" label="Full name" value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} required placeholder="e.g. Jamie Rivera" readOnly={Boolean(form.id)} />
        <FormInput id="member-email" label="Email address" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required placeholder="jamie@email.com" readOnly={Boolean(form.id)} />
        <FormInput id="member-phone" label="Phone number" type="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} required placeholder="+1 (555) 000-0000" readOnly={Boolean(form.id)} />
        {!form.id && <p className="profile-lookup-note">The email must match an existing Member profile visible under your RLS policy.</p>}
        <FormInput id="member-plan" label="Membership plan" value={form.membership_type} options={['Basic', 'Standard', 'Premium']} onChange={e => setForm({ ...form, membership_type: e.target.value })} />
        <FormInput id="member-status" label="Status" value={form.status} options={['Active', 'Pending', 'Expired']} onChange={e => setForm({ ...form, status: e.target.value })} />
        <FormInput id="member-trainer" label="Assigned trainer" value={form.trainer_id} options={[{ value: '', label: 'Unassigned' }, ...trainers.map(t => ({ value: t.id, label: t.full_name }))]} onChange={e => setForm({ ...form, trainer_id: e.target.value })} />
        <FormInput id="member-joined" label="Join date" type="date" value={form.joined_at} onChange={e => setForm({ ...form, joined_at: e.target.value })} required />
        <div className="form-actions"><button type="button" className="button secondary" onClick={() => setOpen(false)}>Cancel</button><button className="button primary" disabled={saving}>{saving ? 'Saving…' : form.id ? 'Save changes' : 'Add member'}</button></div>
      </form>
    </Modal>
    <ConfirmDialog open={Boolean(remove)} message={`Remove ${remove?.full_name} from your members?`} onCancel={() => setRemove(null)} onConfirm={confirmDelete} />
  </div>
}
