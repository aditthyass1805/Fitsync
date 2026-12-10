import { useCallback, useMemo, useState } from 'react'
import { Plus, Search, Trash2 } from 'lucide-react'
import Modal from '../components/Modal'
import ConfirmDialog from '../components/ConfirmDialog'
import SearchBar from '../components/SearchBar'
import WorkoutCard from '../components/WorkoutCard'
import { FormInput } from '../components/FormInput'
import { useToast } from '../components/Toast'
import DataState from '../components/DataState'
import { useRemoteData } from '../hooks/useRemoteData'
import { useAuth } from '../context/AuthContext'
import { getMembers } from '../services/memberService'
import { getTrainers } from '../services/trainerService'
import { deleteWorkout, getWorkouts, saveWorkout } from '../services/workoutService'

const blank = { title: '', member_id: '', trainer_id: '', category: 'Strength', difficulty: 'Beginner', duration: '45 min', description: '', exercises: [{ name: '', sets: 3, reps: '10', rest: '60 sec' }] }
const emptyData = { workouts: [], members: [], trainers: [] }
export default function Workouts() {
  const { user } = useAuth()
  const loadData = useCallback(async () => {
    const [workouts, members, trainers] = await Promise.all([getWorkouts(), getMembers(), getTrainers()])
    return { workouts, members, trainers }
  }, [])
  const { data, setData, loading, error, reload } = useRemoteData(loadData, emptyData)
  const { workouts, members, trainers } = data
  const [search, setSearch] = useState('')
  const [form, setForm] = useState(blank)
  const [open, setOpen] = useState(false)
  const [detail, setDetail] = useState(null)
  const [remove, setRemove] = useState(null)
  const [saving, setSaving] = useState(false)
  const notify = useToast()
  const filtered = useMemo(() => workouts.filter(w => {
    const memberRecord = members.find(m => m.id === w.member_id)
    const currentMember = members.find(item => item.profile_id === user?.id)
    const trainer = trainers.find(item => item.profile_id === user?.id)
    const access = user?.role === 'Member' ? w.member_id === currentMember?.id : user?.role === 'Trainer' ? w.trainer_id === trainer?.id : true
    return access && `${w.title} ${w.category} ${memberRecord?.full_name || ''}`.toLowerCase().includes(search.toLowerCase())
  }), [workouts, members, trainers, search, user])
  const showForm = workout => { setForm(workout ? { ...workout, exercises: workout.exercises.map(item => ({ ...item })) } : { ...blank, exercises: [{ ...blank.exercises[0] }] }); setOpen(true) }
  const changeExercise = (index, key, value) => setForm(current => ({ ...current, exercises: current.exercises.map((exercise, i) => i === index ? { ...exercise, [key]: value } : exercise) }))
  const submit = async event => {
    event.preventDefault()
    if (!form.exercises.length || form.exercises.some(exercise => !exercise.name.trim())) { notify('Add a name for every exercise.', 'error'); return }
    setSaving(true)
    try {
      const saved = await saveWorkout(form)
      setData(current => ({ ...current, workouts: form.id ? current.workouts.map(item => item.id === saved.id ? saved : item) : [saved, ...current.workouts] }))
      setOpen(false)
      notify(form.id ? 'Workout plan updated.' : 'Workout plan created.')
    } catch (error) { notify(error.message, 'error') }
    finally { setSaving(false) }
  }
  const confirmDelete = async () => {
    try {
      await deleteWorkout(remove.id)
      setData(current => ({ ...current, workouts: current.workouts.filter(item => item.id !== remove.id) }))
      setRemove(null)
      notify('Workout plan deleted.')
    } catch (error) { notify(error.message, 'error') }
  }
  if (loading || error) return <div className="page-content"><DataState loading={loading} error={error} onRetry={() => reload(true)} /></div>
  return <div className="page-content">
    <div className="page-title-row"><div><p>Personalized training plans to keep every member moving forward.</p><span className="subtle-count">{filtered.length} plans {user?.role === 'Member' ? 'assigned to you' : 'in your library'}</span></div>{user?.role !== 'Member' && <button className="button primary" onClick={() => showForm()}><Plus size={17} /> Create workout</button>}</div>
    <div className="table-toolbar trainer-toolbar"><SearchBar value={search} onChange={setSearch} placeholder="Search workout plans..." /></div>
    <div className="workout-grid">{filtered.map(workout => <WorkoutCard key={workout.id} workout={workout} memberName={members.find(m => m.id === workout.member_id)?.full_name} trainerName={trainers.find(t => t.id === workout.trainer_id)?.full_name} onEdit={() => showForm(workout)} onDelete={() => setRemove(workout)} onView={() => setDetail(workout)} canManage={user?.role !== 'Member'} />)}</div>
    {!filtered.length && <div className="panel empty-state"><Search size={20} /><h3>No workout plans found</h3><p>Try a different search or create a new workout plan.</p></div>}
    <Modal open={open} title={form.id ? 'Edit workout plan' : 'Create workout plan'} onClose={() => setOpen(false)} size="large">
      <form className="form-grid" onSubmit={submit}>
        <FormInput id="workout-title" label="Plan title" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required placeholder="e.g. Full body strength" />
        <FormInput id="workout-description" label="Description" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Optional notes for this plan" />
        <FormInput id="workout-category" label="Category" value={form.category} options={['Strength', 'Cardio', 'Mobility', 'Yoga', 'HIIT']} onChange={e => setForm({ ...form, category: e.target.value })} />
        <FormInput id="workout-member" label="Assigned member" value={form.member_id} options={[{ value: '', label: 'Select a member' }, ...members.map(m => ({ value: m.id, label: m.full_name }))]} onChange={e => setForm({ ...form, member_id: e.target.value })} required />
        <FormInput id="workout-trainer" label="Assigned trainer" value={form.trainer_id} options={[{ value: '', label: 'Select a trainer' }, ...trainers.map(t => ({ value: t.id, label: t.full_name }))]} onChange={e => setForm({ ...form, trainer_id: e.target.value })} required />
        <FormInput id="workout-difficulty" label="Difficulty" value={form.difficulty} options={['Beginner', 'Intermediate', 'Advanced']} onChange={e => setForm({ ...form, difficulty: e.target.value })} />
        <FormInput id="workout-duration" label="Duration" value={form.duration} onChange={e => setForm({ ...form, duration: e.target.value })} required placeholder="e.g. 45 min" />
        <div className="exercise-section"><div className="exercise-heading"><div><strong>Exercises</strong><span>Build your workout, one move at a time</span></div><button type="button" className="button secondary compact" onClick={() => setForm({ ...form, exercises: [...form.exercises, { name: '', sets: 3, reps: '10', rest: '60 sec' }] })}><Plus size={15} /> Add exercise</button></div>
          {form.exercises.map((exercise, index) => <div className="exercise-row" key={index}><FormInput id={`exercise-${index}`} label={`Exercise ${index + 1}`} value={exercise.name} onChange={e => changeExercise(index, 'name', e.target.value)} required placeholder="e.g. Barbell squat" /><FormInput id={`sets-${index}`} label="Sets" type="number" min="1" value={exercise.sets} onChange={e => changeExercise(index, 'sets', Number(e.target.value))} required /><FormInput id={`reps-${index}`} label="Reps" value={exercise.reps} onChange={e => changeExercise(index, 'reps', e.target.value)} required placeholder="10" /><FormInput id={`rest-${index}`} label="Rest" value={exercise.rest} onChange={e => changeExercise(index, 'rest', e.target.value)} required placeholder="60 sec" />{form.exercises.length > 1 && <button className="icon-btn exercise-remove" type="button" aria-label="Remove exercise" onClick={() => setForm({ ...form, exercises: form.exercises.filter((_, i) => i !== index) })}><Trash2 size={16} /></button>}</div>)}
        </div><div className="form-actions"><button type="button" className="button secondary" onClick={() => setOpen(false)}>Cancel</button><button className="button primary" disabled={saving}>{saving ? 'Saving…' : form.id ? 'Save changes' : 'Create plan'}</button></div>
      </form>
    </Modal>
    <Modal open={Boolean(detail)} title={detail?.title || 'Workout details'} onClose={() => setDetail(null)} size="small">{detail && <div className="workout-detail"><div className="workout-detail-tags"><span className="plan-tag">{detail.category}</span><span className="plan-tag">{detail.difficulty}</span><span className="plan-tag">{detail.duration}</span></div>{detail.description && <p>{detail.description}</p>}<p>Assigned to <strong>{members.find(m => m.id === detail.member_id)?.full_name || 'Unassigned'}</strong> with <strong>{trainers.find(t => t.id === detail.trainer_id)?.full_name || 'No trainer'}</strong></p><div className="detail-exercise-list">{detail.exercises.map((exercise, index) => <div key={index}><span className="exercise-number">{String(index + 1).padStart(2, '0')}</span><span><strong>{exercise.name}</strong><small>{exercise.sets} sets × {exercise.reps} reps · {exercise.rest} rest</small></span></div>)}</div></div>}</Modal>
    <ConfirmDialog open={Boolean(remove)} message={`Delete “${remove?.title}”?`} onCancel={() => setRemove(null)} onConfirm={confirmDelete} />
  </div>
}
