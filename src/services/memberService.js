import { findProfileByEmail } from './profileService'
import { requireSupabase } from './supabase'
import { throwSupabaseError } from './supabaseError'

const MEMBER_SELECT = 'id,profile_id,trainer_id,membership_type,membership_status,start_date,end_date,profile:profiles(id,full_name,email,phone),trainer:trainers(id,profile:profiles(full_name))'

const titleCase = value => String(value || '').replace(/_/g, ' ').replace(/\b\w/g, char => char.toUpperCase())
const normalizeMember = row => ({
  ...row,
  full_name: row.profile?.full_name || '',
  email: row.profile?.email || '',
  phone: row.profile?.phone || '',
  status: titleCase(row.membership_status),
  joined_at: row.start_date,
  trainer_name: row.trainer?.profile?.full_name || '',
})

export async function getMembers() {
  const { data, error } = await requireSupabase().from('members').select(MEMBER_SELECT).order('start_date', { ascending: false })
  if (error) throwSupabaseError(error, 'load members')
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
