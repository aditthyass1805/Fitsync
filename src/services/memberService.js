import { findProfileByEmail } from './profileService'
import { requireSupabase } from './supabase'
import { throwSupabaseError } from './supabaseError'

const MEMBER_SELECT = 'id,profile_id,trainer_id,membership_type,membership_status,start_date,end_date,profile:profiles(id,full_name,email,phone),trainer:trainers(id,profile:profiles(full_name))'
const MEMBER_DASHBOARD_SELECT = 'id,profile_id,trainer_id,membership_type,membership_status,start_date,end_date,profile:profiles(id,full_name,email,phone),trainer:trainers(id,specialization,experience_years,profile:profiles(full_name,email))'

const titleCase = value => String(value || '').replace(/_/g, ' ').replace(/\b\w/g, char => char.toUpperCase())
const normalizeMember = row => {
  const trainer = row.trainer ? {
    ...row.trainer,
    full_name: row.trainer.profile?.full_name || '',
    email: row.trainer.profile?.email || '',
    experience: row.trainer.experience_years == null ? '' : `${row.trainer.experience_years} years`,
    availability: titleCase(row.trainer.availability),
  } : null
  return {
    ...row,
    full_name: row.profile?.full_name || '',
    email: row.profile?.email || '',
    phone: row.profile?.phone || '',
    status: titleCase(row.membership_status),
    joined_at: row.start_date,
    trainer,
    trainer_name: trainer?.full_name || '',
  }
}

export async function getMembers() {
  const { data, error } = await requireSupabase().from('members').select(MEMBER_SELECT).order('start_date', { ascending: false })
  if (error) throwSupabaseError(error, 'load members')
  return (data || []).map(normalizeMember)
}

export async function getMemberForProfile(profileId) {
  if (!profileId) throw new Error('Your signed-in profile ID is unavailable; cannot load its membership.')
  const { data, error } = await requireSupabase()
    .from('members')
    .select(MEMBER_DASHBOARD_SELECT)
    .eq('profile_id', profileId)
    .limit(2)
  if (error) throwSupabaseError(error, 'load your membership and assigned trainer')
  if (data.length > 1) throw new Error('More than one membership is linked to your profile. Ask an administrator to resolve the duplicate records.')
  return data[0] ? normalizeMember(data[0]) : null
}

export async function getMembersForTrainer(trainerId) {
  if (!trainerId) throw new Error('A trainer ID is required to load assigned members.')
  const { data, error } = await requireSupabase()
    .from('members')
    .select(MEMBER_SELECT)
    .eq('trainer_id', trainerId)
    .order('start_date', { ascending: false })
  if (error) throwSupabaseError(error, 'load members assigned to your trainer profile')
  return (data || []).map(normalizeMember)
}

export async function saveMember(member) {
  const client = requireSupabase()
  let profileId = member.profile_id
  if (!member.id) {
    const profile = await findProfileByEmail(member.email)
    if (!profile) throw new Error('No visible Member profile matched this email. Verify an existing profiles row uses this email and Member role. If it exists, the Admin SELECT policy may be filtering it; RLS-hidden and missing rows look the same to the client.')
    if (String(profile.role).toLowerCase() !== 'member') throw new Error('The selected profile is not a Member. Choose an existing profile with the Member role.')
    profileId = profile.id
  }
  if (!profileId) throw new Error('The membership is missing its profile_id. Reload the record and check profile visibility.')

  if (!member.id) {
    const { data: existing, error: lookupError } = await client.from('members').select('id').eq('profile_id', profileId).maybeSingle()
    if (lookupError) throwSupabaseError(lookupError, 'check for an existing membership')
    if (existing) throw new Error('This profile already has a membership.')
  }

  const values = {
    profile_id: profileId,
    trainer_id: member.trainer_id || null,
    membership_type: member.membership_type,
    membership_status: String(member.status || 'Active').toLowerCase().replace(/\s+/g, '_'),
    start_date: member.joined_at,
  }
  const request = member.id
    ? client.from('members').update(values).eq('id', member.id).select(MEMBER_SELECT).single()
    : client.from('members').insert(values).select(MEMBER_SELECT).single()
  const { data, error } = await request
  if (error) throwSupabaseError(error, member.id ? 'update a membership' : 'create a membership')
  return normalizeMember(data)
}

export async function deleteMember(id) {
  const { data, error } = await requireSupabase().from('members').delete().eq('id', id).select('id').maybeSingle()
  if (error) throwSupabaseError(error, 'delete a membership')
  if (!data) throw new Error('No membership was deleted. It may not exist or the current role may not have an RLS DELETE policy.')
}
