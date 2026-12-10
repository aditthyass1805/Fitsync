import { useState } from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'

export default function DataState({ loading, error, onRetry }) {
  const [retrying, setRetrying] = useState(false)
  if (loading) return <div className="panel data-state-panel"><div className="loading-mark" /><span>Loading live data…</span></div>
  if (!error) return null
  const retry = async () => {
    setRetrying(true)
    try { await onRetry() } finally { setRetrying(false) }
  }
  return <div className="panel data-state-panel data-state-error" role="alert">
    <AlertCircle size={20} /><strong>Couldn’t load Supabase data</strong><span>{error.message || 'Check your connection and permissions, then try again.'}</span>
    <button className="button secondary compact" onClick={retry} disabled={retrying}><RefreshCw size={14} />{retrying ? 'Retrying…' : 'Try again'}</button>
  </div>
}
