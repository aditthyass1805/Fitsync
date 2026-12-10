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

function bookingError(error) {
  const message = String(error.message || '')
  const normalized = message.toLowerCase()
  if (error.code === '23505' || /already\s+(booked|reserved)|already\s+has\s+a\s+booking|duplicate\s+booking|booking\s+already\s+exists/.test(normalized)) {
    return new Error('You already have a booking for this session.')
  }
  if (/session\s+is\s+full|fully\s+booked|no\s+(available\s+)?(spots|slots)|capacity\s+(is\s+)?reached|at\s+capacity|full\s+capacity/.test(normalized)) {
    return new Error('This session is full and cannot accept another booking.')
  }
  if (error.code === '42501' || error.status === 401 || error.status === 403) {
    return new Error('Supabase denied this booking. Confirm the authenticated user has EXECUTE permission for book_session and that the RPC enforces member access and session capacity.')
  }
  return new Error(message || 'Unable to book this session.')
}

export async function bookSession(scheduleId) {
  if (!scheduleId) throw new Error('Select a valid session before booking.')
  const { error } = await requireSupabase().rpc('book_session', { p_schedule_id: scheduleId })
  if (error) throw bookingError(error)
}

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
