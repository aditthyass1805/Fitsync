import { requireSupabase } from './supabase'
import { throwSupabaseError } from './supabaseError'

const BOOKING_SELECT = 'id,member_id,schedule_id,booking_status,booked_at,member:members(id,profile:profiles(full_name,email)),schedule:schedules(id,title,trainer_id,session_date,start_time,trainer:trainers(id,profile:profiles(full_name)))'

const titleCase = value => String(value || '').replace(/_/g, ' ').replace(/\b\w/g, char => char.toUpperCase())
const normalizeBooking = row => ({
  ...row,
  status: titleCase(row.booking_status),
  booking_date: row.booked_at,
  member_name: row.member?.profile?.full_name || '',
  member_email: row.member?.profile?.email || '',
  session_name: row.schedule?.title || '',
  session_date: row.schedule?.session_date || '',
  start_time: String(row.schedule?.start_time || '').slice(0, 5),
  trainer_id: row.schedule?.trainer_id || null,
  trainer_name: row.schedule?.trainer?.profile?.full_name || '',
})

export async function getBookings() {
  const { data, error } = await requireSupabase().from('bookings').select(BOOKING_SELECT).order('booked_at', { ascending: false })
  if (error) throwSupabaseError(error, 'load bookings')
  return (data || []).map(normalizeBooking)
}

export async function cancelBooking(id) {
  const { data, error } = await requireSupabase()
    .from('bookings')
    .update({ booking_status: 'cancelled' })
    .eq('id', id)
    .select(BOOKING_SELECT)
    .single()
  if (error) throwSupabaseError(error, 'cancel a booking')
  return normalizeBooking(data)
}
