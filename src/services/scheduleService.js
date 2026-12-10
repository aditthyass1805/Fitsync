import { requireSupabase } from './supabase'
import { throwSupabaseError } from './supabaseError'

const SCHEDULE_FIELDS = 'id,trainer_id,title,session_date,start_time,end_time,capacity,status,trainer:trainers(id,profile:profiles(full_name))'
const SCHEDULE_WITH_BOOKINGS = `${SCHEDULE_FIELDS},booking_rows:bookings(booking_status)`
const titleCase = value => String(value || '').replace(/_/g, ' ').replace(/\b\w/g, char => char.toUpperCase())

function normalizeSchedule(row, includeBookingCounts) {
  const capacity = Number(row.capacity)
  const activeBookings = (row.booking_rows || []).filter(booking => String(booking.booking_status).toLowerCase() !== 'cancelled').length
  return {
    ...row,
    name: row.title,
    date: row.session_date,
    start_time: String(row.start_time || '').slice(0, 5),
    end_time: String(row.end_time || '').slice(0, 5),
    status: titleCase(row.status),
    capacity,
    booked_count: includeBookingCounts ? activeBookings : null,
    available_slots: includeBookingCounts ? Math.max(0, capacity - activeBookings) : null,
    trainer_name: row.trainer?.profile?.full_name || '',
  }
}

export async function getSchedules({ includeBookingCounts = false } = {}) {
  const query = requireSupabase().from('schedules').select(includeBookingCounts ? SCHEDULE_WITH_BOOKINGS : SCHEDULE_FIELDS).order('session_date').order('start_time')
  const { data, error } = await query
  if (error) throwSupabaseError(error, 'load schedules')
  return (data || []).map(row => normalizeSchedule(row, includeBookingCounts))
}

export async function saveSchedule(session, { includeBookingCounts = false } = {}) {
  const client = requireSupabase()
  const values = {
    trainer_id: session.trainer_id,
    title: session.name.trim(),
    session_date: session.date,
    start_time: session.start_time,
    end_time: session.end_time,
    capacity: Number(session.capacity),
    status: String(session.status || 'Scheduled').toLowerCase().replace(/\s+/g, '_'),
  }
  const request = session.id
    ? client.from('schedules').update(values).eq('id', session.id).select(SCHEDULE_FIELDS).single()
    : client.from('schedules').insert(values).select(SCHEDULE_FIELDS).single()
  const { data, error } = await request
  if (error) throwSupabaseError(error, session.id ? 'update a session' : 'create a session')
  return normalizeSchedule(data, includeBookingCounts)
}

export async function deleteSchedule(id) {
  const { data, error } = await requireSupabase().from('schedules').delete().eq('id', id).select('id').maybeSingle()
  if (error) throwSupabaseError(error, 'delete a session')
  if (!data) throw new Error('No session was deleted. It may not exist or the current role may not have an RLS DELETE policy.')
}
