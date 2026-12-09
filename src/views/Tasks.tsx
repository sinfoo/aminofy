import { useState } from 'react'
import { ListChecks, Play, Plus, Trash2, X } from 'lucide-react'
import { addQuick } from '../derive'
import { timerStart } from '../engine'
import { addDays, dateKey, niceDate, uid } from '../lib'
import { useStore } from '../store'
import type { Task } from '../types'
import { Check, Empty, Seg, SubjectSelect, SubjectTag, formData } from '../ui'

const FILTERS = [['today', 'Today'], ['upcoming', 'Upcoming'], ['all', 'All open'], ['done', 'Done']] as const
type Filter = (typeof FILTERS)[number][0]
const LAYOUTS = [['list', 'List'], ['board', 'Board'], ['matrix', 'Matrix']] as const
const PRIO = { 3: 'High', 2: 'Medium', 1: 'Low' }

/** Start a round on this task and open the full-screen timer. */
export function startFocusOn(t?: Task) {
  const s = useStore.getState()
  if (t && !s.timer.running) useStore.setState({ timer: { ...s.timer, taskId: t.id } })
  timerStart()
  useStore.setState({ fullscreen: true })
}

export const dueLabel = (t: Task, today = dateKey()) => {
  if (!t.due) return null
  const open = t.status !== 'done'
  return <span className={open && t.due < today ? 'bad b' : open && t.due === today ? 'acc b' : ''}>{open && t.due < today ? 'Overdue' : niceDate(t.due, today)}</span>
}

export function TaskRow({ t, onOpen, sel, compact }: { t: Task; onOpen?: () => void; sel?: boolean; compact?: boolean }) {
  const toggle = useStore(s => s.toggleTask)
  const done = t.status === 'done'
  const steps = t.subtasks.filter(s => s.done).length
  return (
    <div className={'trow' + (sel ? ' sel' : '')} draggable={!compact} onDragStart={e => e.dataTransfer.setData('text/plain', t.id)} onClick={onOpen}>
      <Check on={done} onChange={() => toggle(t.id)} label={`Complete ${t.title}`} />
      <div className="grow">
        <div className={'t truncate' + (done ? ' strike' : '')}>{t.title}</div>
        <div className="meta">
          <SubjectTag id={t.subjectId} always />
          {dueLabel(t)}
          {!compact && <span>{PRIO[t.priority]} priority</span>}
          {!compact && <span>{t.pomos} of {t.est} rounds</span>}
          {!compact && t.subtasks.length > 0 && <span>{steps} of {t.subtasks.length} steps</span>}
          {!compact && t.repeat !== 'none' && <span>Repeats {t.repeat}</span>}
        </div>
      </div>
      {!done && <button className="play" title="Start a focus round on this task" aria-label={`Focus on ${t.title}`} onClick={e => { e.stopPropagation(); startFocusOn(t) }}><Play size={13} fill="currentColor" /></button>}
    </div>
  )
}

function Detail({ id, onClose }: { id: string; onClose: () => void }) {
  const t = useStore(s => s.tasks.find(x => x.id === id)), update = useStore(s => s.update), remove = useStore(s => s.remove)
  if (!t) return null
  const up = (patch: Partial<Task>) => update('tasks', t.id, patch)
  const setSubs = (subtasks: Task['subtasks']) => up({ subtasks })
  return (
    <aside className="card col p2" style={{ gap: 16 }} aria-label="Task details">
      <div className="row top-al">
        <input className="note-title grow" style={{ fontSize: 18 }} value={t.title} maxLength={200} aria-label="Task title" onChange={e => up({ title: e.target.value })} />
        <button className="icon-btn" onClick={onClose} aria-label="Close details"><X size={17} /></button>
      </div>
      <div className="dl">
        <span>Subject</span><SubjectSelect value={t.subjectId} onChange={v => up({ subjectId: v })} />
        <span>Due</span><input className="input" type="date" value={t.due ?? ''} aria-label="Due" onChange={e => up({ due: e.target.value || undefined })} />
        <span>Priority</span>
        <select className="input" value={t.priority} aria-label="Priority" onChange={e => up({ priority: +e.target.value as 1 | 2 | 3 })}><option value={3}>High</option><option value={2}>Medium</option><option value={1}>Low</option></select>
        <span>Focus rounds</span>
        <div className="row"><b>{t.pomos} of</b><input className="input" style={{ width: 76 }} type="number" min={1} max={40} value={t.est} aria-label="Planned focus rounds" onChange={e => up({ est: Math.min(40, Math.max(1, Math.round(+e.target.value) || 1)) })} /></div>
        <span>Repeats</span>
        <select className="input" value={t.repeat} aria-label="Repeats" onChange={e => up({ repeat: e.target.value as Task['repeat'] })}><option value="none">Never</option><option value="daily">Every day</option><option value="weekly">Every week</option></select>
        <span>Status</span>
        <select className="input" value={t.status} aria-label="Status" onChange={e => { const status = e.target.value as Task['status']; up({ status, doneAt: status === 'done' ? t.doneAt ?? Date.now() : undefined }) }}><option value="todo">To do</option><option value="doing">In progress</option><option value="done">Done</option></select>
      </div>
      <div className="col gap-s">
        <div className="eyebrow">Steps</div>
        {t.subtasks.map(s => (
          <div className="row" key={s.id}>
            <Check sq on={s.done} label={s.title} onChange={() => setSubs(t.subtasks.map(x => (x.id === s.id ? { ...x, done: !x.done } : x)))} />
            <span className={'grow' + (s.done ? ' strike' : '')}>{s.title}</span>
            <button className="icon-btn" aria-label="Remove step" onClick={() => setSubs(t.subtasks.filter(x => x.id !== s.id))}><X size={15} /></button>
          </div>
        ))}
        <input className="input" placeholder="Add a step and press Enter" maxLength={160} aria-label="New step"
          onKeyDown={e => { if (e.key === 'Enter') { const v = e.currentTarget.value.trim(); if (v) { setSubs([...t.subtasks, { id: uid(), title: v, done: false }]); e.currentTarget.value = '' } } }} />
      </div>
      <div className="col gap-s">
        <div className="eyebrow">Notes</div>
        <textarea className="input" value={t.notes} placeholder="Anything worth remembering about this task" onChange={e => up({ notes: e.target.value })} aria-label="Notes" />
      </div>
      <div className="row between">
        <button className="btn primary" onClick={() => startFocusOn(t)} disabled={t.status === 'done'}><Play size={15} />Start focus</button>
        <button className="btn link danger" onClick={() => { remove('tasks', t.id, 'Task'); onClose() }}>Delete</button>
      </div>
    </aside>
  )
}

export default function Tasks() {
  const tasks = useStore(s => s.tasks), update = useStore(s => s.update), say = useStore(s => s.say)
  const [filter, setFilter] = useState<Filter>('today'), [layout, setLayout] = useState<(typeof LAYOUTS)[number][0]>('list')
  const [q, setQ] = useState(''), [sort, setSort] = useState('due'), [openId, setOpenId] = useState<string | null>(null), [over, setOver] = useState('')
  const today = dateKey()

  const match = (t: Task) => t.title.toLowerCase().includes(q.toLowerCase())
  const open = tasks.filter(t => t.status !== 'done' && match(t))
  const lists: Record<Filter, Task[]> = {
    today: open.filter(t => t.due && t.due <= today),
    upcoming: open.filter(t => t.due && t.due > today),
    all: open,
    done: tasks.filter(t => t.status === 'done' && match(t)),
  }
  const shown = [...lists[filter]].sort((a, b) =>
    filter === 'done' ? (b.doneAt ?? 0) - (a.doneAt ?? 0)
    : sort === 'priority' ? b.priority - a.priority || (a.due ?? '9').localeCompare(b.due ?? '9')
    : sort === 'created' ? b.createdAt - a.createdAt
    : (a.due ?? '9').localeCompare(b.due ?? '9') || b.priority - a.priority)
  const pick = (id: string) => setOpenId(openId === id ? null : id)

  const lane = (status: Task['status'], title: string) => {
    const list = tasks.filter(t => t.status === status && match(t))
    return (
      <div className={'lane' + (over === status ? ' over' : '')} onDragOver={e => { e.preventDefault(); setOver(status) }} onDragLeave={() => setOver('')}
        onDrop={e => { setOver(''); update('tasks', e.dataTransfer.getData('text/plain'), { status, doneAt: status === 'done' ? Date.now() : undefined }) }}>
        <div className="row between"><h3>{title}</h3><span className="small muted b">{list.length}</span></div>
        {list.slice(0, 40).map(t => <TaskRow key={t.id} t={t} sel={openId === t.id} onOpen={() => pick(t.id)} />)}
        {list.length === 0 && <p className="small muted">Drag a task here.</p>}
      </div>
    )
  }
  const urgent = (t: Task) => !!t.due && t.due <= addDays(today, 2)
  const quad = (title: string, hint: string, list: Task[]) => (
    <div className="card">
      <h3>{title}</h3><p className="small muted" style={{ marginBottom: 8 }}>{hint}</p>
      {list.length === 0 ? <p className="small muted">Nothing here.</p> : list.map(t => <TaskRow key={t.id} t={t} compact sel={openId === t.id} onOpen={() => pick(t.id)} />)}
    </div>
  )

  return (
    <div className="col gap-l">
      <div className="row wrap">
        <form className="card row grow" style={{ padding: '4px 14px', minWidth: 280 }} onSubmit={e => { const f = formData(e); if (addQuick(f.text, filter === 'today' ? today : undefined)) e.currentTarget.reset() }}>
          <Plus size={17} className="muted" />
          <input name="text" className="input" style={{ border: 0, outline: 'none', paddingLeft: 0 }} placeholder="Add a task and press Enter. Try: Read chapter 4 #physics !high @fri ~2" aria-label="New task" maxLength={240} />
        </form>
        <Seg options={LAYOUTS} value={layout} onChange={setLayout} label="Layout" />
      </div>

      <div className="panes">
        <div className="p3 col gap-l">
          {layout === 'list' && (
            <div className="card">
              <div className="row wrap gap-s" style={{ marginBottom: 10 }}>
                {FILTERS.map(([f, label]) => <button key={f} className={'chip' + (filter === f ? ' on' : '')} aria-pressed={filter === f} onClick={() => setFilter(f)}>{label}<span className="n">{lists[f].length}</span></button>)}
                <span className="grow" />
                <input className="input" style={{ width: 170, height: 32 }} placeholder="Filter by title" value={q} onChange={e => setQ(e.target.value)} aria-label="Filter tasks" />
                {filter !== 'done' && <select className="input" style={{ width: 138, height: 32 }} value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort by"><option value="due">By due date</option><option value="priority">By priority</option><option value="created">Newest first</option></select>}
                {filter === 'done' && shown.length > 0 && (
                  <button className="btn link danger" onClick={() => { const before = tasks; useStore.setState({ tasks: tasks.filter(t => t.status !== 'done') }); say('Completed tasks cleared', () => useStore.setState({ tasks: before })) }}><Trash2 size={14} />Clear completed</button>
                )}
              </div>
              {shown.length === 0
                ? <Empty icon={<ListChecks size={22} />} title={filter === 'done' ? 'Nothing completed yet' : q ? 'No task matches' : filter === 'today' ? 'All clear for today' : 'Nothing here'} hint={filter === 'today' ? 'Nothing is due today. Pull one in from Upcoming, or enjoy the gap.' : 'Type a task above and press Enter.'} />
                : shown.map(t => <TaskRow key={t.id} t={t} sel={openId === t.id} onOpen={() => pick(t.id)} />)}
            </div>
          )}
          {layout === 'board' && <div className="board">{lane('todo', 'To do')}{lane('doing', 'In progress')}{lane('done', 'Done')}</div>}
          {layout === 'matrix' && (
            <div className="matrix">
              {quad('Do first', 'Important and due soon', open.filter(t => t.priority === 3 && urgent(t)))}
              {quad('Schedule', 'Important, not urgent yet', open.filter(t => t.priority === 3 && !urgent(t)))}
              {quad('Quick wins', 'Due soon, low effort', open.filter(t => t.priority < 3 && urgent(t)))}
              {quad('Later', 'Neither urgent nor important', open.filter(t => t.priority < 3 && !urgent(t)))}
            </div>
          )}
        </div>
        {openId && <Detail key={openId} id={openId} onClose={() => setOpenId(null)} />}
      </div>
    </div>
  )
}
