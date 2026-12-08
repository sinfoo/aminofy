import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, Printer, Trash2, WandSparkles } from 'lucide-react'
import { addDays, dateKey, eventsOn, hm, overlaps, parseKey, planDay, toHM, weekStart } from '../lib'
import { useStore } from '../store'
import type { Ev } from '../types'
import { Field, Modal, Seg, SubjectSelect, formData, useNow } from '../ui'
import { TaskRow } from './Tasks'

const MODES = [['day', 'Day'], ['week', 'Week'], ['month', 'Month']] as const
type Mode = (typeof MODES)[number][0]
const H = 56
const KINDS = { class: 'Class', study: 'Study block', exam: 'Exam', other: 'Other' }
type Draft = Partial<Ev> & { date: string; start: string; end: string }

export default function Timetable() {
  const events = useStore(s => s.events), subjects = useStore(s => s.subjects), tasks = useStore(s => s.tasks), objectives = useStore(s => s.objectives)
  const { dayStart, dayEnd } = useStore(s => s.settings)
  const add = useStore(s => s.add), say = useStore(s => s.say)
  const [mode, setMode] = useState<Mode>('week'), [cursor, setCursor] = useState(dateKey()), [draft, setDraft] = useState<Draft | null>(null)
  const now = useNow(30000)
  const today = dateKey(now)
  const color = useMemo(() => new Map(subjects.map(s => [s.id, s.color])), [subjects])
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => { body.current?.scrollTo({ top: Math.max(0, (new Date().getHours() - dayStart - 1) * H) }) }, [mode, dayStart])

  const days = mode === 'day' ? [cursor] : Array.from({ length: 7 }, (_, i) => addDays(weekStart(cursor), i))
  const move = (dir: number) => {
    if (mode === 'month') { const d = parseKey(cursor); d.setDate(1); d.setMonth(d.getMonth() + dir); setCursor(dateKey(d)) }
    else setCursor(addDays(cursor, dir * (mode === 'week' ? 7 : 1)))
  }
  const label = mode === 'day' ? parseKey(cursor).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })
    : mode === 'month' ? parseKey(cursor).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : `${parseKey(days[0]).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} – ${parseKey(days[6]).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`

  const autoPlan = () => {
    const day = mode === 'day' ? cursor : today
    if (day < today) return say('Pick today or a future day to plan')
    const n = new Date(), nowMin = Math.ceil((n.getHours() * 60 + n.getMinutes()) / 10) * 10
    const blocks = planDay(tasks, eventsOn(events, day), day === today ? Math.max(dayStart * 60, nowMin) : dayStart * 60 + 60, dayEnd * 60)
    if (!blocks.length) return say(tasks.some(t => t.status !== 'done') ? 'No free time left on that day' : 'Add some tasks first, then plan the day')
    const before = events
    blocks.forEach(b => add('events', { title: b.title, subjectId: b.subjectId, date: day, start: b.start, end: b.end, repeat: 'none', kind: 'study', location: '' }))
    say(`${blocks.length} study block${blocks.length > 1 ? 's' : ''} added`, () => useStore.setState({ events: before }))
  }

  const cols = `56px repeat(${days.length}, minmax(0, 1fr))`
  const nowTop = ((new Date(now).getHours() * 60 + new Date(now).getMinutes() - dayStart * 60) / 60) * H

  return (
    <div className="col gap-l">
      <div className="row wrap no-print">
        <button className="icon-btn" onClick={() => move(-1)} aria-label="Previous"><ChevronLeft size={19} /></button>
        <button className="btn sm" onClick={() => setCursor(today)}>Today</button>
        <button className="icon-btn" onClick={() => move(1)} aria-label="Next"><ChevronRight size={19} /></button>
        <h2>{label}</h2>
        <span className="grow" />
        <Seg options={MODES} value={mode} onChange={setMode} label="Range" />
        <button className="btn" onClick={autoPlan} title="Place your open tasks into free time"><WandSparkles size={16} />Plan my day</button>
        <button className="icon-btn" onClick={() => window.print()} aria-label="Print timetable"><Printer size={18} /></button>
        <button className="btn primary" onClick={() => setDraft({ date: mode === 'day' ? cursor : today, start: '09:00', end: '10:00' })}><Plus size={17} />Add event</button>
      </div>

      {mode !== 'month' && (
        <div className="grid" style={{ gridTemplateColumns: mode === 'day' ? 'minmax(0, 2fr) minmax(260px, 1fr)' : '1fr' }}>
          <div className="tt">
            <div className="tt-head" style={{ gridTemplateColumns: cols }}>
              <div />
              {days.map(d => (
                <div key={d} className={d === today ? 'today' : ''}>
                  {parseKey(d).toLocaleDateString(undefined, { weekday: 'short' })}<b>{parseKey(d).getDate()}</b>
                </div>
              ))}
            </div>
            <div className="tt-body" ref={body} style={{ gridTemplateColumns: cols }}>
              <div className="tt-hours">{Array.from({ length: dayEnd - dayStart }, (_, i) => <div key={i}>{toHM((dayStart + i) * 60)}</div>)}</div>
              {days.map(d => {
                const evs = eventsOn(events, d)
                return (
                  <div key={d} className="tt-col" style={{ height: (dayEnd - dayStart) * H }}
                    onClick={e => {
                      if (e.target !== e.currentTarget) return
                      const min = dayStart * 60 + Math.floor(((e.nativeEvent.offsetY / H) * 60) / 30) * 30
                      setDraft({ date: d, start: toHM(min), end: toHM(Math.min(min + 60, 23 * 60 + 59)) })
                    }}>
                    {d === today && nowTop > 0 && nowTop < (dayEnd - dayStart) * H && <div className="tt-now" style={{ top: nowTop }} />}
                    {evs.map((e, i) => {
                      const lane = evs.slice(0, i).filter(o => overlaps(o, e)).length
                      const top = ((hm(e.start) - dayStart * 60) / 60) * H
                      return (
                        <button key={e.id} className={'tt-ev ' + e.kind} title={`${e.title} ${e.start}–${e.end}`}
                          style={{ top: Math.max(0, top), height: Math.max(24, ((hm(e.end) - hm(e.start)) / 60) * H - 2), left: 3 + lane * 16, zIndex: 1 + lane, ['--c' as string]: color.get(e.subjectId ?? '') ?? 'var(--brand)' }}
                          onClick={() => setDraft({ ...e, date: e.repeat === 'weekly' ? e.date : d })}>
                          <b className="truncate">{e.title}</b>
                          <span className="muted">{e.start}–{e.end}{e.location ? ` · ${e.location}` : ''}</span>
                        </button>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          </div>
          {mode === 'day' && (
            <div className="card col no-print">
              <h3>Due this day</h3>
              {tasks.filter(t => t.due === cursor).map(t => <TaskRow key={t.id} t={t} compact />)}
              {objectives.flatMap(o => o.milestones.filter(m => m.due === cursor).map(m => <div key={m.id} className="item"><span className="badge warn">Milestone</span><span className={'grow truncate' + (m.done ? ' strike' : '')}>{m.title}</span></div>))}
              {objectives.filter(o => o.deadline === cursor).map(o => <div key={o.id} className="item"><span className="badge bad">Deadline</span><span className="grow truncate">{o.title}</span></div>)}
              {!tasks.some(t => t.due === cursor) && !objectives.some(o => o.deadline === cursor || o.milestones.some(m => m.due === cursor)) && <p className="small muted">Nothing due. Click an empty slot in the grid to add an event.</p>}
            </div>
          )}
        </div>
      )}

      {mode === 'month' && (
        <div className="month">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <div key={d} className="dow">{d}</div>)}
          {Array.from({ length: 42 }, (_, i) => {
            const first = dateKey(new Date(parseKey(cursor).getFullYear(), parseKey(cursor).getMonth(), 1))
            const d = addDays(weekStart(first), i)
            const evs = eventsOn(events, d), due = tasks.filter(t => t.due === d && t.status !== 'done')
            const goals = [...objectives.filter(o => o.deadline === d).map(o => o.title), ...objectives.flatMap(o => o.milestones.filter(m => m.due === d && !m.done).map(m => m.title))]
            const rows = [
              ...goals.map((t, k) => <span key={'g' + k} className="m-ev goal">{t}</span>),
              ...evs.map(e => <span key={e.id} className="m-ev" style={{ ['--c' as string]: color.get(e.subjectId ?? '') ?? 'var(--brand)' }}>{e.start} {e.title}</span>),
              ...due.map(t => <span key={t.id} className="m-ev due">{t.title}</span>),
            ]
            return (
              <button key={d} className={'cell' + (d === today ? ' today' : '') + (d.slice(0, 7) !== first.slice(0, 7) ? ' out' : '')} onClick={() => { setCursor(d); setMode('day') }} aria-label={`${d}, ${rows.length} items`}>
                <span className="d">{parseKey(d).getDate()}</span>
                {rows.slice(0, 3)}
                {rows.length > 3 && <span className="small muted">+{rows.length - 3} more</span>}
              </button>
            )
          })}
        </div>
      )}

      <EventModal draft={draft} onClose={() => setDraft(null)} />
    </div>
  )
}

function EventModal({ draft, onClose }: { draft: Draft | null; onClose: () => void }) {
  const events = useStore(s => s.events), add = useStore(s => s.add), update = useStore(s => s.update), remove = useStore(s => s.remove), say = useStore(s => s.say)
  const [err, setErr] = useState('')
  useEffect(() => setErr(''), [draft])
  if (!draft) return <Modal open={false} onClose={onClose} title="">{null}</Modal>
  return (
    <Modal open onClose={onClose} title={draft.id ? 'Edit event' : 'New event'}>
      <form key={draft.id ?? draft.date + draft.start} onSubmit={e => {
        const f = formData(e)
        if (hm(f.end) <= hm(f.start)) return setErr('End time must be after the start time.')
        const ev = { title: f.title.trim(), subjectId: f.subjectId || undefined, date: f.date, start: f.start, end: f.end, repeat: f.repeat as Ev['repeat'], kind: f.kind as Ev['kind'], location: f.location.trim() }
        const clash = eventsOn(events, ev.date).find(o => o.id !== draft.id && overlaps(o, ev))
        if (draft.id) update('events', draft.id, ev); else add('events', ev)
        say(clash ? `Saved. Overlaps with “${clash.title}”.` : 'Event saved')
        onClose()
      }}>
        <Field label="Title"><input className="input" name="title" defaultValue={draft.title} required autoFocus maxLength={120} placeholder="Calculus lecture" /></Field>
        <div className="row">
          <Field label="Subject" grow><SubjectSelect value={draft.subjectId} /></Field>
          <Field label="Type" grow><select className="input" name="kind" defaultValue={draft.kind ?? 'class'}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        </div>
        <div className="row">
          <Field label="Date" grow><input className="input" type="date" name="date" defaultValue={draft.date} required /></Field>
          <Field label="Starts" grow><input className="input" type="time" name="start" defaultValue={draft.start} required /></Field>
          <Field label="Ends" grow><input className="input" type="time" name="end" defaultValue={draft.end} required /></Field>
        </div>
        <div className="row">
          <Field label="Repeats" grow><select className="input" name="repeat" defaultValue={draft.repeat ?? 'none'}><option value="none">Does not repeat</option><option value="weekly">Every week</option></select></Field>
          <Field label="Place" grow><input className="input" name="location" defaultValue={draft.location} maxLength={60} placeholder="Room 12" /></Field>
        </div>
        {err && <p className="bad small" role="alert">{err}</p>}
        <footer>
          {draft.id && <button type="button" className="btn danger" style={{ marginRight: 'auto' }} onClick={() => { remove('events', draft.id!, 'Event'); onClose() }}><Trash2 size={15} />Delete</button>}
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary">Save event</button>
        </footer>
      </form>
    </Modal>
  )
}
