import { CalendarDays, Play, Target } from 'lucide-react'
import { useTotals } from '../derive'
import { timerStart } from '../engine'
import { TIPS, dateKey, daysBetween, dur, eventsOn, hm, pad } from '../lib'
import { useStore } from '../store'
import { Bar, Ring, SubjectTag, formData, useNow } from '../ui'
import { HabitBox } from './Habits'
import { objectiveMinutes, objectiveProgress } from './Objectives'
import { WeekBars } from './Stats'
import { TaskRow } from './Tasks'

export default function Dashboard() {
  const s = useStore()
  const totals = useTotals()
  const now = useNow(30000)
  const d = new Date(now), today = dateKey(d), nowMin = d.getHours() * 60 + d.getMinutes()
  const hello = d.getHours() < 5 ? 'Still up' : d.getHours() < 12 ? 'Good morning' : d.getHours() < 18 ? 'Good afternoon' : 'Good evening'
  const tip = TIPS[Math.floor(d.getTime() / 864e5) % TIPS.length]
  const evs = eventsOn(s.events, today).filter(e => hm(e.end) > nowMin)
  const due = s.tasks.filter(t => t.status !== 'done' && t.due && t.due <= today).sort((a, b) => b.priority - a.priority)
  const goals = s.objectives.filter(o => !o.done).sort((a, b) => a.deadline.localeCompare(b.deadline)).slice(0, 4)
  const journal = s.journal.find(j => j.id === today)
  const goal = s.settings.dailyGoalMin

  return (
    <div className="col gap-l">
      <section className="hero">
        <div className="grow col">
          <h1 style={{ fontSize: 32 }}>{hello}{s.settings.name ? `, ${s.settings.name}` : ''}</h1>
          <p>{tip}</p>
          <div className="row" style={{ marginTop: 6 }}>
            <button className="btn primary lg" onClick={() => { s.go('focus'); timerStart() }}><Play size={18} />Start a focus round</button>
            <button className="btn lg" style={{ background: 'rgb(255 255 255 / 0.1)', borderColor: 'transparent', color: '#fff' }} onClick={() => s.go('timetable')}><CalendarDays size={18} />Open timetable</button>
          </div>
        </div>
        <Ring value={goal ? totals.todayMin / goal : 0} size={132} stroke={12} color="var(--gold)">
          <div><div className="num" style={{ fontSize: 26 }}>{dur(totals.todayMin)}</div><div className="small" style={{ color: 'var(--side-ink)' }}>of {dur(goal)} today</div></div>
        </Ring>
      </section>

      <div className="grid g3">
        <div className="card">
          <h3>Next up</h3>
          {evs.length === 0 ? <p className="muted small">Nothing else on the timetable today.</p> : (
            <div className="list">
              {evs.slice(0, 5).map(e => {
                const live = hm(e.start) <= nowMin
                return (
                  <div className="item" key={e.id}>
                    <span className="num">{e.start}</span>
                    <div className="grow"><div className="truncate"><b>{e.title}</b></div><div className="row gap-s"><SubjectTag id={e.subjectId} />{e.location && <span className="tag">{e.location}</span>}</div></div>
                    {live ? <span className="badge ok">Now</span> : <span className="badge">in {dur(hm(e.start) - nowMin)}</span>}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="card col">
          <div className="row between"><h3>Due today</h3><button className="btn ghost sm" onClick={() => s.go('tasks')}>All tasks</button></div>
          {due.length === 0 ? <p className="muted small">No tasks due. Add one with Ctrl+N.</p> : due.slice(0, 5).map(t => <TaskRow key={t.id} t={t} compact />)}
          {due.length > 5 && <span className="small muted">and {due.length - 5} more</span>}
        </div>

        <div className="card col">
          <div className="row between"><h3>Objectives</h3><button className="btn ghost sm" onClick={() => s.go('objectives')}>Open</button></div>
          {goals.length === 0 ? <p className="muted small"><Target size={14} style={{ verticalAlign: -2 }} /> Set an objective with a deadline to see the countdown here.</p> : goals.map(o => {
            const left = daysBetween(today, o.deadline)
            return (
              <div className="col gap-s" key={o.id}>
                <div className="row between"><b className="truncate">{o.title}</b><span className={'badge' + (left < 0 ? ' bad' : left <= 7 ? ' warn' : '')}>{left < 0 ? 'Overdue' : left === 0 ? 'Today' : `${left}d`}</span></div>
                <Bar value={objectiveProgress(o, objectiveMinutes(o, s.sessions))} />
              </div>
            )
          })}
        </div>
      </div>

      <div className="grid g3">
        <div className="card">
          <div className="row between" style={{ marginBottom: 12 }}><h3>Focus this week</h3><span className="small muted">minutes per day</span></div>
          <WeekBars byDay={totals.byDay} height={130} />
        </div>

        <div className="card col">
          <div className="row between"><h3>Habits today</h3><button className="btn ghost sm" onClick={() => s.go('habits')}>Manage</button></div>
          {s.habits.length === 0 ? <p className="muted small">Track one small daily habit, like reviewing flashcards.</p> : s.habits.slice(0, 5).map(h => (
            <div className="row" key={h.id}><span className="grow truncate">{h.name}</span><HabitBox h={h} day={today} /></div>
          ))}
        </div>

        <div className="card">
          <h3>End-of-day review</h3>
          <form key={journal ? 'saved' : 'new'} className="form" onSubmit={e => {
            const f = formData(e), entry = { wins: f.wins, improve: f.improve, mood: +f.mood }
            if (journal) s.update('journal', today, entry); else s.add('journal', { id: today, ...entry })
            s.say('Review saved')
          }}>
            <input className="input" name="wins" defaultValue={journal?.wins} placeholder="What went well today?" maxLength={300} aria-label="What went well" />
            <input className="input" name="improve" defaultValue={journal?.improve} placeholder="What will you do differently tomorrow?" maxLength={300} aria-label="What to change" />
            <div className="row">
              <span className="small muted">Energy</span>
              <input type="range" name="mood" min={1} max={5} defaultValue={journal?.mood ?? 3} className="grow" aria-label="Energy, 1 to 5" />
              <button className="btn sm primary">{journal ? 'Update' : 'Save'}</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
