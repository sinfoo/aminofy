import { useState } from 'react'
import { Check, Flag, ListChecks, Play, Plus, Repeat, Timer, Trash2, X } from 'lucide-react'
import { addQuick } from '../derive'
import { timerStart } from '../engine'
import { addDays, dateKey, niceDate, uid } from '../lib'
import { useStore } from '../store'
import type { Task } from '../types'
import { Empty, Field, Modal, Seg, SubjectSelect, SubjectTag, formData } from '../ui'

const FILTERS = [['today', 'Today'], ['upcoming', 'Upcoming'], ['all', 'All open'], ['done', 'Done']] as const
type Filter = (typeof FILTERS)[number][0]
const LAYOUTS = [['list', 'List'], ['board', 'Board'], ['matrix', 'Matrix']] as const
const PRIO = { 3: 'High', 2: 'Medium', 1: 'Low' }

export function startFocusOn(t: Task) {
  const s = useStore.getState()
  if (!s.timer.running) useStore.setState({ timer: { ...s.timer, taskId: t.id } })
  s.go('focus')
  timerStart()
}

export function TaskRow({ t, onOpen, compact }: { t: Task; onOpen?: () => void; compact?: boolean }) {
  const toggle = useStore(s => s.toggleTask), remove = useStore(s => s.remove)
  const today = dateKey()
  const done = t.status === 'done'
  const sub = t.subtasks.filter(s => s.done).length
  return (
    <div className="task" draggable={!compact} onDragStart={e => e.dataTransfer.setData('text/plain', t.id)}>
      <button className={'check' + (done ? ' on' : '')} role="checkbox" aria-checked={done} aria-label={`Complete ${t.title}`} onClick={() => toggle(t.id)}><Check size={14} strokeWidth={3} /></button>
      <div className="grow">
        <div className={'title truncate' + (done ? ' strike' : '')} onClick={onOpen}>{t.title}</div>
        <div className="meta">
          <SubjectTag id={t.subjectId} />
          {t.due && <span className={'badge' + (!done && t.due < today ? ' bad' : !done && t.due === today ? ' warn' : '')}>{niceDate(t.due)}</span>}
          {!compact && <span className={`tag prio-${t.priority}`}><Flag size={13} />{PRIO[t.priority]}</span>}
          {!compact && <span className="tag" title="Focus rounds done / planned"><Timer size={13} />{t.pomos}/{t.est}</span>}
          {t.subtasks.length > 0 && <span className="tag"><ListChecks size={13} />{sub}/{t.subtasks.length}</span>}
          {t.repeat !== 'none' && <span className="tag"><Repeat size={13} />{t.repeat}</span>}
        </div>
      </div>
      {!done && (
        <div className="acts">
          <button className="icon-btn" title="Focus on this task" aria-label="Focus on this task" onClick={() => startFocusOn(t)}><Play size={16} /></button>
          {!compact && <button className="icon-btn" aria-label="Delete task" onClick={() => remove('tasks', t.id, 'Task')}><Trash2 size={16} /></button>}
        </div>
      )}
    </div>
  )
}

export function TaskModal({ id, onClose }: { id: string | null; onClose: () => void }) {
  const t = useStore(s => s.tasks.find(x => x.id === id)), update = useStore(s => s.update), remove = useStore(s => s.remove)
  if (!t) return <Modal open={false} onClose={onClose} title="">{null}</Modal>
  const setSubs = (subtasks: Task['subtasks']) => update('tasks', t.id, { subtasks })
  return (
    <Modal open onClose={onClose} title="Task" wide>
      <form key={t.id} onSubmit={e => {
        const f = formData(e)
        update('tasks', t.id, { title: f.title.trim() || t.title, subjectId: f.subjectId || undefined, priority: +f.priority as 1 | 2 | 3, due: f.due || undefined, est: Math.max(1, +f.est || 1), notes: f.notes, repeat: f.repeat as Task['repeat'], status: f.status as Task['status'], doneAt: f.status === 'done' ? t.doneAt ?? Date.now() : undefined })
        onClose()
      }}>
        <Field label="Title"><input className="input" name="title" defaultValue={t.title} required maxLength={200} /></Field>
        <div className="row">
          <Field label="Subject" grow><SubjectSelect value={t.subjectId} /></Field>
          <Field label="Due" grow><input className="input" type="date" name="due" defaultValue={t.due} /></Field>
          <Field label="Priority" grow>
            <select className="input" name="priority" defaultValue={t.priority}><option value={3}>High</option><option value={2}>Medium</option><option value={1}>Low</option></select>
          </Field>
        </div>
        <div className="row">
          <Field label="Planned focus rounds" grow><input className="input" type="number" name="est" min={1} max={40} defaultValue={t.est} /></Field>
          <Field label="Repeats" grow>
            <select className="input" name="repeat" defaultValue={t.repeat}><option value="none">Never</option><option value="daily">Every day</option><option value="weekly">Every week</option></select>
          </Field>
          <Field label="Status" grow>
            <select className="input" name="status" defaultValue={t.status}><option value="todo">To do</option><option value="doing">In progress</option><option value="done">Done</option></select>
          </Field>
        </div>
        <Field label="Steps">
          <div className="col gap-s">
            {t.subtasks.map(s => (
              <div className="row" key={s.id}>
                <button type="button" className={'check' + (s.done ? ' on' : '')} role="checkbox" aria-checked={s.done} aria-label={s.title} onClick={() => setSubs(t.subtasks.map(x => (x.id === s.id ? { ...x, done: !x.done } : x)))}><Check size={14} strokeWidth={3} /></button>
                <span className={'grow' + (s.done ? ' strike' : '')} style={{ fontWeight: 400, color: s.done ? undefined : 'var(--ink)', fontSize: 15 }}>{s.title}</span>
                <button type="button" className="icon-btn" aria-label="Remove step" onClick={() => setSubs(t.subtasks.filter(x => x.id !== s.id))}><X size={15} /></button>
              </div>
            ))}
            <input className="input" placeholder="Add a step and press Enter" maxLength={160}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); const v = e.currentTarget.value.trim(); if (v) { setSubs([...t.subtasks, { id: uid(), title: v, done: false }]); e.currentTarget.value = '' } } }} />
          </div>
        </Field>
        <Field label="Notes"><textarea className="input" name="notes" defaultValue={t.notes} /></Field>
        <footer>
          <button type="button" className="btn danger" style={{ marginRight: 'auto' }} onClick={() => { remove('tasks', t.id, 'Task'); onClose() }}><Trash2 size={15} />Delete</button>
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary">Save changes</button>
        </footer>
      </form>
    </Modal>
  )
}

export default function Tasks() {
  const tasks = useStore(s => s.tasks), update = useStore(s => s.update), say = useStore(s => s.say)
  const [filter, setFilter] = useState<Filter>('all'), [layout, setLayout] = useState<(typeof LAYOUTS)[number][0]>('list')
  const [q, setQ] = useState(''), [sort, setSort] = useState('due'), [openId, setOpenId] = useState<string | null>(null), [over, setOver] = useState('')
  const today = dateKey()

  const match = (t: Task) => t.title.toLowerCase().includes(q.toLowerCase())
  const open = tasks.filter(t => t.status !== 'done' && match(t))
  const shown = (filter === 'done' ? tasks.filter(t => t.status === 'done' && match(t))
    : filter === 'today' ? open.filter(t => t.due && t.due <= today)
    : filter === 'upcoming' ? open.filter(t => t.due && t.due > today)
    : open
  ).sort((a, b) =>
    filter === 'done' ? (b.doneAt ?? 0) - (a.doneAt ?? 0)
    : sort === 'priority' ? b.priority - a.priority || (a.due ?? '9').localeCompare(b.due ?? '9')
    : sort === 'created' ? b.createdAt - a.createdAt
    : (a.due ?? '9').localeCompare(b.due ?? '9') || b.priority - a.priority)
  const count = (f: Filter) => f === 'done' ? tasks.filter(t => t.status === 'done').length : f === 'today' ? open.filter(t => t.due && t.due <= today).length : f === 'upcoming' ? open.filter(t => t.due && t.due > today).length : open.length

  const lane = (status: Task['status'], title: string) => (
    <div className={'lane' + (over === status ? ' over' : '')} onDragOver={e => { e.preventDefault(); setOver(status) }} onDragLeave={() => setOver('')}
      onDrop={e => { setOver(''); update('tasks', e.dataTransfer.getData('text/plain'), { status, doneAt: status === 'done' ? Date.now() : undefined }) }}>
      <div className="row between"><h3>{title}</h3><span className="badge">{tasks.filter(t => t.status === status && match(t)).length}</span></div>
      {tasks.filter(t => t.status === status && match(t)).slice(0, 40).map(t => <TaskRow key={t.id} t={t} onOpen={() => setOpenId(t.id)} />)}
    </div>
  )
  const urgent = (t: Task) => !!t.due && t.due <= addDays(today, 2)
  const quad = (title: string, hint: string, list: Task[]) => (
    <div className="card flat col">
      <div><h3>{title}</h3><p className="small muted">{hint}</p></div>
      {list.length === 0 ? <p className="small muted">Nothing here.</p> : list.map(t => <TaskRow key={t.id} t={t} compact onOpen={() => setOpenId(t.id)} />)}
    </div>
  )

  return (
    <div className="col gap-l">
      <form className="row" onSubmit={e => { const f = formData(e); if (addQuick(f.text, filter === 'today' ? today : undefined)) e.currentTarget.reset() }}>
        <input name="text" className="input" placeholder="Add a task. Try: Past paper 2024 #math !high @fri ~3" aria-label="New task" maxLength={240} />
        <button className="btn primary"><Plus size={17} />Add</button>
      </form>

      <div className="row wrap">
        <Seg options={LAYOUTS} value={layout} onChange={setLayout} label="Layout" />
        {layout === 'list' && FILTERS.map(([f, label]) => <button key={f} className={'chip' + (filter === f ? ' on' : '')} onClick={() => setFilter(f)}>{label}<span className="small" style={{ opacity: 0.7 }}>{count(f)}</span></button>)}
        <span className="grow" />
        <input className="input" style={{ width: 200 }} placeholder="Filter by title" value={q} onChange={e => setQ(e.target.value)} aria-label="Filter tasks" />
        {layout === 'list' && filter !== 'done' && (
          <select className="input" style={{ width: 150 }} value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort by"><option value="due">Sort: due date</option><option value="priority">Sort: priority</option><option value="created">Sort: newest</option></select>
        )}
        {layout === 'list' && filter === 'done' && shown.length > 0 && (
          <button className="btn sm danger" onClick={() => { const before = tasks; useStore.setState({ tasks: tasks.filter(t => t.status !== 'done') }); say('Completed tasks cleared', () => useStore.setState({ tasks: before })) }}><Trash2 size={14} />Clear completed</button>
        )}
      </div>

      {layout === 'list' && (shown.length === 0
        ? <Empty icon={<ListChecks />} title={filter === 'done' ? 'Nothing completed yet' : q ? 'No task matches' : 'Nothing to do here'} hint={filter === 'today' ? 'No tasks due today. Pull one in from Upcoming or enjoy the gap.' : 'Type a task above and press Enter.'} />
        : <div className="col gap-s">{shown.map(t => <TaskRow key={t.id} t={t} onOpen={() => setOpenId(t.id)} />)}</div>)}

      {layout === 'board' && <div className="board">{lane('todo', 'To do')}{lane('doing', 'In progress')}{lane('done', 'Done')}</div>}

      {layout === 'matrix' && (
        <div className="matrix">
          {quad('Do now', 'High priority, due within two days', open.filter(t => t.priority === 3 && urgent(t)))}
          {quad('Schedule', 'High priority, not urgent', open.filter(t => t.priority === 3 && !urgent(t)))}
          {quad('Keep it short', 'Due soon, lower priority', open.filter(t => t.priority < 3 && urgent(t)))}
          {quad('Later or drop', 'Neither urgent nor important', open.filter(t => t.priority < 3 && !urgent(t)))}
        </div>
      )}

      <TaskModal id={openId} onClose={() => setOpenId(null)} />
    </div>
  )
}
