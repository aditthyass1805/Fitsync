import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
export default function StatCard({ title, value, note, change, icon: Icon }) {
  return <article className="stat-card">
    <div className="stat-top"><span>{title}</span><div className="stat-icon">{Icon && <Icon size={18} />}</div></div>
    <div className="stat-value">{value}</div>
    <div className="stat-note">{change && <span className={`stat-change ${String(change).startsWith('-') ? 'negative' : ''}`}>{String(change).startsWith('-') ? <ArrowDownRight size={14} /> : <ArrowUpRight size={14} />}{change}</span>}<span>{note}</span></div>
  </article>
}
