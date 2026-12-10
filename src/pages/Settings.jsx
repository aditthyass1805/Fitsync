import { useEffect, useState } from 'react'
import { Bell, LogOut, Save, ShieldCheck, UserRound } from 'lucide-react'
import { FormInput } from '../components/FormInput'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/Toast'
import { dataMode } from '../services/supabase'

export default function Settings() {
  const { user, updateProfile, logout } = useAuth()
  const notify = useToast()
  const [profile, setProfile] = useState({ name: user?.name || '', email: user?.email || '', phone: user?.phone || '' })
  const [saving, setSaving] = useState(false)
  const [preferences, setPreferences] = useState({ email: true, session: true, progress: false })
  useEffect(() => setProfile({ name: user?.name || '', email: user?.email || '', phone: user?.phone || '' }), [user])
  const save = async event => {
    event.preventDefault()
    if (!profile.name.trim()) { notify('Your name is required.', 'error'); return }
    setSaving(true)
    try {
      await updateProfile({ full_name: profile.name.trim(), phone: profile.phone })
      notify('Profile information saved. Notification choices are not persisted by the current database schema.')
    } catch (error) { notify(error.message || 'Your settings could not be saved.', 'error') }
    finally { setSaving(false) }
  }
  const toggle = key => setPreferences(current => ({ ...current, [key]: !current[key] }))
  const handleLogout = async () => {
    try { await logout() }
    catch (error) { notify(error.message, 'error') }
  }
  return <div className="page-content settings-page">
    <div className="page-title-row"><div><p>Manage your profile and FitSync preferences.</p></div></div>
    <form id="profile-settings" onSubmit={save} className="settings-layout">
      <div className="settings-column">
        <section className="panel settings-panel"><header className="settings-heading"><div className="settings-icon"><UserRound size={18} /></div><div><h2>Profile information</h2><p>Update your personal details and account information.</p></div></header><div className="settings-fields"><FormInput id="settings-name" label="Full name" value={profile.name} onChange={e => setProfile({ ...profile, name: e.target.value })} required /><FormInput id="settings-email" label="Email address" type="email" value={profile.email} readOnly /><FormInput id="settings-phone" label="Phone number" type="tel" value={profile.phone} onChange={e => setProfile({ ...profile, phone: e.target.value })} /><div className="role-readonly"><span>Account role</span><strong>{user?.role}</strong></div><small className="settings-help">Email and role are managed by Supabase Auth and your administrator.</small></div></section>
        <section className="panel settings-panel"><header className="settings-heading"><div className="settings-icon"><Bell size={18} /></div><div><h2>Notifications</h2><p>These choices are temporary; the current schema has no notification-preference fields.</p></div></header><div className="preference-list">{[['email', 'Email updates', 'News, product updates, and community highlights'], ['session', 'Session reminders', 'Reminders for your booked sessions'], ['progress', 'Training plan updates', 'Updates when assigned workout plans change']].map(([key, title, caption]) => <div className="preference-row" key={key}><div><strong>{title}</strong><span>{caption}</span></div><button type="button" className={`toggle ${preferences[key] ? 'toggle-on' : ''}`} role="switch" aria-checked={preferences[key]} aria-label={title} onClick={() => toggle(key)}><i /></button></div>)}</div></section>
      </div>
      <aside className="settings-column">
        <section className="panel settings-panel"><header className="settings-heading"><div className="settings-icon"><ShieldCheck size={18} /></div><div><h2>Workspace</h2><p>About your FitSync environment.</p></div></header><div className="workspace-info"><span>Data connection</span><strong><i className={`connection-dot ${dataMode.includes('missing') ? 'demo-dot' : ''}`} />{dataMode}</strong><small>Supabase credentials are read from Vite environment variables. No service-role key is used in the browser.</small><span className="theme-label">Appearance</span><strong>Dark luxury · Lime accent</strong></div></section>
        <section className="panel logout-panel"><div><h3>Need a break?</h3><p>Sign out of your FitSync workspace on this device.</p></div><button className="button secondary" type="button" onClick={handleLogout}><LogOut size={16} /> Log out</button></section>
      </aside>
    </form>
    <div className="settings-save"><button type="submit" form="profile-settings" className="button primary" disabled={saving}><Save size={16} /> {saving ? 'Saving…' : 'Save changes'}</button></div>
  </div>
}
