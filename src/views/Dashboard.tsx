import { useState } from 'react'
import { Play } from 'lucide-react'
import { useTotals } from '../derive'
import { preset } from '../engine'
import { addDays, dateKey, daysBetween, dur, eventsOn, hm, parseKey, streak, weekStart } from '../lib'
import { useStore } from '../store'
import { Bar, Check, Ring, SubjectTag, useNow } from '../ui'
import { objectiveMinutes, objectiveProgress } from './Objectives'
import { TaskRow, startFocusOn } from './Tasks'

const PERIOD = (h: number) => (h < 5 ? 'Night' : h < 12 ? 'Morning' : h < 18 ? 'Afternoon' : h < 22 ? 'Evening' : 'Night')

export default function Dashboard() {
  const s = useStore()
  const totals = useTotals()
  const now = useNow(30000)
  const [skip, setSkip] = useState(0)
  const d = new Date(now), today = dateKey(d), nowMin = d.getHours() * 60 + d.getMinutes()
  const st = s.settings
  const hello = d.getHours() < 5 ? 'Still up' : d.getHours() < 12 ? 'Good morning' : d.getHours() < 18 ? 'Good afternoon' : 'Good evening'
  const subject = (id?: string) => s.subjects.find(x => x.id === id)

  const evs = eventsOn(s.events, today).filter(e => hm(e.end) > nowMin)
  const due = s.tasks.filter(t => t.status !== 'done' && t.due && t.due <= today).sort((a, b) => b.priority - a.priority)
  const goals = s.objectives.filter(o => !o.done).sort((a, b) => a.deadline.localeCompare(b.deadline)).slice(0, 4)

  // What to study right now: due within a day first, then priority, then soonest due.
  const soon = addDays(today, 1)
  const candidates = s.tasks.filter(t => t.status !== 'done').sort((a, b) =>
    +(!!b.due && b.due <= soon) - +(!!a.due && a.due <= soon) || b.priority - a.priority || (a.due ?? '9').localeCompare(b.due ?? '9'))
  const pick = candidates.length ? candidates[skip % candidates.length] : undefined
  const onNow = evs.find(e => hm(e.start) <= nowMin), next = evs.find(e => hm(e.start) > nowMin)
  const context = onNow ? `${onNow.title} is on now, until ${onNow.end}.`
    : next ? `You are free until ${next.title} at ${next.start}, which leaves ${dur(hm(next.start) - nowMin)}.`
    : 'Nothing else is scheduled today, so take your time.'
  const p = preset()
  const startLabel = p.focus ? `Start a ${p.focus}-minute round` : 'Start a focus round'

  const goal = st.dailyGoalMin, left = Math.max(0, goal - totals.todayMin)

  // Profile overview numbers.
  const wk = weekStart(today)
  const weekMin = s.sessions.filter(x => dateKey(x.start) >= wk).reduce((a, x) => a + x.minutes, 0)
  const doneWeek = s.tasks.filter(t => t.doneAt && dateKey(t.doneAt) >= wk).length
  const who = [st.age ? `${st.age} years old` : '', st.level, st.field, st.school].filter(Boolean).join(' · ')
  const bestNow = st.studyTime && st.studyTime === PERIOD(d.getHours())

  return (
    <div className="col gap-l">
      <div className="grid fit">
        <section className="card pad span2">
          <p className="ink2" style={{ fontSize: 15, marginBottom: 14 }}>{hello}{st.name ? `, ${st.name}` : ''}. Here is a good place to start.</p>
          <div className="eyebrow acc">Right now</div>
          {pick ? (
            <>
              <h2 className="now-title">{pick.title}</h2>
              <div className="row wrap ink2" style={{ gap: 16 }}>
                <SubjectTag id={pick.subjectId} always />
                {pick.due && <span>{pick.due < today ? 'Overdue' : pick.due === today ? 'Due today' : `Due ${parseKey(pick.due).toLocaleDateString(undefined, { weekday: 'long' })}`}</span>}
                <span>Round {Math.min(pick.pomos + 1, Math.max(pick.est, pick.pomos + 1))} of {Math.max(pick.est, pick.pomos + 1)}</span>
              </div>
            </>
          ) : (
            <>
              <h2 className="now-title">Your list is clear</h2>
              <p className="ink2">Add a task, or start a free round on whatever you are studying.</p>
            </>
          )}
          <p className="muted" style={{ margin: '12px 0 18px' }}>{context}{bestNow ? ` ${st.studyTime} is when you said you study best.` : ''}</p>
          <div className="row wrap">
            <button className="btn primary hero" onClick={() => startFocusOn(pick)}><Play size={16} fill="currentColor" />{startLabel}</button>
            {candidates.length > 1 && <button className="btn hero" style={{ fontWeight: 700, fontSize: 14.5 }} onClick={() => setSkip(skip + 1)}>Suggest something else</button>}
            {!pick && <button className="btn hero" style={{ fontWeight: 700, fontSize: 14.5 }} onClick={() => useStore.setState({ quickAdd: true })}>Add a task</button>}
          </div>
        </section>

        <section className="card pad col center" style={{ gap: 16 }}>
          <Ring value={totals.todayMin / goal} size={150} stroke={7}>
            <div><div style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.2 }}>{dur(totals.todayMin)}</div><div className="small muted">of {dur(goal)}</div></div>
          </Ring>
          <p className="ink2">{left > 0 ? `${dur(left)} to go today. You have got this.` : 'Goal reached. Anything more is a bonus.'}</p>
        </section>
      </div>

      <section className="card row wrap" style={{ gap: 20 }} aria-label="Your overview">
        <div className="avatar">{(st.name.trim()[0] ?? 'S').toUpperCase()}</div>
        <div className="grow" style={{ minWidth: 200 }}>
          <h3>{st.name || 'Your overview'}</h3>
          <div className="small muted">{who || 'Add your age, school and level to complete your profile.'}</div>
          {!who && <button className="btn link small" onClick={() => s.go('settings')}>Set up profile</button>}
          {who && st.joined && <div className="small muted">Studying here for {Math.max(1, daysBetween(st.joined, today) + 1)} {daysBetween(st.joined, today) ? 'days' : 'day'}</div>}
        </div>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(118px, 1fr))', gap: 10, flex: '3 1 520px' }}>
          <div className="statbox"><b>{dur(weekMin)}</b><span>focused this week</span></div>
          <div className="statbox"><b>{doneWeek}</b><span>{doneWeek === 1 ? 'task' : 'tasks'} done this week</span></div>
          <div className="statbox"><b>{totals.streak} {totals.streak === 1 ? 'day' : 'days'}</b><span>study streak</span></div>
          <div className="statbox"><b>Level {totals.lvl}</b><span>{totals.need - totals.into} XP to level {totals.lvl + 1}</span></div>
        </div>
      </section>

      <div className="grid fit" style={{ alignItems: 'start' }}>
        <section className="card">
          <div className="card-h"><h3>Coming up</h3><button className="btn link" onClick={() => s.go('timetable')}>Timetable</button></div>
          {evs.length === 0 ? <p className="muted">Nothing else on the timetable today. The rest of the day is yours.</p> : evs.slice(0, 6).map(e => {
            const live = hm(e.start) <= nowMin
            return (
              <div className="item" key={e.id}>
                <span className="ev-time">{e.start}</span>
                <i className="ev-bar" style={{ ['--c' as string]: subject(e.subjectId)?.color }} />
                <div className="grow"><div className="xb truncate">{e.title}</div><div className="small muted truncate">{e.location || `Until ${e.end}`}</div></div>
                <span className={'badge' + (live ? ' acc' : '')}>{live ? 'Now' : `in ${dur(hm(e.start) - nowMin)}`}</span>
              </div>
            )
          })}
        </section>

        <section className="card">
          <div className="card-h"><h3>Due today</h3><button className="btn link" onClick={() => s.go('tasks')}>All tasks</button></div>
          {due.length === 0 ? <p className="muted">All clear for today. Nicely done.</p> : due.slice(0, 7).map(t => <TaskRow key={t.id} t={t} compact />)}
        </section>

        <div className="col gap-l">
          <section className="card">
            <div className="card-h"><h3>Habits</h3><button className="btn link" onClick={() => s.go('habits')}>Manage</button></div>
            {s.habits.length === 0 ? <p className="muted">Small things, every day. Add your first habit.</p> : s.habits.slice(0, 6).map(h => {
              const on = h.log.includes(today), n = streak(new Set(h.log), today)
              return (
                <div className="item" key={h.id} style={{ padding: '7px 0' }}>
                  <Check sq on={on} label={h.name} onChange={() => s.update('habits', h.id, { log: on ? h.log.filter(x => x !== today) : [...h.log, today] })} />
                  <span className="grow truncate">{h.name}</span>
                  <span className="small muted">{n ? `${n} ${n === 1 ? 'day' : 'days'}` : 'Start today'}</span>
                </div>
              )
            })}
          </section>
          <section className="card">
            <div className="card-h"><h3>Goals</h3><button className="btn link" onClick={() => s.go('objectives')}>Open</button></div>
            {goals.length === 0 ? <p className="muted">Set a goal with a deadline and watch it get closer.</p> : goals.map(o => {
              const n = daysBetween(today, o.deadline)
              return (
                <div key={o.id} className="col" style={{ gap: 6, padding: '7px 0' }}>
                  <div className="row between"><b className="xb truncate">{o.title}</b><span className={'small b' + (n <= 7 ? ' bad' : ' ink2')} style={{ whiteSpace: 'nowrap' }}>{n < 0 ? `${-n} days late` : n === 0 ? 'Today' : `${n} ${n === 1 ? 'day' : 'days'} left`}</span></div>
                  <Bar h={5} value={objectiveProgress(o, objectiveMinutes(o, s.sessions))} color={subject(o.subjectId)?.color} />
                </div>
              )
            })}
          </section>
        </div>
      </div>
    </div>
  )
}
