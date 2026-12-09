import { useState } from 'react'
import { addDays, dateKey, dur, parseKey, weekStart } from '../lib'
import { useStore } from '../store'
import { Field, Seg, formData } from '../ui'

const TABS = [['week', 'This week'], ['today', 'Today']] as const

export default function Review() {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('week')
  return (
    <div><div className="col gap-l" style={{ maxWidth: 820 }}>
      <Seg options={TABS} value={tab} onChange={setTab} label="Review" />
      {tab === 'week' ? <Week /> : <Today />}
    </div></div>
  )
}

function Week() {
  const s = useStore()
  const today = dateKey(), wk = weekStart(today), prev = addDays(wk, -7)
  const inWeek = s.sessions.filter(x => dateKey(x.start) >= wk)
  const lastWeek = s.sessions.filter(x => dateKey(x.start) >= prev && dateKey(x.start) < wk)
  const sum = (l: typeof inWeek) => l.reduce((a, x) => a + x.minutes, 0)
  const min = sum(inWeek), before = sum(lastWeek), days = new Set(inWeek.map(x => dateKey(x.start))).size
  const diff = min - before
  const rated = inWeek.filter(x => x.rating)
  const habitChecks = s.habits.reduce((a, h) => a + h.log.filter(d => d >= wk && d <= today).length, 0)
  const targets = s.subjects.filter(x => x.weeklyTargetH > 0).map(x => ({ x, h: sum(inWeek.filter(k => k.subjectId === x.id)) / 60 }))
  const saved = s.weeklyReviews.find(r => r.id === wk)
  const open = s.tasks.filter(t => t.status !== 'done')
  const [picks, setPicks] = useState<string[]>(() => (saved?.picks ?? []).filter(id => open.some(t => t.id === id)))
  const toggle = (id: string) => setPicks(p => (p.includes(id) ? p.filter(x => x !== id) : p.length < 3 ? [...p, id] : p))
  const box = (v: string | number, label: string) => <div className="statbox"><b>{v}</b><span>{label}</span></div>

  return (
    <>
      <section className="card pad col" style={{ gap: 16 }}>
        <div>
          <div className="eyebrow">Week of {parseKey(wk).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}</div>
          <h2 style={{ fontSize: 24, marginTop: 4 }}>
            {min === 0 ? 'No focus time yet this week. One round is enough to start.'
              : `You focused for ${dur(min)} across ${days} ${days === 1 ? 'day' : 'days'}${before ? `, ${dur(Math.abs(diff))} ${diff >= 0 ? 'more' : 'less'} than last week` : ''}.`}
          </h2>
        </div>
        <div className="grid fit-150" style={{ gap: 10 }}>
          {box(s.tasks.filter(t => t.doneAt && dateKey(t.doneAt) >= wk).length, 'tasks completed')}
          {box(inWeek.length, 'focus rounds')}
          {box(rated.length ? (rated.reduce((a, x) => a + x.rating!, 0) / rated.length).toFixed(1) : '–', 'average focus rating')}
          {box(habitChecks, 'habit check-ins')}
        </div>
        {targets.length > 0 && (
          <div className="col gap-s">
            <div className="eyebrow">Subject targets</div>
            {targets.map(({ x, h }) => {
              const gap = x.weeklyTargetH - h
              return (
                <div className="row" key={x.id}>
                  <i className="dot" style={{ background: x.color }} /><span className="grow">{x.name}</span>
                  <span className="ink2">{+h.toFixed(1)} of {x.weeklyTargetH} h</span>
                  <b className={gap > 1.5 ? 'bad' : gap <= 0 ? 'ok' : ''} style={{ minWidth: 110, textAlign: 'right' }}>{gap <= 0 ? 'Target reached' : gap <= 1.5 ? 'On track' : `${+gap.toFixed(1)} h behind`}</b>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <form className="card pad form" key={wk + (saved ? 's' : '')} style={{ gap: 16 }} onSubmit={e => {
        const f = formData(e), review = { well: f.well.trim(), block: f.block.trim(), change: f.change.trim(), picks }
        if (saved) s.update('weeklyReviews', wk, review); else s.add('weeklyReviews', { id: wk, ...review })
        s.say('Weekly review saved. See you next Sunday.')
      }}>
        <Field label="What went well?"><textarea className="input" name="well" defaultValue={saved?.well} maxLength={1000} /></Field>
        <Field label="What got in the way?"><textarea className="input" name="block" defaultValue={saved?.block} maxLength={1000} /></Field>
        <Field label="One thing to change next week"><textarea className="input" name="change" defaultValue={saved?.change} maxLength={1000} /></Field>
        <div className="col gap-s">
          <div className="row between"><span className="small b ink2">Next week’s top three</span><span className="small muted">{picks.length} of 3 chosen</span></div>
          {open.length === 0 ? <p className="small muted">No open tasks to choose from.</p> : (
            <div className="row wrap gap-s">
              {open.slice(0, 24).map(t => <button type="button" key={t.id} className={'chip' + (picks.includes(t.id) ? ' on' : '')} aria-pressed={picks.includes(t.id)} onClick={() => toggle(t.id)}>{t.title}</button>)}
            </div>
          )}
        </div>
        <div><button className="btn primary">Save weekly review</button></div>
      </form>
    </>
  )
}

function Today() {
  const s = useStore()
  const today = dateKey()
  const j = s.journal.find(x => x.id === today)
  const [mood, setMood] = useState(j?.mood ?? 0)
  return (
    <form className="card pad form" style={{ gap: 16 }} onSubmit={e => {
      const f = formData(e), entry = { wins: f.wins.trim(), improve: f.improve.trim(), mood: mood || 3 }
      if (j) s.update('journal', today, entry); else s.add('journal', { id: today, ...entry })
      s.say('Check-in saved. Rest well.')
    }}>
      <h2>Two lines before you close the day</h2>
      <Field label="What went well today?"><textarea className="input" name="wins" defaultValue={j?.wins} maxLength={600} /></Field>
      <Field label="What will you do differently tomorrow?"><textarea className="input" name="improve" defaultValue={j?.improve} maxLength={600} /></Field>
      <Field label="Energy">
        <div className="row gap-s" role="radiogroup" aria-label="Energy, 1 to 5">
          {[1, 2, 3, 4, 5].map(n => <button type="button" key={n} role="radio" aria-checked={mood === n} className={'chip num' + (mood === n ? ' on' : '')} onClick={() => setMood(n)}>{n}</button>)}
        </div>
      </Field>
      <div><button className="btn primary">Save check-in</button></div>
    </form>
  )
}
