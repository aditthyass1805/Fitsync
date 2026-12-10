import { useEffect, useState } from 'react'
import { Activity, ArrowRight, Eye, EyeOff, ShieldCheck, Sparkles } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/Toast'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const { login, authMessage, clearAuthMessage } = useAuth()
  const navigate = useNavigate()
  const notify = useToast()

  useEffect(() => {
    if (!authMessage) return
    notify(authMessage, 'error')
    clearAuthMessage()
  }, [authMessage, clearAuthMessage, notify])

  const submit = async event => {
    event.preventDefault()
    setLoading(true)
    try { await login(email, password); navigate('/', { replace: true }) }
    catch (error) { notify(error.message, 'error') }
    finally { setLoading(false) }
  }
  return <main className="login-screen"><div className="login-art">
    <div className="login-art-overlay" /><div className="login-art-content">
      <div className="brand login-brand"><div className="brand-mark"><Activity size={21} strokeWidth={2.8} /></div><span>fit<span>sync</span></span></div>
      <div className="login-hero-copy"><span className="eyebrow"><Sparkles size={14} /> YOUR SPACE TO GET STRONGER</span><h1>Better training.<br /><span>Stronger community.</span></h1><p>One connected platform to help your fitness community move forward, together.</p></div>
      <div className="login-art-footer"><div className="member-stack"><span>MC</span><span>SM</span><span>JL</span><b>+2k</b></div><div><strong>Made for movement</strong><small>Trusted by fitness teams everywhere</small></div></div>
    </div>
  </div>
  <section className="login-form-side"><form className="login-form" onSubmit={submit}>
    <div className="login-welcome"><div className="login-mobile-brand brand"><div className="brand-mark"><Activity size={20} /></div><span>fit<span>sync</span></span></div><span className="eyebrow">WELCOME BACK</span><h2>Sign in to FitSync</h2><p>Enter your details to access your workspace.</p></div>
    <label className="field" htmlFor="login-email"><span>Email address</span><input id="login-email" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required placeholder="name@email.com" /></label>
    <label className="field" htmlFor="login-password"><span>Password</span><div className="password-field"><input id="login-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required placeholder="Enter your password" /><button type="button" className="icon-btn password-toggle" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
    <button className="button primary login-submit" disabled={loading}>{loading ? 'Signing in…' : <>Sign in <ArrowRight size={17} /></>}</button>
    <div className="demo-divider"><span />ROLE-BASED ACCESS<span /></div>
    <div className="demo-accounts">{[['admin', 'Admin', 'Manage your fitness center'], ['trainer', 'Trainer', 'Coach your members'], ['member', 'Member', 'Explore your fitness plan']].map(([role, title, description]) => <div key={role} className="demo-account"><span className={`demo-role-icon ${role}`}>{title[0]}</span><span><strong>{title}</strong><small>{description}</small></span></div>)}</div>
    <div className="login-security"><ShieldCheck size={15} />Sign in with your Supabase Auth account · role loaded from your profile</div>
  </form></section></main>
}
