import { Download, Medal } from 'lucide-react'
import { useTotals } from '../derive'
import { ACHIEVEMENTS, addDays, dateKey, dur, parseKey, weekStart } from '../lib'
import { useStore } from '../store'
import { Bar } from '../ui'

/** Last 7 days, one hue; today is the only highlighted bar. */
export function WeekBars({ byDay, height = 170 }: { byDay: Map<string, number>; height?: number }) {
  const today = dateKey()
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
  const max = Math.max(30, ...days.map(d => byDay.get(d) ?? 0))
  return (
    <div className="bars" style={{ height }} role="img" aria-label={'Focus minutes, last 7 days: ' + days.map(d => `${d} ${byDay.get(d) ?? 0}`).join(', ')}>
      {days.map(d => {
        const v = byDay.get(d) ?? 0
        return (
          <div key={d} className={'b' + (d === today ? ' today' : '')} title={`${parseKey(d).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}: ${dur(v)}`}>
            <span className="v">{v || ''}</span>
            <i style={{ height: `${(v / max) * 100}%` }} />
            <span>{parseKey(d).toLocaleDateString(undefined, { weekday: 'short' })}</span>
          </div>
        )
      })}
    </div>
  )
}

export function download(name: string, text: string, type = 'text/plain') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type }))
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

export default function Stats() {
  const sessions = useStore(s => s.sessions), subjects = useStore(s => s.subjects), tasks = useStore(s => s.tasks), go = useStore(s => s.go)
  const t = useTotals()
  const today = dateKey(), wk = weekStart(today)
  const weekMin = sessions.filter(s => dateKey(s.start) >= wk).reduce((a, s) => a + s.minutes, 0)
  const doneWeek = tasks.filter(x => x.doneAt && dateKey(x.doneAt) >= wk).length
  const byHour = Array.from({ length: 24 }, (_, h) => sessions.filter(s => new Date(s.start).getHours() === h).reduce((a, s) => a + s.minutes, 0))
  const bestHour = byHour.indexOf(Math.max(...byHour))
  const rated = sessions.filter(s => s.rating)
  const heatStart = addDays(wk, -7 * 15)
  const heat = Array.from({ length: 16 * 7 }, (_, i) => addDays(heatStart, i)).filter(d => d <= today)
  const bySubject = subjects.map(s => ({ s, week: sessions.filter(x => x.subjectId === s.id && dateKey(x.start) >= wk).reduce((a, x) => a + x.minutes, 0), all: sessions.filter(x => x.subjectId === s.id).reduce((a, x) => a + x.minutes, 0) })).sort((a, b) => b.all - a.all)
  const maxAll = Math.max(1, ...bySubject.map(x => x.all))

  const csv = () => download(`studentify-sessions-${today}.csv`, ['date,start,minutes,subject,task,rating,distractions',
    ...sessions.map(s => [dateKey(s.start), new Date(s.start).toTimeString().slice(0, 5), s.minutes, subjects.find(x => x.id === s.subjectId)?.name ?? '', tasks.find(x => x.id === s.taskId)?.title ?? '', s.rating ?? '', s.distractions ?? 0].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))].join('\n'), 'text/csv')

  const kpi = (label: string, value: string, hint: string) => (
    <div className="card kpi"><div className="small muted">{label}</div><div className="num">{value}</div><div className="small muted">{hint}</div></div>
  )

  if (sessions.length === 0)
    return <div className="card empty"><h3>No focus time recorded yet</h3><p>Finish one focus round and your progress shows up here: streak, weekly hours, best time of day.</p><button className="btn primary" onClick={() => go('focus')}>Go to Focus</button></div>

  return (
    <div className="col gap-l">
      <div className="grid g4">
        {kpi('Today', dur(t.todayMin), `${sessions.filter(s => dateKey(s.start) === today).length} rounds`)}
        {kpi('This week', dur(weekMin), `${doneWeek} tasks completed`)}
        {kpi('Streak', `${t.streak} ${t.streak === 1 ? 'day' : 'days'}`, 'days in a row with focus time')}
        {kpi('All time', dur(t.totalMin), `${t.sessions} rounds, ${dur(t.totalMin / t.sessions)} on average`)}
      </div>

      <div className="grid g2">
        <div className="card">
          <div className="row between" style={{ marginBottom: 12 }}><h3>Last 7 days</h3><span className="small muted">minutes of focus</span></div>
          <WeekBars byDay={t.byDay} />
        </div>
        <div className="card col">
          <div className="row between"><h3>Best time of day</h3><span className="small muted">You focus most around <b style={{ color: 'var(--ink)' }}>{bestHour}:00</b></span></div>
          <div className="hours" role="img" aria-label={`Focus minutes by hour of day. Peak at ${bestHour}:00.`}>
            {byHour.map((m, h) => <i key={h} title={`${h}:00 – ${dur(m)}`} style={{ height: `${(m / Math.max(1, byHour[bestHour])) * 100}%`, background: h === bestHour ? 'var(--gold)' : undefined }} />)}
          </div>
          <div className="row between small muted"><span>0:00</span><span>6:00</span><span>12:00</span><span>18:00</span><span>23:00</span></div>
          {rated.length > 0 && <p className="small muted">Average focus rating: <b style={{ color: 'var(--ink)' }}>{(rated.reduce((a, s) => a + s.rating!, 0) / rated.length).toFixed(1)} / 5</b> over {rated.length} rated rounds.</p>}
        </div>
      </div>

      <div className="grid g2">
        <div className="card col">
          <div className="row between"><h3>Last 16 weeks</h3>
            <span className="row gap-s small muted">Less<span className="heat" style={{ gridTemplateRows: '14px' }}><i /><i className="l1" /><i className="l2" /><i className="l3" /><i className="l4" /></span>More</span>
          </div>
          <div className="heat" role="img" aria-label="Daily focus time over the last 16 weeks">
            {heat.map(d => { const m = t.byDay.get(d) ?? 0; return <i key={d} className={m >= 180 ? 'l4' : m >= 90 ? 'l3' : m >= 45 ? 'l2' : m > 0 ? 'l1' : ''} title={`${d}: ${dur(m)}`} /> })}
          </div>
        </div>
        <div className="card col">
          <h3>By subject</h3>
          {bySubject.length === 0 ? <p className="small muted">Add subjects in Settings to see where your time goes.</p> : bySubject.map(({ s, week, all }) => (
            <div className="col gap-s" key={s.id}>
              <div className="row between small"><span className="row gap-s"><i className="dot" style={{ background: s.color }} /><b>{s.name}</b></span>
                <span className="muted">{dur(all)} total{s.weeklyTargetH ? ` · ${dur(week)} of ${s.weeklyTargetH}h this week` : ''}</span></div>
              <Bar value={s.weeklyTargetH ? week / 60 / s.weeklyTargetH : all / maxAll} color={s.color} />
            </div>
          ))}
        </div>
      </div>

      <div className="card col">
        <div className="row between"><h3>Achievements</h3><span className="small muted">Level {t.lvl} · {t.xp} XP</span></div>
        <div className="grid g4">
          {ACHIEVEMENTS.map(a => { const on = a.test(t); return (
            <div key={a.name} className={'medal ' + (on ? 'on' : 'off')}><Medal size={22} /><div><b>{a.name}</b><div className="small muted">{a.hint}</div></div></div>
          ) })}
        </div>
      </div>

      <div><button className="btn" onClick={csv}><Download size={16} />Export focus history as CSV</button></div>
    </div>
  )
}
