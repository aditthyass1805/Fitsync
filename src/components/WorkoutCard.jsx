import { Clock3, Dumbbell } from 'lucide-react'
import StatusBadge from './StatusBadge'
export default function WorkoutCard({ workout, memberName, trainerName, onEdit, onDelete, onView, canManage = true }) {
  return <article className="workout-card panel"><div className="workout-card-head"><div className="workout-icon"><Dumbbell size={19} /></div><StatusBadge status={workout.difficulty} /></div>
    <h3>{workout.title}</h3><span className="muted">{workout.category}</span><div className="workout-meta"><span><Clock3 size={15} />{workout.duration}</span><span>{workout.exercises?.length || 0} exercises</span></div>
    <div className="workout-assignment"><span>Assigned to</span><strong>{memberName || 'Unassigned'}</strong><small>with {trainerName || 'No trainer'}</small></div>
    <div className="card-actions"><button className="button secondary compact" onClick={onView}>View plan</button>{canManage && <><button className="text-button" onClick={onEdit}>Edit</button><button className="text-button danger-text" onClick={onDelete}>Delete</button></>}</div>
  </article>
}
