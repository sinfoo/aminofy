import { useState } from 'react'
import { Check as CheckIcon, Flag, Pencil, Plus, Trash2, X } from 'lucide-react'
import { SUBJECT_COLORS, addDays, dateKey, daysBetween, niceDate, uid } from '../lib'
import { useStore } from '../store'
import type { Milestone, Objective } from '../types'
import { Bar, Check, Empty, Field, Modal, Ring, SubjectSelect, formData } from '../ui'

const KIND = { goal: 'Goal', exam: 'Exam', project: 'Project' }

/** 0..1. Milestones drive progress; with none, the hour target does. */
export function objectiveProgress(o: Objective, minutes: number) {
  if (o.done) return 1
  if (o.milestones.length) return o.milestones.filter(m => m.done).length / o.milestones.length
  return o.targetHours ? Math.min(1, minutes / 60 / o.targetHours) : 0
}
export const objectiveMinutes = (o: Objective, sessions: { start: number; minutes: number; subjectId?: string }[]) =>
  o.subjectId ? sessions.filter(s => s.subjectId === o.subjectId && s.start >= o.createdAt).reduce((a, s) => a + s.minutes, 0) : 0

const when = (k: string, today: string) => {
  const n = daysBetween(today, k)
  return n < 0 ? 'Late' : n < 2 ? niceDate(k, today) : n < 14 ? `In ${n} days` : `In ${Math.round(n / 7)} weeks`
}

export default function Objectives() {
  const objectives = useStore(s => s.objectives), sessions = useStore(s => s.sessions), subjects = useStore(s => s.subjects)
  const update = useStore(s => s.update), remove = useStore(s => s.remove), add = useStore(s => s.add), say = useStore(s => s.say)
  const [edit, setEdit] = useState<Objective | 'new' | null>(null), [party, setParty] = useState(0)
  const today = dateKey()
  const active = objectives.filter(o => !o.done).sort((a, b) => a.deadline.localeCompare(b.deadline))
  const reached = objectives.filter(o => o.done)

  const setMs = (o: Objective, milestones: Milestone[]) => update('objectives', o.id, { milestones })
  const reach = (o: Objective) => {
    update('objectives', o.id, { done: true })
    setParty(Date.now()); setTimeout(() => setParty(0), 1800)
    say('Goal reached. That took real work, well done.', () => update('objectives', o.id, { done: false }))
  }

  return (
    <div className="col gap-l">
      <div className="row between">
        <span className="ink2">{active.length ? `${active.length} ${active.length === 1 ? 'goal' : 'goals'} in progress` : ''}</span>
        <button className="btn primary" onClick={() => setEdit('new')}><Plus size={16} />New goal</button>
      </div>

      {active.length === 0 ? (
        <div className="card"><Empty icon={<Flag size={22} />} title="No goals yet" hint="A goal is something with a deadline: an exam, a project, a grade. Break it into milestones and watch it get closer.">
          <button className="btn primary" onClick={() => setEdit('new')}><Plus size={16} />Set your first goal</button>
        </Empty></div>
      ) : (
        <div className="grid fit-320">
          {active.map(o => {
            const left = daysBetween(today, o.deadline), mins = objectiveMinutes(o, sessions), p = objectiveProgress(o, mins)
            const sub = subjects.find(s => s.id === o.subjectId), color = sub?.color ?? 'var(--accent)'
            return (
              <div className="card col" key={o.id} style={{ gap: 14 }}>
                <div className="row top-al" style={{ gap: 14 }}>
                  <Ring value={p} size={64} stroke={9} color={color}><b className="small xb">{Math.round(p * 100)}%</b></Ring>
                  <div className="grow">
                    <div className="eyebrow">{KIND[o.kind]}{sub ? ` · ${sub.name}` : ''}</div>
                    <h3 style={{ fontSize: 17 }}>{o.title}</h3>
                    <div className={'b ' + (left <= 7 ? 'bad' : 'ink2')}>{left < 0 ? `${-left} ${left === -1 ? 'day' : 'days'} late` : left === 0 ? 'Due today' : `${left} ${left === 1 ? 'day' : 'days'} left`}</div>
                  </div>
                  <button className="icon-btn" aria-label={`Edit ${o.title}`} onClick={() => setEdit(o)}><Pencil size={15} /></button>
                </div>
                {o.why && <p className="why">“{o.why}”</p>}
                <div className="col gap-s">
                  {[...o.milestones].sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9')).map(m => (
                    <div className="row" key={m.id}>
                      <Check on={m.done} color={color} label={m.title} onChange={() => setMs(o, o.milestones.map(x => (x.id === m.id ? { ...x, done: !x.done } : x)))} />
                      <span className={'grow' + (m.done ? ' strike' : '')}>{m.title}</span>
                      <span className={'small ' + (!m.done && m.due && m.due < today ? 'bad' : 'muted')}>{m.done ? 'Done' : m.due ? when(m.due, today) : ''}</span>
                      <button className="icon-btn" style={{ width: 24, height: 24 }} aria-label={`Remove ${m.title}`} onClick={() => setMs(o, o.milestones.filter(x => x.id !== m.id))}><X size={13} /></button>
                    </div>
                  ))}
                  <form className="row gap-s" onSubmit={e => { const f = formData(e); if (f.title.trim()) { setMs(o, [...o.milestones, { id: uid(), title: f.title.trim(), due: f.due || undefined, done: false }]); e.currentTarget.reset() } }}>
                    <input className="input" style={{ height: 34 }} name="title" placeholder="Add a milestone" maxLength={140} aria-label="Milestone title" />
                    <input className="input" style={{ height: 34, width: 136 }} type="date" name="due" max={o.deadline} aria-label="Milestone date" />
                    <button className="icon-btn" aria-label="Add milestone"><Plus size={16} /></button>
                  </form>
                </div>
                {o.targetHours > 0 && o.subjectId && (
                  <div className="col gap-s">
                    <div className="row between small"><span className="ink2">Study hours</span><b>{+(mins / 60).toFixed(1)} of {o.targetHours} h</b></div>
                    <Bar h={5} value={mins / 60 / o.targetHours} color={color} />
                  </div>
                )}
                <div><button className="btn" onClick={() => reach(o)}>Mark as reached</button></div>
              </div>
            )
          })}
        </div>
      )}

      {reached.length > 0 && (
        <section className="col gap-s">
          <h3>Reached</h3>
          {reached.map(o => (
            <div className="row" key={o.id}>
              <CheckIcon size={16} className="ok" strokeWidth={2.5} />
              <span>{o.title}</span>
              <span className="muted">{KIND[o.kind]}</span>
              <button className="btn link small" onClick={() => update('objectives', o.id, { done: false })}>Reopen</button>
              <button className="icon-btn" aria-label={`Delete ${o.title}`} onClick={() => remove('objectives', o.id, 'Goal')}><Trash2 size={14} /></button>
            </div>
          ))}
        </section>
      )}

      {party > 0 && <div className="confetti" aria-hidden>{Array.from({ length: 60 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, background: SUBJECT_COLORS[i % 5], animationDelay: `${(i % 12) * 0.05}s` }} />)}</div>}

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit === 'new' ? 'New goal' : 'Edit goal'}>
        {edit && (() => {
          const o = edit === 'new' ? null : edit
          return (
            <form key={o?.id ?? 'new'} onSubmit={e => {
              const f = formData(e)
              const patch = { title: f.title.trim(), subjectId: f.subjectId || undefined, deadline: f.deadline, why: f.why.trim(), kind: f.kind as Objective['kind'], targetHours: Math.max(0, +f.targetHours || 0) }
              if (o) update('objectives', o.id, patch); else add('objectives', { ...patch, milestones: [], done: false, createdAt: Date.now() })
              setEdit(null)
            }}>
              <Field label="What do you want to reach?"><input className="input" name="title" defaultValue={o?.title} required autoFocus maxLength={140} placeholder="Pass the calculus final with 15 out of 20" /></Field>
              <div className="row">
                <Field label="Type" grow><select className="input" name="kind" defaultValue={o?.kind ?? 'goal'}>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
                <Field label="Deadline" grow><input className="input" type="date" name="deadline" defaultValue={o?.deadline ?? addDays(today, 30)} required /></Field>
              </div>
              <div className="row">
                <Field label="Subject" grow><SubjectSelect value={o?.subjectId} /></Field>
                <Field label="Study hours target" grow><input className="input" type="number" name="targetHours" min={0} max={2000} defaultValue={o?.targetHours ?? 0} /></Field>
              </div>
              <Field label="Why does it matter? Shown on the card"><input className="input" name="why" defaultValue={o?.why} maxLength={200} /></Field>
              <p className="small muted">Focus rounds on the chosen subject count toward the hours target.</p>
              <footer>
                {o && <button type="button" className="btn danger" style={{ marginRight: 'auto' }} onClick={() => { remove('objectives', o.id, 'Goal'); setEdit(null) }}><Trash2 size={15} />Delete</button>}
                <button type="button" className="btn" onClick={() => setEdit(null)}>Cancel</button>
                <button className="btn primary">{o ? 'Save changes' : 'Create goal'}</button>
              </footer>
            </form>
          )
        })()}
      </Modal>
    </div>
  )
}
