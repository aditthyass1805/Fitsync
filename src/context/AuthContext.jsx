import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { getProfileById, updateOwnProfile } from '../services/profileService'
import { isSupabaseConfigured, requireSupabase, supabase } from '../services/supabase'
import { throwSupabaseError } from '../services/supabaseError'

const AuthContext = createContext(null)
const roleNames = { admin: 'Admin', trainer: 'Trainer', member: 'Member' }

function toAppUser(profile, authUser) {
  const role = roleNames[String(profile.role || '').toLowerCase()]
  if (!role) throw new Error('Your profile has no supported Admin, Trainer, or Member role. Ask an administrator to correct it.')
  return {
    id: profile.id,
    name: profile.full_name,
    email: profile.email || authUser.email || '',
    phone: profile.phone || '',
    role,
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [authMessage, setAuthMessage] = useState('')

  const loadProfile = useCallback(async authUser => {
    const profile = await getProfileById(authUser.id)
    const appUser = toAppUser(profile, authUser)
    setUser(appUser)
    return appUser
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false)
      return undefined
    }

    let active = true
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        if (active) setUser(null)
      } else {
        Promise.resolve().then(() => loadProfile(session.user)).catch(error => {
          if (active) {
            setUser(null)
            setAuthMessage(error.message)
          }
        })
      }
    })

    supabase.auth.getSession().then(async ({ data, error }) => {
      if (error) throw error
      if (data.session) await loadProfile(data.session.user)
    }).catch(error => {
      if (active) {
        setUser(null)
        setAuthMessage(error.message)
      }
    }).finally(() => {
      if (active) setLoading(false)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [loadProfile])

  const value = useMemo(() => ({
    user,
    loading,
    authMessage,
    clearAuthMessage: () => setAuthMessage(''),
    login: async (email, password) => {
      if (!email || !password) throw new Error('Enter your email and password.')
      const client = requireSupabase()
      const { data, error } = await client.auth.signInWithPassword({ email: email.trim(), password })
      if (error) throwSupabaseError(error, 'sign in')
      try {
        const profile = await getProfileById(data.user.id)
        const appUser = toAppUser(profile, data.user)
        setAuthMessage('')
        setUser(appUser)
        return appUser
      } catch (profileError) {
        await client.auth.signOut()
        throw profileError
      }
    },
    updateProfile: async updates => {
      if (!user?.id) throw new Error('Sign in before updating your profile.')
      const profile = await updateOwnProfile(user.id, updates)
      const appUser = toAppUser(profile, { email: user.email })
      setUser(appUser)
      return appUser
    },
    logout: async () => {
      const client = requireSupabase()
      const { error } = await client.auth.signOut()
      if (error) throwSupabaseError(error, 'sign out')
      setUser(null)
      setAuthMessage('')
    },
  }), [user, loading, authMessage])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
