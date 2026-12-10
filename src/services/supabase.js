import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(url && anonKey)
const authStorage = typeof window === 'undefined' ? undefined : window.sessionStorage
export const supabase = isSupabaseConfigured ? createClient(url, anonKey, { auth: { storage: authStorage } }) : null
export const dataMode = isSupabaseConfigured ? 'Supabase · live data' : 'Supabase credentials missing'

export function requireSupabase() {
  if (!supabase) throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local, then restart Vite.')
  return supabase
}

export async function testSupabaseConnection() {
  const client = requireSupabase()
  const { error } = await client.from('profiles').select('id').limit(0)
  if (error) throw error
  return true
}
