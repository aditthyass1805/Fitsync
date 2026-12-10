import { Mail, Phone, Users } from 'lucide-react'
import StatusBadge from './StatusBadge'
export default function TrainerCard({ trainer, memberCount, onEdit, onDelete, onView, canManage = true }) {
  return <article className="trainer-card panel"><div className="trainer-card-top"><div className={`trainer-avatar ${trainer.color || 'lime'}`}>{trainer.initials || trainer.full_name.split(' ').map(part => part[0]).join('')}</div><StatusBadge status={trainer.availability || 'Available'} /></div>
    <h3>{trainer.full_name}</h3><p className="muted">{trainer.specialization}</p>    <div className="trainer-details"><span><Users size={15} />{memberCount === null ? 'Member count restricted' : `${memberCount} members`}</span><span>{trainer.experience} experience</span></div>
    <div className="trainer-contact"><a href={`mailto:${trainer.email}`}><Mail size={15} />{trainer.email}</a><a href={`tel:${trainer.phone}`}><Phone size={15} />{trainer.phone}</a></div>
    <div className="card-actions"><button className="button secondary compact" onClick={onView}>View profile</button>{canManage && <><button className="text-button" onClick={onEdit}>Edit</button><button className="text-button danger-text" onClick={onDelete}>Delete</button></>}</div>
  </article>
}
