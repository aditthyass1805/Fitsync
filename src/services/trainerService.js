import { findProfileByEmail } from './profileService'
import { requireSupabase } from './supabase'
import { throwSupabaseError } from './supabaseError'

const TRAINER_SELECT = 'id,profile_id,specialization,experience_years,availability,profile:profiles(id,full_name,email,phone)'
const titleCase = value => String(value || '').replace(/_/g, ' ').replace(/\b\w/g, char => char.toUpperCase())

function normalizeTrainer(row) {
  const fullName = row.profile?.full_name || ''
  return {
    ...row,
    full_name: fullName,
    email: row.profile?.email || '',
    phone: row.profile?.phone || '',
    experience: `${row.experience_years} years`,
    availability: titleCase(row.availability),
    initials: fullName.split(/\s+/).filter(Boolean).map(part => part[0]).slice(0, 2).join('').toUpperCase(),
    color: ['lime', 'violet', 'orange'][Array.from(String(row.id)).reduce((sum, char) => sum + char.charCodeAt(0), 0) % 3],
  }
}

function yearsValue(experience) {
  const years = Number.parseInt(String(experience).match(/\d+/)?.[0] || '', 10)
  if (!Number.isInteger(years) || years < 0) throw new Error('Enter experience as a non-negative number of years, such as “5 years”.')
  return years
}

export async function getTrainers() {
  const { data, error } = await requireSupabase().from('trainers').select(TRAINER_SELECT)
  if (error) throwSupabaseError(error, 'load trainers')
  return (data || []).map(normalizeTrainer)
}

export async function getTrainerForProfile(profileId) {
  if (!profileId) throw new Error('Your signed-in profile ID is unavailable; cannot load the trainer profile.')
  const { data, error } = await requireSupabase()
    .from('trainers')
    .select(TRAINER_SELECT)
    .eq('profile_id', profileId)
    .limit(2)
  if (error) throwSupabaseError(error, 'load your trainer profile')
  if (data.length > 1) throw new Error('More than one trainer record is linked to your profile. Ask an administrator to resolve the duplicate records.')
  return data[0] ? normalizeTrainer(data[0]) : null
}

export async function saveTrainer(trainer) {
  const client = requireSupabase()
  let profileId = trainer.profile_id
  if (!trainer.id) {
    const profile = await findProfileByEmail(trainer.email)
    if (!profile) throw new Error('No visible Trainer profile matched this email. Verify an existing profiles row uses this email and Trainer role. If it exists, the Admin SELECT policy may be filtering it; RLS-hidden and missing rows look the same to the client.')
    if (String(profile.role).toLowerCase() !== 'trainer') throw new Error('The selected profile is not a Trainer. Choose an existing profile with the Trainer role.')
    profileId = profile.id
  }
  if (!profileId) throw new Error('The trainer record is missing its profile_id. Reload the record and check profile visibility.')

  if (!trainer.id) {
    const { data: existing, error: lookupError } = await client.from('trainers').select('id').eq('profile_id', profileId).maybeSingle()
    if (lookupError) throwSupabaseError(lookupError, 'check for an existing trainer record')
    if (existing) throw new Error('This profile already has a trainer record.')
  }

  const values = {
    profile_id: profileId,
    specialization: trainer.specialization,
    experience_years: yearsValue(trainer.experience),
    availability: String(trainer.availability || 'Available').toLowerCase().replace(/\s+/g, '_'),
  }
  const request = trainer.id
    ? client.from('trainers').update(values).eq('id', trainer.id).select(TRAINER_SELECT).single()
    : client.from('trainers').insert(values).select(TRAINER_SELECT).single()
  const { data, error } = await request
  if (error) throwSupabaseError(error, trainer.id ? 'update a trainer' : 'create a trainer')
  return normalizeTrainer(data)
}

export async function deleteTrainer(id) {
  const { data, error } = await requireSupabase().from('trainers').delete().eq('id', id).select('id').maybeSingle()
  if (error) throwSupabaseError(error, 'delete a trainer')
  if (!data) throw new Error('No trainer was deleted. It may not exist or the current role may not have an RLS DELETE policy.')
}
