import { useTotals } from '../derive'
import { ACHIEVEMENTS, addDays, dateKey, dur, parseKey, weekStart } from '../lib'
import { useStore } from '../store'
import { Bar, Empty } from '../ui'

export function download(name: string, text: string, type = 'text/plain') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type }))
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

const longestRun = (days: string[]) => {
  let best = 0, run = 0, prev = ''
  for (const d of [...days].sort()) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d }
  return best
}
const hourNote = (h: number) => (h < 8 ? 'You focus best early in the morning' : h < 12 ? 'You focus best in the morning' : h < 14 ? 'You focus best around midday' : h < 18 ? 'You focus best in the afternoon' : h < 22 ? 'You focus best in the evening' : 'You focus best late at night')

export default function Stats() {
  const sessions = useStore(s => s.sessions), subjects = useStore(s => s.subjects), tasks = useStore(s => s.tasks), go = useStore(s => s.go)
  const goal = useStore(s => s.settings.dailyGoalMin)
  const t = useTotals()
  const today = dateKey(), wk = weekStart(today)
  const inWeek = sessions.filter(s => dateKey(s.start) >= wk)
  const weekMin = inWeek.reduce((a, s) => a + s.minutes, 0)
  const byHour = Array.from({ length: 24 }, (_, h) => sessions.filter(s => new Date(s.start).getHours() === h).reduce((a, s) => a + s.minutes, 0))
  const bestHour = byHour.indexOf(Math.max(...byHour))
  const heat = Array.from({ length: 16 * 7 }, (_, i) => addDays(addDays(wk, -7 * 15), i))
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
  const max7 = Math.max(30, ...last7.map(d => t.byDay.get(d) ?? 0))
  const bySubject = subjects.map(s => ({ s, week: inWeek.filter(x => x.subjectId === s.id).reduce((a, x) => a + x.minutes, 0) }))
  const maxWeek = Math.max(60, ...bySubject.map(x => x.week))
  const got = ACHIEVEMENTS.filter(a => a.test(t)).length

  const csv = () => download(`studentify-sessions-${today}.csv`, ['date,start,minutes,subject,task,rating,distractions',
    ...sessions.map(s => [dateKey(s.start), new Date(s.start).toTimeString().slice(0, 5), s.minutes, subjects.find(x => x.id === s.subjectId)?.name ?? '', tasks.find(x => x.id === s.taskId)?.title ?? '', s.rating ?? '', s.distractions ?? 0].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))].join('\n'), 'text/csv')

  const tile = (label: string, value: string, note: string) => (
    <div className="card tile"><div className="small muted">{label}</div><div className="v">{value}</div><div className="small ink2">{note}</div></div>
  )

  if (sessions.length === 0)
    return <div className="card"><Empty title="No focus time recorded yet" hint="Finish one focus round and your progress shows up here: streak, weekly hours, best time of day."><button className="btn primary" onClick={() => go('focus')}>Go to Focus</button></Empty></div>

  return (
    <div className="col gap-l">
      <div className="grid fit-150">
        {tile('Study streak', `${t.streak} ${t.streak === 1 ? 'day' : 'days'}`, `Your longest so far is ${longestRun([...t.byDay.keys()])}`)}
        {tile('This week', dur(weekMin), `of a ${dur(goal * 7)} goal`)}
        {tile('Best hour', `${String(bestHour).padStart(2, '0')}:00`, hourNote(bestHour))}
        {tile(`Level ${t.lvl}`, `${t.into} XP`, `${t.need - t.into} XP to level ${t.lvl + 1}`)}
      </div>

      <div className="card col">
        <div className="card-h">
          <h3>Study streak · last 16 weeks</h3>
          <span className="row gap-s small muted">Less<span className="lg"><i /><i className="l1" /><i className="l2" /><i className="l3" /><i className="l4" /></span>More</span>
        </div>
        <div className="heat-wrap">
          <div className="heat-rows"><span>Mon</span><span /><span>Wed</span><span /><span>Fri</span><span /><span>Sun</span></div>
          <div className="heat" role="img" aria-label={`Daily focus time over the last 16 weeks. Current streak ${t.streak} days.`}>
            {heat.map(d => {
              const m = t.byDay.get(d) ?? 0
              return <i key={d} style={d > today ? { visibility: 'hidden' } : undefined} className={(m >= 180 ? 'l4' : m >= 90 ? 'l3' : m >= 45 ? 'l2' : m > 0 ? 'l1' : '') + (d === today ? ' today' : '')} title={`${parseKey(d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}: ${dur(m)}`} />
            })}
          </div>
        </div>
      </div>

      <div className="grid fit">
        <div className="card">
          <h3>Last seven days</h3>
          <div className="bars" role="img" aria-label={'Focus time, last seven days: ' + last7.map(d => `${d} ${dur(t.byDay.get(d) ?? 0)}`).join(', ')}>
            {last7.map(d => {
              const v = t.byDay.get(d) ?? 0
              return (
                <div key={d} className={'bcol' + (d === today ? ' today' : '')}>
                  <span className="v">{v ? dur(v) : ''}</span>
                  <i style={{ height: `${(v / max7) * 100}%` }} />
                  <span className="d">{parseKey(d).toLocaleDateString(undefined, { weekday: 'short' })}</span>
                </div>
              )
            })}
          </div>
        </div>
        <div className="card col">
          <h3>This week by subject</h3>
          {bySubject.length === 0 ? <p className="muted">Add subjects in Settings to see where your time goes.</p> : bySubject.map(({ s, week }) => (
            <div className="col" style={{ gap: 6 }} key={s.id}>
              <div className="row between"><span>{s.name}</span><span><b>{+(week / 60).toFixed(1)}h</b>{s.weeklyTargetH ? <span className="ink2"> of {s.weeklyTargetH}h</span> : null}</span></div>
              <Bar value={s.weeklyTargetH ? week / 60 / s.weeklyTargetH : week / maxWeek} color={s.color} />
            </div>
          ))}
        </div>
      </div>

      <div className="card col">
        <div className="card-h"><h3>Achievements · {got} of {ACHIEVEMENTS.length}</h3><button className="btn link" onClick={csv}>Export focus history (CSV)</button></div>
        <div className="row wrap gap-s">
          {ACHIEVEMENTS.map(a => <span key={a.name} className={'chip' + (a.test(t) ? ' got' : '')} style={a.test(t) ? undefined : { color: 'var(--ink3)' }} title={a.hint}>{a.name}</span>)}
        </div>
      </div>
    </div>
  )
}
