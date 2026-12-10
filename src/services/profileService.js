import { requireSupabase } from './supabase'
import { throwSupabaseError } from './supabaseError'

const PROFILE_FIELDS = 'id,full_name,email,role,phone,created_at'

export async function getProfileById(id) {
  const { data, error } = await requireSupabase().from('profiles').select(PROFILE_FIELDS).eq('id', id).single()
  if (error) throwSupabaseError(error, 'load your profile')
  return data
}

export async function findProfileByEmail(email) {
  const normalizedEmail = email.trim()
  if (!normalizedEmail) throw new Error('Enter the email address of an existing profile.')
  const pattern = normalizedEmail.replace(/[\\%_]/g, '\\$&')
  const { data, error } = await requireSupabase().from('profiles').select(PROFILE_FIELDS).ilike('email', pattern).limit(2)
  if (error) throwSupabaseError(error, 'look up a profile by email')
  if (data.length > 1) throw new Error('More than one profile matches this email. Resolve the duplicate profile records before adding a trainer.')
  return data[0] || null
}

export async function updateOwnProfile(id, updates) {
  const allowed = {}
  if (typeof updates.full_name === 'string') allowed.full_name = updates.full_name.trim()
  if (typeof updates.phone === 'string') allowed.phone = updates.phone.trim()
  const { data, error } = await requireSupabase().from('profiles').update(allowed).eq('id', id).select(PROFILE_FIELDS).single()
  if (error) throwSupabaseError(error, 'update your profile')
  return data
}
