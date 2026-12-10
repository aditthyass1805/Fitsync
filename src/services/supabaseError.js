const policyHints = [
  [/load your profile/i, 'a SELECT policy on profiles for the authenticated user id'],
  [/look up a profile by email/i, 'a SELECT policy on public.profiles that lets an authenticated Admin read the matching role-appropriate profile (Trainer for trainer creation) while preserving users’ own-profile access'],
  [/update your profile/i, 'an UPDATE policy on profiles restricted to the authenticated user own id, plus SELECT access for the returned row'],
  [/load members assigned to your trainer profile/i, 'SELECT on members rows where trainer_id matches the authenticated trainer profile, plus SELECT on those members’ profiles rows'],
  [/load your trainer profile/i, 'SELECT on the authenticated user’s own trainers row (trainers.profile_id = auth.uid()) and its own profiles row'],
  [/load members/i, 'SELECT access to members and the related profiles/trainers rows exposed by this query'],
  [/create a membership/i, 'INSERT on members and SELECT access to the inserted row and its selected profile/trainer relationships'],
  [/update a membership/i, 'UPDATE on members and SELECT access to the returned row and its selected relationships'],
  [/delete a membership/i, 'DELETE on members'],
  [/load trainers/i, 'SELECT access to trainers and the related profiles rows exposed by this query'],
  [/create a trainer/i, 'INSERT on trainers and SELECT access to the inserted row and its selected profile'],
  [/update a trainer/i, 'UPDATE on trainers and SELECT access to the returned row and its selected profile'],
  [/delete a trainer/i, 'DELETE on trainers'],
  [/load workout plans/i, 'SELECT access to workout_plans and the related members/trainers/profiles rows exposed by this query'],
  [/create a workout plan/i, 'INSERT on workout_plans and SELECT access to the inserted row and its selected relationships'],
  [/update a workout plan/i, 'UPDATE on workout_plans and SELECT access to the returned row and its selected relationships'],
  [/delete a workout plan/i, 'DELETE on workout_plans'],
  [/load schedules/i, 'SELECT access to schedules and related trainer/profile rows; admin availability additionally requires SELECT on bookings'],
  [/create a session/i, 'INSERT on schedules and SELECT access to the inserted row and its selected trainer'],
  [/update a session/i, 'UPDATE on schedules and SELECT access to the returned row and its selected trainer'],
  [/delete a session/i, 'DELETE on schedules'],
  [/load bookings/i, 'SELECT access to bookings and the related members/schedules/trainers/profiles rows exposed by this query'],
  [/cancel a booking/i, 'UPDATE on bookings for the permitted member/admin and SELECT access to the returned relationships'],
]

export function throwSupabaseError(error, operation) {
  if (!error) return
  const code = error.code || ''
  if (code === 'PGRST301' || code === 'JWT_EXPIRED' || error.status === 401) {
    throw new Error('Your session has expired. Sign in again.')
  }
  if (code === '42501' || error.status === 403) {
    const hint = policyHints.find(([pattern]) => pattern.test(operation))?.[1]
    throw new Error(`Supabase denied ${operation}. Check the Row Level Security policy for this user's role${hint ? `; this operation requires ${hint}` : ''}.`)
  }
  if (code === '23505') throw new Error('A record with these values already exists.')
  if (code === '23503') throw new Error('This record is still referenced by related data and cannot be removed.')
  if (code === 'PGRST116') {
    const hint = policyHints.find(([pattern]) => pattern.test(operation))?.[1]
    throw new Error(`The requested record was not found or is not visible under the current Row Level Security policy.${hint ? ` Check that this role has ${hint}.` : ''}`)
  }
  throw new Error(error.message || `Unable to ${operation}.`)
}
