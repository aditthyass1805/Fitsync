import { requireSupabase } from './supabase'
import { throwSupabaseError } from './supabaseError'

const META_PREFIX = '[FitSync metadata] '
const WORKOUT_SELECT = 'id,member_id,trainer_id,title,description,exercises,created_at,member:members(id,profile:profiles(full_name)),trainer:trainers(id,profile:profiles(full_name))'

function encodeDescription(workout) {
  const metadata = { category: workout.category, difficulty: workout.difficulty, duration: workout.duration, summary: workout.description || '' }
  return `${META_PREFIX}${JSON.stringify(metadata)}`
}

function normalizeWorkout(row) {
  let metadata = {}
  let description = row.description || ''
  if (description.startsWith(META_PREFIX)) {
    const end = description.indexOf('\n')
    const serialized = end < 0 ? description.slice(META_PREFIX.length) : description.slice(META_PREFIX.length, end)
    try { metadata = JSON.parse(serialized) } catch { metadata = {} }
    description = end < 0 ? '' : description.slice(end + 1)
  }
  return {
    ...row,
    category: metadata.category || 'General',
    difficulty: metadata.difficulty || 'Beginner',
    duration: metadata.duration || '—',
    description: metadata.summary || description,
    exercises: Array.isArray(row.exercises) ? row.exercises : [],
  }
}

export async function getWorkouts() {
  const { data, error } = await requireSupabase().from('workout_plans').select(WORKOUT_SELECT).order('created_at', { ascending: false })
  if (error) throwSupabaseError(error, 'load workout plans')
  return (data || []).map(normalizeWorkout)
}

export async function saveWorkout(workout) {
  const client = requireSupabase()
  const values = {
    member_id: workout.member_id,
    trainer_id: workout.trainer_id,
    title: workout.title.trim(),
    description: encodeDescription(workout),
    exercises: workout.exercises,
  }
  const request = workout.id
    ? client.from('workout_plans').update(values).eq('id', workout.id).select(WORKOUT_SELECT).single()
    : client.from('workout_plans').insert(values).select(WORKOUT_SELECT).single()
  const { data, error } = await request
  if (error) throwSupabaseError(error, workout.id ? 'update a workout plan' : 'create a workout plan')
  return normalizeWorkout(data)
}

export async function deleteWorkout(id) {
  const { data, error } = await requireSupabase().from('workout_plans').delete().eq('id', id).select('id').maybeSingle()
  if (error) throwSupabaseError(error, 'delete a workout plan')
  if (!data) throw new Error('No workout plan was deleted. It may not exist or the current role may not have an RLS DELETE policy.')
}
