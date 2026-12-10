import { useCallback, useMemo } from 'react'
import { Activity, CalendarCheck, CheckCircle2, Dumbbell, Info, UserRound } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import ChartCard from '../components/ChartCard'
import StatCard from '../components/StatCard'
import StatusBadge from '../components/StatusBadge'
import DataState from '../components/DataState'
import { useRemoteData } from '../hooks/useRemoteData'
import { getMembers } from '../services/memberService'
import { getTrainers } from '../services/trainerService'
import { getWorkouts } from '../services/workoutService'
import { getBookings } from '../services/bookingService'
import { useAuth } from '../context/AuthContext'

const emptyData = { members: [], trainers: [], workouts: [], bookings: [] }
const dateLabel = value => value ? new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—'

function weekSeries(workouts) {
  const now = new Date()
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + index)
    const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    return {
      day: date.toLocaleDateString('en-US', { weekday: 'short' }),
      plans: workouts.filter(workout => String(workout.created_at || '').slice(0, 10) === dateKey).length,
    }
  })
}

export default function Progress() {
  const { user } = useAuth()
  const isMember = user?.role === 'Member'
  const isTrainer = user?.role === 'Trainer'
  const loadData = useCallback(async () => {
    const [members, trainers, workouts, bookings] = await Promise.all([
      getMembers(), getTrainers(), getWorkouts(),
      user?.role === 'Trainer' ? Promise.resolve([]) : getBookings(),
    ])
    return { members, trainers, workouts, bookings }
  }, [user?.role])
  const { data, loading, error, reload } = useRemoteData(loadData, emptyData)
  const { members, trainers, workouts, bookings } = data
  const myMember = members.find(member => member.profile_id === user?.id)
  const memberWorkouts = isMember ? workouts.filter(workout => workout.member_id === myMember?.id) : workouts
  const memberBookings = isMember ? bookings.filter(booking => booking.member_id === myMember?.id) : bookings
  const exercises = memberWorkouts.reduce((sum, workout) => sum + workout.exercises.length, 0)
  const plansWithExercises = memberWorkouts.filter(workout => workout.exercises.length > 0).length
  const planDetailPercentage = memberWorkouts.length ? Math.round(plansWithExercises / memberWorkouts.length * 100) : 0
  const membersWithPlans = new Set(memberWorkouts.map(workout => workout.member_id).filter(Boolean)).size
  const confirmedBookings = memberBookings.filter(booking => booking.status === 'Confirmed').length
  const activityData = useMemo(() => weekSeries(memberWorkouts), [memberWorkouts])
  const progressRows = useMemo(() => {
    const memberById = new Map(members.map(member => [member.id, member]))
    const trainerById = new Map(trainers.map(trainer => [trainer.id, trainer]))
    const grouped = new Map()
    memberWorkouts.forEach(plan => {
      const key = plan.member_id || plan.id
      const entry = grouped.get(key) || { member: memberById.get(plan.member_id), plans: 0, exercises: 0, trainer: trainerById.get(plan.trainer_id), latest: plan.created_at }
      entry.plans += 1
      entry.exercises += plan.exercises.length
      if (plan.created_at && (!entry.latest || plan.created_at > entry.latest)) entry.latest = plan.created_at
      grouped.set(key, entry)
    })
    if (isMember && myMember && !grouped.has(myMember.id)) grouped.set(myMember.id, { member: myMember, plans: 0, exercises: 0, trainer: trainerById.get(myMember.trainer_id), latest: null })
    return [...grouped.values()].sort((a, b) => b.plans - a.plans)
  }, [members, trainers, memberWorkouts, isMember, myMember])

  if (loading || error) return <div className="page-content"><DataState loading={loading} error={error} onRetry={() => reload(true)} /></div>

  const stats = [
    { title: isMember ? 'My workout plans' : 'Workout plans', value: memberWorkouts.length, note: 'available in records', icon: CheckCircle2 },
    { title: isMember ? 'Planned exercises' : 'Members with plans', value: isMember ? exercises : membersWithPlans, note: isMember ? 'across your plans' : 'distinct member records', icon: isMember ? Dumbbell : UserRound },
    { title: isMember ? 'Confirmed bookings' : 'Planned exercises', value: isMember ? confirmedBookings : exercises, note: isMember ? 'current reservations' : 'across available plans', icon: isMember ? CalendarCheck : Activity },
    isMember
      ? { title: 'Membership status', value: myMember?.status || 'No membership', note: myMember?.membership_type || 'Contact your fitness center', icon: UserRound }
      : isTrainer
        ? { title: 'Booking access', value: '—', note: 'not requested for this role', icon: CalendarCheck }
        : { title: 'Confirmed bookings', value: confirmedBookings, note: 'not cancelled', icon: CalendarCheck },
  ]
  const latestPlans = [...memberWorkouts].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))).slice(0, 6)

  return <div className="page-content">
    <div className="page-title-row"><div><p>{isMember ? 'Review your assigned training plans and booking activity.' : 'Explore workout plan assignments and recorded training activity.'}</p><span className="subtle-count">Based on live Supabase records</span></div></div>
    <div className="progress-notice" role="note"><Info size={17} /><span>Workout completion, streaks, and goal attainment are not recorded in the current database schema. This view reports assigned plans, exercises, and bookings only.</span></div>
    <div className="stats-grid progress-stats">{stats.map(stat => <StatCard key={stat.title} {...stat} />)}</div>
    <div className="progress-main-grid"><ChartCard title={isMember ? 'Your plan assignments' : 'Workout plan activity'} subtitle="Workout plans created by day over the last week"><div className="chart-area progress-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={activityData} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}><defs><linearGradient id="activityFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#a3e635" stopOpacity={0.2} /><stop offset="100%" stopColor="#a3e635" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="#25302a" vertical={false} /><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#819087', fontSize: 12 }} dy={10} /><YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#819087', fontSize: 11 }} /><Tooltip contentStyle={{ background: '#18221d', border: '1px solid #29362e', borderRadius: 10 }} /><Area type="monotone" dataKey="plans" name="Plans created" stroke="#a3e635" fill="url(#activityFill)" strokeWidth={2.5} /></AreaChart></ResponsiveContainer></div></ChartCard>
      <section className="panel goal-panel"><div className="panel-heading"><div><h2>Training plan overview</h2><p>Details recorded in your plans</p></div><Dumbbell size={18} className="goal-icon" /></div><div className="goal-ring" style={{ background: `radial-gradient(closest-side, #17211d 77%, transparent 79% 100%), conic-gradient(var(--lime) 0% ${planDetailPercentage}%, #2c382e ${planDetailPercentage}% 100%)` }}><div><strong>{memberWorkouts.length}</strong><span>workout plans</span></div></div><div className="goal-progress"><span style={{ width: `${planDetailPercentage}%` }} /></div><p className="goal-note">{exercises} planned exercises recorded across {memberWorkouts.length} plans.</p><div className="goal-meta"><span><Dumbbell size={15} /> Exercise details</span><strong>{plansWithExercises} / {memberWorkouts.length} plans</strong></div></section>
    </div>
    <section className="panel progress-table"><header className="panel-heading"><div><h2>{isMember ? 'Your training plans' : isTrainer ? 'Assigned member plans' : 'Member training plans'}</h2><p>Plan and exercise counts from current records</p></div></header>
      {!progressRows.length && <div className="empty-inline">No training plans are available yet.</div>}
      {progressRows.map((item, index) => <div className="progress-row" key={item.member?.id || index}><div className="avatar avatar-small">{(item.member?.full_name || 'Member').split(' ').map(part => part[0]).join('')}</div><div className="progress-member"><strong>{item.member?.full_name || 'Profile restricted'}</strong><span>{item.trainer?.full_name || 'Trainer unavailable'}</span></div><div className="progress-completion"><div><span>Plan details</span><strong>{item.plans} {item.plans === 1 ? 'plan' : 'plans'} · {item.exercises} exercises</strong></div><div className="mini-progress"><i style={{ width: `${memberWorkouts.length ? Math.max(4, item.plans / Math.max(...progressRows.map(row => row.plans), 1) * 100) : 0}%` }} /></div></div><span className="progress-streak"><Activity size={15} />Updated {dateLabel(item.latest)}</span>{item.member && <StatusBadge status={item.member.status} />}</div>)}
    </section>
    <section className="panel progress-table progress-history"><header className="panel-heading"><div><h2>Recent plan activity</h2><p>Most recently created workout plans</p></div></header>
      {!latestPlans.length && <div className="empty-inline">No plan activity to show.</div>}
      {latestPlans.map(plan => <div className="progress-row" key={plan.id}><div className="avatar avatar-small"><Dumbbell size={15} /></div><div className="progress-member"><strong>{plan.title}</strong><span>{members.find(member => member.id === plan.member_id)?.full_name || 'Member unavailable'} · {trainers.find(trainer => trainer.id === plan.trainer_id)?.full_name || 'Trainer unavailable'}</span></div><div className="progress-completion"><div><span>Recorded exercises</span><strong>{plan.exercises.length}</strong></div></div><span className="progress-streak"><CalendarCheck size={15} />{dateLabel(plan.created_at)}</span><StatusBadge status={plan.exercises.length ? 'Ready' : 'No exercises'} /></div>)}
    </section>
  </div>
}
