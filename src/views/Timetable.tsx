import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, Printer, Sparkles, Trash2 } from 'lucide-react'
import { addDays, dateKey, eventsOn, hm, overlaps, pad, parseKey, planDay, toHM, weekStart } from '../lib'
import { useStore } from '../store'
import type { Ev } from '../types'
import { Field, Modal, Seg, SubjectSelect, formData, useNow } from '../ui'
import { TaskRow } from './Tasks'

const MODES = [['day', 'Day'], ['week', 'Week'], ['month', 'Month']] as const
type Mode = (typeof MODES)[number][0]
const ROW = 48 // px per grid row: one hour zoomed out, 30 minutes zoomed in
const ZOOMS = [['1', '1 hour'], ['2', '30 min']] as const
const KINDS = { class: 'Class', study: 'Study block', exam: 'Exam', other: 'Other' }
type Draft = Partial<Ev> & { date: string; start: string; end: string }
const dm = (k: string, o: Intl.DateTimeFormatOptions) => parseKey(k).toLocaleDateString(undefined, o)

export default function Timetable() {
  const events = useStore(s => s.events), subjects = useStore(s => s.subjects), tasks = useStore(s => s.tasks), objectives = useStore(s => s.objectives)
  const { dayStart, dayEnd } = useStore(s => s.settings)
  const add = useStore(s => s.add), update = useStore(s => s.update), say = useStore(s => s.say)
  const [mode, setMode] = useState<Mode>('week'), [cursor, setCursor] = useState(dateKey()), [draft, setDraft] = useState<Draft | null>(null)
  const [zoom, setZoom] = useState<'1' | '2'>('1'), [drag, setDrag] = useState<Pick<Ev, 'id' | 'date' | 'start' | 'end'> | null>(null)
  const H = ROW * +zoom, step = 60 / +zoom, dragged = useRef(false)
  const now = useNow(30000)
  const today = dateKey(now)
  const color = useMemo(() => new Map(subjects.map(s => [s.id, s.color])), [subjects])
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => { body.current?.scrollTo({ top: Math.max(0, (new Date().getHours() - dayStart - 2) * H) }) }, [mode, dayStart, H])

  const days = mode === 'day' ? [cursor] : Array.from({ length: 7 }, (_, i) => addDays(weekStart(cursor), i))
  const move = (dir: number) => {
    if (mode === 'month') { const d = parseKey(cursor); d.setDate(1); d.setMonth(d.getMonth() + dir); setCursor(dateKey(d)) }
    else setCursor(addDays(cursor, dir * (mode === 'week' ? 7 : 1)))
  }
  const sameMonth = days[0].slice(0, 7) === days[days.length - 1].slice(0, 7)
  const label = mode === 'day' ? dm(cursor, { weekday: 'long', day: 'numeric', month: 'long' })
    : mode === 'month' ? dm(cursor, { month: 'long', year: 'numeric' })
    : `${parseKey(days[0]).getDate()}${sameMonth ? '' : ' ' + dm(days[0], { month: 'long' })} – ${parseKey(days[6]).getDate()} ${dm(days[6], { month: 'long' })}`

  const autoPlan = () => {
    const day = mode === 'day' ? cursor : today
    if (day < today) return say('Pick today or a future day to plan')
    const n = new Date(), nowMin = Math.ceil((n.getHours() * 60 + n.getMinutes()) / 10) * 10
    const blocks = planDay(tasks, eventsOn(events, day), day === today ? Math.max(dayStart * 60, nowMin) : dayStart * 60 + 60, dayEnd * 60)
    if (!blocks.length) return say(tasks.some(t => t.status !== 'done') ? 'No free time left on that day' : 'Add some tasks first, then plan the day')
    const before = events
    blocks.forEach(b => add('events', { title: b.title, subjectId: b.subjectId, date: day, start: b.start, end: b.end, repeat: 'none', kind: 'study', location: '', taskId: b.taskId, planned: true }))
    say(`${blocks.length} study block${blocks.length > 1 ? 's' : ''} added to ${day === today ? 'today' : 'that day'}`, () => useStore.setState({ events: before }))
  }

  /** Drag a block to another time or day. Snaps to half a grid row; a plain click still opens the editor. */
  const startDrag = (p: React.PointerEvent, ev: Ev, col: string) => {
    dragged.current = false
    if (p.button) return
    const x = p.clientX, y = p.clientY, scroll = body.current?.scrollTop ?? 0, len = hm(ev.end) - hm(ev.start), snap = step / 2
    let to: typeof drag = null, over = col
    const moveTo = (m: PointerEvent) => {
      if (!to && Math.hypot(m.clientX - x, m.clientY - y) < 5) return
      const dy = m.clientY - y + (body.current?.scrollTop ?? 0) - scroll
      const start = Math.max(dayStart * 60, Math.min(dayEnd * 60 - len, hm(ev.start) + Math.round(((dy / H) * 60) / snap) * snap))
      over = document.elementsFromPoint(m.clientX, m.clientY).find((n): n is HTMLElement => n instanceof HTMLElement && !!n.dataset.date)?.dataset.date ?? over
      setDrag(to = { id: ev.id, date: addDays(ev.date, days.indexOf(over) - days.indexOf(col)), start: toHM(start), end: toHM(start + len) })
    }
    const drop = () => {
      window.removeEventListener('pointermove', moveTo); window.removeEventListener('pointerup', drop); window.removeEventListener('pointercancel', drop)
      setDrag(null)
      if (!to) return
      dragged.current = true
      if (to.date === ev.date && to.start === ev.start) return
      const before = events
      update('events', ev.id, { date: to.date, start: to.start, end: to.end })
      say(`Moved to ${dm(over, { weekday: 'long' })}, ${to.start}${ev.repeat === 'weekly' ? ', every week' : ''}`, () => useStore.setState({ events: before }))
    }
    window.addEventListener('pointermove', moveTo); window.addEventListener('pointerup', drop); window.addEventListener('pointercancel', drop)
  }
  const shown = drag ? events.map(e => (e.id === drag.id ? { ...e, ...drag } : e)) : events

  const cols = `48px repeat(${days.length}, minmax(0, 1fr))`
  const nowTop = ((new Date(now).getHours() * 60 + new Date(now).getMinutes() - dayStart * 60) / 60) * H
  const total = (dayEnd - dayStart) * H

  return (
    <div className="col gap-l">
      <div className="row wrap no-print">
        <h2>{label}</h2>
        <button className="icon-btn" onClick={() => move(-1)} aria-label="Previous"><ChevronLeft size={18} /></button>
        <button className="btn sm" onClick={() => setCursor(today)}>Today</button>
        <button className="icon-btn" onClick={() => move(1)} aria-label="Next"><ChevronRight size={18} /></button>
        <span className="grow" />
        {mode !== 'month' && <Seg options={ZOOMS} value={zoom} onChange={setZoom} label="Grid size" />}
        <Seg options={MODES} value={mode} onChange={setMode} label="Range" />
        <button className="btn primary" onClick={() => setDraft({ date: mode === 'day' ? cursor : today, start: '09:00', end: '10:00' })}><Plus size={16} />Add to timetable</button>
        <button className="btn soft" onClick={autoPlan} title="Place your open tasks into free time"><Sparkles size={16} />Plan my day</button>
        <button className="icon-btn" onClick={() => window.print()} aria-label="Print timetable"><Printer size={17} /></button>
      </div>

      {mode !== 'month' && (
        <div className="panes">
          <div className="card tt p3">
            <div className="tt-in" style={mode === 'day' ? { minWidth: 0 } : undefined}>
              <div className="tt-head" style={{ gridTemplateColumns: cols }}>
                <div />
                {days.map(d => <div key={d} className={d === today ? 'today' : ''}>{dm(d, { weekday: 'short' })}<b>{parseKey(d).getDate()}</b></div>)}
              </div>
              <div className="tt-body" ref={body} style={{ gridTemplateColumns: cols }}>
                <div className="tt-hours">{Array.from({ length: (dayEnd - dayStart) * +zoom }, (_, i) => <div key={i}>{toHM(dayStart * 60 + i * step)}</div>)}</div>
                {days.map(d => {
                  const evs = eventsOn(shown, d)
                  return (
                    <div key={d} className="tt-col" data-date={d} style={{ height: total }}
                      onClick={e => {
                        if (e.target !== e.currentTarget) return
                        const min = dayStart * 60 + Math.floor(((e.nativeEvent.offsetY / H) * 60) / step) * step
                        setDraft({ date: d, start: toHM(min), end: toHM(Math.min(min + 60, dayEnd * 60, 23 * 60 + 59)) })
                      }}>
                      {d === today && nowTop > 0 && nowTop < total && <div className="tt-now" style={{ top: nowTop }} />}
                      {evs.map((e, i) => {
                        const lane = evs.slice(0, i).filter(o => overlaps(o, e)).length
                        const top = ((hm(e.start) - dayStart * 60) / 60) * H, h = Math.max(22, ((hm(e.end) - hm(e.start)) / 60) * H - 2)
                        return (
                          <button key={e.id} className={'tt-ev ' + (e.planned ? 'planned' : e.kind) + (drag?.id === e.id ? ' dragging' : '')} title={`${e.title} ${e.start} – ${e.end}. Drag to move.`}
                            onPointerDown={p => startDrag(p, events.find(o => o.id === e.id)!, d)}
                            style={{ top: Math.max(0, top), height: h, left: 3 + lane * 16, zIndex: 1 + lane, ['--c' as string]: color.get(e.subjectId ?? '') ?? '#5B6470' }}
                            onClick={() => { if (dragged.current) return void (dragged.current = false); setDraft({ ...e, date: e.repeat === 'weekly' ? e.date : d }) }}>
                            <b className="truncate">{e.title}</b>
                            {h > 34 && <span>{e.start} – {e.end}</span>}
                            {h > 54 && e.location && <span><br />{e.location}</span>}
                          </button>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
          {mode === 'day' && (
            <div className="card p2 no-print">
              <h3>Due this day</h3>
              {tasks.filter(t => t.due === cursor).map(t => <TaskRow key={t.id} t={t} compact />)}
              {objectives.flatMap(o => o.milestones.filter(m => m.due === cursor).map(m => <div key={m.id} className="item"><span className="badge">Milestone</span><span className={'grow truncate' + (m.done ? ' strike' : '')}>{m.title}</span></div>))}
              {objectives.filter(o => o.deadline === cursor).map(o => <div key={o.id} className="item"><span className="badge acc">Goal deadline</span><span className="grow truncate">{o.title}</span></div>)}
              {!tasks.some(t => t.due === cursor) && !objectives.some(o => o.deadline === cursor || o.milestones.some(m => m.due === cursor)) && <p className="muted">Nothing due. Click an empty slot in the grid to add something, or drag a block to move it.</p>}
            </div>
          )}
        </div>
      )}

      {mode === 'month' && (
        <div className="card month">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <div key={d} className="dow">{d}</div>)}
          {Array.from({ length: 42 }, (_, i) => {
            const first = dateKey(new Date(parseKey(cursor).getFullYear(), parseKey(cursor).getMonth(), 1))
            const d = addDays(weekStart(first), i)
            const evs = eventsOn(events, d)
            const due = tasks.filter(t => t.due === d && t.status !== 'done').length + objectives.filter(o => !o.done && o.deadline === d).length + objectives.reduce((a, o) => a + o.milestones.filter(m => m.due === d && !m.done).length, 0)
            return (
              <button key={d} className={'cell' + (d === today ? ' today' : '') + (d.slice(0, 7) !== first.slice(0, 7) ? ' out' : '')} onClick={() => { setCursor(d); setMode('day') }} aria-label={`${d}: ${evs.length} on the timetable, ${due} due`}>
                <span className="d">{parseKey(d).getDate()}</span>
                <span className="dots">{evs.slice(0, 8).map(e => <i key={e.id} style={{ background: color.get(e.subjectId ?? '') ?? '#5B6470' }} />)}</span>
                {due > 0 && <span className="small acc b">{due} due</span>}
              </button>
            )
          })}
        </div>
      )}

      <div className="row wrap small ink2" style={{ gap: 16 }}>
        {subjects.map(s => <span key={s.id} className="row gap-s"><i className="dot" style={{ background: s.color }} />{s.name}</span>)}
        <span className="row gap-s"><i className="dash" />Planned study block</span>
      </div>

      <AddDialog draft={draft} onClose={() => setDraft(null)} />
    </div>
  )
}

/** Add to timetable: schedule an existing task, or name something new (and optionally make it a task too). */
function AddDialog({ draft, onClose }: { draft: Draft | null; onClose: () => void }) {
  const events = useStore(s => s.events), tasks = useStore(s => s.tasks), add = useStore(s => s.add), update = useStore(s => s.update), remove = useStore(s => s.remove), say = useStore(s => s.say)
  const { dayStart, dayEnd } = useStore(s => s.settings)
  const [taskId, setTaskId] = useState(''), [title, setTitle] = useState(''), [subjectId, setSubjectId] = useState<string | undefined>()
  useEffect(() => { setTaskId(draft?.taskId ?? ''); setTitle(draft?.title ?? ''); setSubjectId(draft?.subjectId) }, [draft])
  if (!draft) return <Modal open={false} onClose={onClose} title="">{null}</Modal>
  const open = tasks.filter(t => t.status !== 'done' || t.id === draft.taskId)
  const chooseTask = (id: string) => { setTaskId(id); const t = tasks.find(x => x.id === id); if (t) { setTitle(t.title); setSubjectId(t.subjectId) } }
  return (
    <Modal open onClose={onClose} title={draft.id ? 'Edit timetable entry' : 'Add to timetable'}>
      <form key={draft.id ?? draft.date + draft.start} onSubmit={e => {
        const f = formData(e), name = title.trim()
        if (!name) return say('Give it a title, or pick a task')
        if (hm(f.end) <= hm(f.start) || hm(f.start) < dayStart * 60 || hm(f.end) > dayEnd * 60) return say(`It needs to end after it starts, between ${pad(dayStart)}:00 and ${pad(dayEnd)}:00`)
        let linked = taskId || undefined
        const makeTask = !draft.id && !linked && f.asTask === 'on'
        if (makeTask) linked = add('tasks', { title: name, subjectId, priority: 2, due: f.date, est: Math.max(1, Math.round((hm(f.end) - hm(f.start)) / 30)), pomos: 0, status: 'todo', subtasks: [], notes: '', repeat: 'none', createdAt: Date.now() })
        const ev = { title: name, subjectId, date: f.date, start: f.start, end: f.end, repeat: f.repeat as Ev['repeat'], kind: (taskId && !draft.id ? 'study' : f.kind) as Ev['kind'], location: f.location.trim(), taskId: linked }
        const clash = eventsOn(events, ev.date).find(o => o.id !== draft.id && overlaps(o, ev))
        if (draft.id) update('events', draft.id, ev); else add('events', ev)
        say(clash ? `Saved. It overlaps with “${clash.title}”.` : draft.id ? 'Timetable updated' : makeTask ? 'New task created and added to your timetable' : 'Added to your timetable')
        onClose()
      }}>
        {!draft.id && (
          <Field label="Existing task">
            <select className="input" value={taskId} onChange={e => chooseTask(e.target.value)}>
              <option value="">None. Create something new</option>
              {open.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
          </Field>
        )}
        <Field label="Name"><input className="input" value={title} onChange={e => setTitle(e.target.value)} autoFocus maxLength={120} placeholder="Name your new task or event" /></Field>
        {!draft.id && !taskId && <label className="row gap-s small ink2"><input type="checkbox" name="asTask" defaultChecked />Also create it as a new task, due that day</label>}
        <div className="row">
          <Field label="Day" grow><input className="input" type="date" name="date" defaultValue={draft.date} required /></Field>
          <Field label="Subject" grow><SubjectSelect value={subjectId} onChange={setSubjectId} /></Field>
        </div>
        <div className="row">
          <Field label="Starts" grow><input className="input" type="time" name="start" step={900} defaultValue={draft.start} required /></Field>
          <Field label="Ends" grow><input className="input" type="time" name="end" step={900} defaultValue={draft.end} required /></Field>
          <Field label="Place (optional)" grow><input className="input" name="location" defaultValue={draft.location} maxLength={60} placeholder="Room 12" /></Field>
        </div>
        <div className="row">
          <Field label="Type" grow><select className="input" name="kind" defaultValue={draft.kind ?? 'class'}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Repeats" grow><select className="input" name="repeat" defaultValue={draft.repeat ?? 'none'}><option value="none">Does not repeat</option><option value="weekly">Every week</option></select></Field>
        </div>
        <footer>
          {draft.id && <button type="button" className="btn danger" style={{ marginRight: 'auto' }} onClick={() => { remove('events', draft.id!, 'Timetable entry'); onClose() }}><Trash2 size={15} />Delete</button>}
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary">{draft.id ? 'Save' : 'Add to timetable'}</button>
        </footer>
      </form>
    </Modal>
  )
}
