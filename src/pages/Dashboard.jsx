import { useCallback, useMemo } from 'react'
import { Activity, CalendarCheck, ChevronRight, CircleCheck, Dumbbell, Plus, UserRound, Users } from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Link } from 'react-router-dom'
import StatCard from '../components/StatCard'
import ChartCard from '../components/ChartCard'
import StatusBadge from '../components/StatusBadge'
import DataState from '../components/DataState'
import { useRemoteData } from '../hooks/useRemoteData'
import { getMemberForProfile, getMembers, getMembersForTrainer } from '../services/memberService'
import { getTrainerForProfile, getTrainers } from '../services/trainerService'
import { getSchedules } from '../services/scheduleService'
import { getBookings } from '../services/bookingService'
import { getWorkouts } from '../services/workoutService'
import { useAuth } from '../context/AuthContext'

const colors = ['#a3e635', '#62c9a5', '#63756b']
const emptyData = { members: [], trainers: [], sessions: [], bookings: [], workouts: [] }
const dateLabel = value => new Date(`${value}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const localDateKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

function monthSeries(rows, field, key) {
  const now = new Date()
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1)
    return { month: date.toLocaleDateString('en-US', { month: 'short' }), monthKey: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`, [key]: 0 }
  })
  rows.forEach(row => {
    const monthKey = String(row[field] || '').slice(0, 7)
    const point = months.find(item => item.monthKey === monthKey)
    if (point) point[key] += 1
  })
  return months
}

export default function Dashboard() {
  const { user } = useAuth()
  const isMember = user?.role === 'Member'
  const isTrainer = user?.role === 'Trainer'
  const loadData = useCallback(async () => {
    const trainer = isTrainer ? await getTrainerForProfile(user.id) : null
    if (isTrainer && !trainer) {
      throw new Error('No trainer record is visible for your signed-in profile. Verify trainers.profile_id matches your profile ID and that RLS allows you to read your own trainer record.')
    }
    const [members, trainers, sessions, workouts, bookings] = await Promise.all([
      isTrainer ? getMembersForTrainer(trainer.id) : isMember ? getMemberForProfile(user.id).then(member => member ? [member] : []) : getMembers(),
      isTrainer ? Promise.resolve([trainer]) : getTrainers(), getSchedules(), getWorkouts(),
      user?.role === 'Trainer' ? Promise.resolve([]) : getBookings(),
    ])
    return { members, trainers, sessions, workouts, bookings }
  }, [user?.id, user?.role, isMember, isTrainer])
  const { data, loading, error, reload } = useRemoteData(loadData, emptyData)
  const { members, trainers, sessions, bookings, workouts } = data
  const currentTrainer = trainers.find(trainer => trainer.profile_id === user?.id)
  const myMember = members.find(member => member.profile_id === user?.id)
  const assignedTrainer = myMember?.trainer || null
  const myMembers = isTrainer ? members.filter(member => member.trainer_id === currentTrainer?.id) : members
  const myWorkouts = isMember ? workouts.filter(workout => workout.member_id === myMember?.id) : workouts
  const myBookings = isMember ? bookings.filter(booking => booking.member_id === myMember?.id && booking.status !== 'Cancelled') : bookings
  const today = localDateKey(new Date())
  const upcoming = useMemo(() => sessions
    .filter(session => session.date >= today && !['Cancelled', 'Completed'].includes(session.status))
    .filter(session => !isTrainer || session.trainer_id === currentTrainer?.id)
    .slice(0, 4), [sessions, today, isTrainer, currentTrainer?.id])
  const membership = [
    { name: 'Active', value: members.filter(member => member.status === 'Active').length },
    { name: 'Pending', value: members.filter(member => member.status === 'Pending').length },
    { name: 'Expired', value: members.filter(member => member.status === 'Expired').length },
  ]
  const planReadiness = [
    { name: 'Has exercises', value: myWorkouts.filter(workout => workout.exercises.length > 0).length },
    { name: 'No exercises', value: myWorkouts.filter(workout => workout.exercises.length === 0).length },
  ]
  const growthData = monthSeries(members, 'start_date', 'members')
  const planTimeline = monthSeries(myWorkouts, 'created_at', 'plans')
  const plansByTrainer = useMemo(() => {
    const counts = new Map()
    myWorkouts.forEach(plan => {
      const trainer = trainers.find(item => item.id === plan.trainer_id)
      const name = trainer?.full_name || 'Trainer unavailable'
      counts.set(name, (counts.get(name) || 0) + 1)
    })
    return [...counts].map(([name, count]) => ({ name, count })).slice(0, 6)
  }, [myWorkouts, trainers])
  const greeting = new Date().getHours() < 12 ? 'Good morning' : 'Good afternoon'
  const todayLabel = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase()

  if (loading || error) return <div className="page-content"><DataState loading={loading} error={error} onRetry={() => reload(true)} /></div>

  const statusValue = myMember?.status || 'No membership'
  const stats = isMember
    ? [
      { title: 'My workout plans', value: myWorkouts.length, note: 'assigned to you', icon: Users },
      { title: 'Membership status', value: statusValue, note: myMember?.membership_type || 'Contact your fitness center', icon: Activity },
      { title: 'Sessions booked', value: myBookings.length, note: 'not cancelled', icon: UserRound },
      { title: 'Planned exercises', value: myWorkouts.reduce((sum, workout) => sum + workout.exercises.length, 0), note: 'across your plans', icon: Dumbbell },
    ]
    : isTrainer
      ? [
        { title: 'Assigned members', value: myMembers.length, note: 'visible to your account', icon: Users },
        { title: 'Workout plans', value: myWorkouts.length, note: 'assigned plans', icon: Activity },
        { title: 'Sessions today', value: sessions.filter(session => session.date === today && session.trainer_id === currentTrainer?.id).length, note: 'on your schedule', icon: CalendarCheck },
        { title: 'Planned exercises', value: myWorkouts.reduce((sum, workout) => sum + workout.exercises.length, 0), note: 'across assigned plans', icon: Dumbbell },
      ]
      : [
        { title: 'Total members', value: members.length, note: 'visible member records', icon: Users },
        { title: 'Active members', value: membership[0].value, note: 'current memberships', icon: Activity },
        { title: 'Total trainers', value: trainers.length, note: 'trainer profiles', icon: UserRound },
        { title: 'Today’s sessions', value: sessions.filter(session => session.date === today).length, note: 'scheduled for today', icon: Dumbbell },
        { title: 'Total bookings', value: bookings.length, note: 'all booking records', icon: CalendarCheck },
      ]

  return <div className="page-content">
    <section className="welcome-row"><div><div className="eyebrow">{todayLabel}</div><h2>{greeting}, {user?.name?.split(' ')[0]} <span className="wave">✦</span></h2><p>{isMember ? 'Here are your current plans and fitness-center sessions.' : isTrainer ? 'Here’s what’s happening with your assigned members and sessions.' : 'Here’s what’s happening across your fitness community.'}</p></div>
      <div className="welcome-actions"><Link className="button secondary" to="/schedule"><CalendarCheck size={16} /> View schedule</Link>{!isMember && <Link className="button primary" to={isTrainer ? '/workouts' : '/members'}><Plus size={17} />{isTrainer ? 'Create workout' : 'Add member'}</Link>}</div>
    </section>
    <section className={`stats-grid ${!isMember && !isTrainer ? 'admin-stat-grid' : ''}`}>{stats.map(stat => <StatCard key={stat.title} {...stat} />)}</section>
    <div className="dashboard-main-grid">
      <ChartCard title={isMember ? 'Your plan assignments' : isTrainer ? 'Workout plan assignments' : 'Membership growth'} subtitle={isMember || isTrainer ? 'Workout plans created over the last 6 months' : 'New memberships by start date'} action={<span className="chart-period">Last 6 months</span>}>
        <div className="chart-area"><ResponsiveContainer width="100%" height="100%"><AreaChart data={isMember || isTrainer ? planTimeline : growthData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}><defs><linearGradient id="growthFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#a3e635" stopOpacity={0.22} /><stop offset="100%" stopColor="#a3e635" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="#25302a" vertical={false} /><XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#819087', fontSize: 12 }} dy={10} /><YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#819087', fontSize: 11 }} /><Tooltip contentStyle={{ background: '#18221d', border: '1px solid #29362e', borderRadius: 10, color: '#f5f7f5' }} /><Area type="monotone" dataKey={isMember || isTrainer ? 'plans' : 'members'} stroke="#a3e635" strokeWidth={2.5} fill="url(#growthFill)" activeDot={{ r: 5, fill: '#a3e635', stroke: '#17211d', strokeWidth: 3 }} /></AreaChart></ResponsiveContainer></div>
      </ChartCard>
      <ChartCard title={isMember || isTrainer ? 'Workout plan details' : 'Membership status'} subtitle={isMember || isTrainer ? 'Plans with exercise details recorded' : 'Current member distribution'}>
        <div className="membership-chart"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={isMember || isTrainer ? planReadiness : membership} dataKey="value" nameKey="name" innerRadius={58} outerRadius={78} paddingAngle={4} stroke="none">{(isMember || isTrainer ? planReadiness : membership).map((entry, index) => <Cell key={entry.name} fill={colors[index]} />)}</Pie><Tooltip contentStyle={{ background: '#18221d', border: '1px solid #29362e', borderRadius: 10 }} /></PieChart></ResponsiveContainer><div className="donut-center"><strong>{isMember || isTrainer ? myWorkouts.length : members.length}</strong><span>{isMember || isTrainer ? 'plans' : 'members'}</span></div></div>
        <div className="legend-list">{(isMember || isTrainer ? planReadiness : membership).map((item, index) => <div key={item.name}><span><i style={{ background: colors[index] }} />{item.name}</span><strong>{item.value}</strong></div>)}</div>
      </ChartCard>
    </div>
    <div className="dashboard-bottom-grid">
      {isMember
        ? <ChartCard title="Your assigned trainer" subtitle="Trainer details for your membership">
          {!myMember
            ? <div className="empty-inline assigned-trainer-state" role="status">No membership record is available for this account, so trainer assignment cannot be checked.</div>
            : !myMember.trainer_id
            ? <div className="empty-inline assigned-trainer-state">No trainer assigned yet</div>
            : assignedTrainer
              ? <div className="trainer-detail assigned-trainer-detail">
                <div className={`trainer-avatar ${['lime', 'violet', 'orange'][Array.from(String(assignedTrainer.id)).reduce((sum, char) => sum + char.charCodeAt(0), 0) % 3]}`}>{assignedTrainer.full_name.split(/\s+/).filter(Boolean).map(part => part[0]).slice(0, 2).join('').toUpperCase() || <UserRound size={20} />}</div>
                <h3>{assignedTrainer.full_name || 'Trainer name unavailable'}</h3>
                <p>{assignedTrainer.specialization || 'Specialization unavailable'}</p>
                <div className="detail-list">
                  <span>Experience<strong>{assignedTrainer.experience || 'Not provided'}</strong></span>
                  <span>Email<strong>{assignedTrainer.email ? <a href={`mailto:${assignedTrainer.email}`}>{assignedTrainer.email}</a> : 'Not provided'}</strong></span>
                </div>
              </div>
              : <div className="empty-inline assigned-trainer-state" role="status">A trainer is assigned to your membership, but their details are unavailable. Check your account’s read access to that trainer and profile.</div>}
        </ChartCard>
        : <ChartCard title="Plans by trainer" subtitle="Workout plans grouped by assigned trainer">
          <div className="chart-area bar-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={plansByTrainer} margin={{ top: 10, right: 5, left: -25, bottom: 0 }}><CartesianGrid stroke="#25302a" vertical={false} /><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#819087', fontSize: 11 }} dy={8} /><YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#819087', fontSize: 11 }} /><Tooltip cursor={{ fill: '#202b24' }} contentStyle={{ background: '#18221d', border: '1px solid #29362e', borderRadius: 10 }} /><Bar dataKey="count" name="Plans" fill="#a3e635" radius={[4, 4, 0, 0]} barSize={24} /></BarChart></ResponsiveContainer>{!plansByTrainer.length && <div className="chart-empty">No workout plans available yet.</div>}</div>
        </ChartCard>}
      <section className="panel upcoming-panel"><header className="panel-heading"><div><h2>Upcoming sessions</h2><p>Keep an eye on what’s next</p></div><Link className="text-button" to="/schedule">See all <ChevronRight size={15} /></Link></header>
        <div className="upcoming-list">{upcoming.map(session => { const timeParts = session.start_time.split(':').map(Number); const time = new Date(); time.setHours(timeParts[0], timeParts[1]); return <div className="upcoming-item" key={session.id}><div className="upcoming-time"><strong>{time.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</strong><span>{dateLabel(session.date)}</span></div><div className="upcoming-divider" /><div className="upcoming-info"><strong>{session.name}</strong><span>{session.trainer_name || 'Trainer unavailable'} · {session.available_slots === null ? 'availability not shown' : `${session.available_slots} spots left`}</span></div><StatusBadge status={session.status} /></div> })}{!upcoming.length && <div className="empty-inline">No upcoming sessions.</div>}</div>
      </section>
    </div>
    {(user?.role === 'Admin' || isTrainer) && <section className="panel registrations-panel"><header className="panel-heading"><div><h2>{isTrainer ? 'Assigned members' : 'Recent registrations'}</h2><p>{isTrainer ? 'Members assigned to your trainer profile' : 'Newest member records'}</p></div><Link to="/members" className="text-button">View all <ChevronRight size={15} /></Link></header>
      <div className="registration-list">{myMembers.slice(0, 4).map((member, index) => <div className="registration-row" key={member.id}><div className={`avatar member-avatar tone-${index % 4}`}>{(member.full_name || 'Member').split(' ').map(part => part[0]).join('')}</div><div className="registration-name"><strong>{member.full_name || 'Member name unavailable'}</strong><span>{member.email || 'Email unavailable'}</span></div><span className="registration-plan">{member.membership_type || 'Membership unavailable'}</span><StatusBadge status={member.status || 'Unknown'} /><span className="registration-date">{member.joined_at ? dateLabel(member.joined_at) : '—'}</span><CircleCheck className="registration-check" size={17} /></div>)}{!myMembers.length && <div className="empty-inline">{isTrainer ? 'No assigned members are visible. If you expect members here, verify their trainer_id and the trainer/member/profile SELECT policies.' : 'No member records available.'}</div>}</div>
    </section>}
  </div>
}
