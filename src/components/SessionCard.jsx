import { CalendarDays, Clock3, UserRound } from 'lucide-react'
import StatusBadge from './StatusBadge'
export default function SessionCard({ session, trainerName }) {
  const hasAvailability = Number.isFinite(session.available_slots)
  return <article className="session-card panel"><div className="session-card-top"><span className="session-date"><CalendarDays size={15} />{new Date(`${session.date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</span><StatusBadge status={session.status} /></div>
    <h3>{session.name}</h3><p className="session-trainer"><UserRound size={15} />{trainerName || 'Trainer to be assigned'}</p><div className="session-meta"><span><Clock3 size={15} />{session.start_time} – {session.end_time}</span><span>{hasAvailability ? `${session.available_slots} ${session.available_slots === 1 ? 'spot' : 'spots'} left` : 'Availability managed by bookings'}</span></div>
  </article>
}
