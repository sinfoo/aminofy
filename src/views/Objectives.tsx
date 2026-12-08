import { useState } from 'react'
import { Check, Pencil, Plus, Target, Trash2, Trophy, X } from 'lucide-react'
import { addDays, dateKey, daysBetween, dur, niceDate, uid } from '../lib'
import { useStore } from '../store'
import type { Milestone, Objective } from '../types'
import { Bar, Empty, Field, Modal, Ring, Seg, SubjectSelect, SubjectTag, formData } from '../ui'

const KIND = { goal: 'Goal', exam: 'Exam', project: 'Project' }
const CONFETTI = ['#6A4CF0', '#F5B423', '#2BB673', '#EC4899', '#0EA5E9']

/** 0..1. Milestones drive progress; with none, the hour target does. */
export function objectiveProgress(o: Objective, minutes: number) {
  if (o.done) return 1
  if (o.milestones.length) return o.milestones.filter(m => m.done).length / o.milestones.length
  return o.targetHours ? Math.min(1, minutes / 60 / o.targetHours) : 0
}
export const objectiveMinutes = (o: Objective, sessions: { start: number; minutes: number; subjectId?: string }[]) =>
  o.subjectId ? sessions.filter(s => s.subjectId === o.subjectId && s.start >= o.createdAt).reduce((a, s) => a + s.minutes, 0) : 0

export default function Objectives() {
  const objectives = useStore(s => s.objectives), sessions = useStore(s => s.sessions)
  const update = useStore(s => s.update), remove = useStore(s => s.remove), add = useStore(s => s.add)
  const [tab, setTab] = useState<'active' | 'done'>('active'), [edit, setEdit] = useState<Objective | 'new' | null>(null), [party, setParty] = useState(0)
  const today = dateKey()
  const list = objectives.filter(o => o.done === (tab === 'done')).sort((a, b) => a.deadline.localeCompare(b.deadline))

  const setMs = (o: Objective, milestones: Milestone[]) => update('objectives', o.id, { milestones })
  const complete = (o: Objective) => { update('objectives', o.id, { done: !o.done }); if (!o.done) { setParty(Date.now()); setTimeout(() => setParty(0), 1800) } }

  return (
    <div className="col gap-l">
      <div className="row">
        <Seg options={[['active', 'Active'], ['done', 'Reached']] as const} value={tab} onChange={setTab} label="Objectives shown" />
        <span className="grow" />
        <button className="btn primary" onClick={() => setEdit('new')}><Plus size={17} />New objective</button>
      </div>

      {list.length === 0 ? (
        <Empty icon={<Target />} title={tab === 'active' ? 'No objectives yet' : 'Nothing reached yet'} hint="An objective is something with a deadline: an exam, a project, a grade. Break it into milestones and watch the countdown.">
          {tab === 'active' && <button className="btn primary" onClick={() => setEdit('new')}><Plus size={16} />Set your first objective</button>}
        </Empty>
      ) : (
        <div className="grid auto">
          {list.map(o => {
            const left = daysBetween(today, o.deadline), mins = objectiveMinutes(o, sessions), p = objectiveProgress(o, mins)
            return (
              <div className="card col" key={o.id}>
                <div className="row" style={{ alignItems: 'flex-start' }}>
                  <Ring value={p} size={64} stroke={7} color={o.done ? 'var(--ok)' : undefined}><b className="num small">{Math.round(p * 100)}%</b></Ring>
                  <div className="grow">
                    <h3>{o.title}</h3>
                    <div className="row wrap gap-s" style={{ marginTop: 4 }}>
                      <span className="badge">{KIND[o.kind]}</span>
                      <SubjectTag id={o.subjectId} />
                      {o.done ? <span className="badge ok">Reached</span>
                        : <span className={'badge' + (left < 0 ? ' bad' : left <= 7 ? ' warn' : '')}>{left < 0 ? `${-left} days overdue` : left === 0 ? 'Due today' : `${left} days left`}</span>}
                    </div>
                  </div>
                  <button className="icon-btn" aria-label="Edit objective" onClick={() => setEdit(o)}><Pencil size={16} /></button>
                </div>
                {o.why && <p className="small muted">Why it matters: {o.why}</p>}
                {o.targetHours > 0 && o.subjectId && (
                  <div className="col gap-s">
                    <div className="row between small"><span className="muted">Study time</span><b>{dur(mins)} of {o.targetHours}h</b></div>
                    <Bar value={mins / 60 / o.targetHours} color="var(--gold)" />
                  </div>
                )}
                <div className="col gap-s">
                  <h4 className="muted">Milestones</h4>
                  {[...o.milestones].sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9')).map(m => (
                    <div className="row" key={m.id}>
                      <button className={'check' + (m.done ? ' on' : '')} role="checkbox" aria-checked={m.done} aria-label={m.title} onClick={() => setMs(o, o.milestones.map(x => (x.id === m.id ? { ...x, done: !x.done } : x)))}><Check size={14} strokeWidth={3} /></button>
                      <span className={'grow' + (m.done ? ' strike' : '')}>{m.title}</span>
                      {m.due && <span className={'badge' + (!m.done && m.due < today ? ' bad' : '')}>{niceDate(m.due)}</span>}
                      <button className="icon-btn" aria-label="Remove milestone" onClick={() => setMs(o, o.milestones.filter(x => x.id !== m.id))}><X size={14} /></button>
                    </div>
                  ))}
                  {!o.done && (
                    <form className="row" onSubmit={e => { const f = formData(e); if (f.title.trim()) { setMs(o, [...o.milestones, { id: uid(), title: f.title.trim(), due: f.due || undefined, done: false }]); e.currentTarget.reset() } }}>
                      <input className="input" name="title" placeholder="Add a milestone" maxLength={140} aria-label="Milestone title" />
                      <input className="input" type="date" name="due" style={{ width: 150 }} max={o.deadline} aria-label="Milestone date" />
                      <button className="icon-btn" aria-label="Add milestone"><Plus size={17} /></button>
                    </form>
                  )}
                </div>
                <div className="row" style={{ marginTop: 'auto' }}>
                  <span className="small muted">Deadline {parseDeadline(o.deadline)}</span>
                  <span className="grow" />
                  <button className={'btn sm' + (o.done ? '' : ' primary')} onClick={() => complete(o)}><Trophy size={14} />{o.done ? 'Reopen' : 'Mark as reached'}</button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {party > 0 && <div className="confetti" aria-hidden>{Array.from({ length: 60 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, background: CONFETTI[i % 5], animationDelay: `${(i % 12) * 0.05}s` }} />)}</div>}

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit === 'new' ? 'New objective' : 'Edit objective'}>
        {edit && (() => {
          const o = edit === 'new' ? null : edit
          return (
            <form key={o?.id ?? 'new'} onSubmit={e => {
              const f = formData(e)
              const patch = { title: f.title.trim(), subjectId: f.subjectId || undefined, deadline: f.deadline, why: f.why.trim(), kind: f.kind as Objective['kind'], targetHours: Math.max(0, +f.targetHours || 0) }
              if (o) update('objectives', o.id, patch); else add('objectives', { ...patch, milestones: [], done: false, createdAt: Date.now() })
              setEdit(null)
            }}>
              <Field label="What do you want to reach?"><input className="input" name="title" defaultValue={o?.title} required autoFocus maxLength={140} placeholder="Pass the calculus final with 15/20" /></Field>
              <div className="row">
                <Field label="Type" grow><select className="input" name="kind" defaultValue={o?.kind ?? 'goal'}>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
                <Field label="Deadline" grow><input className="input" type="date" name="deadline" defaultValue={o?.deadline ?? addDays(today, 30)} required /></Field>
              </div>
              <div className="row">
                <Field label="Subject" grow><SubjectSelect value={o?.subjectId} /></Field>
                <Field label="Study hours target" grow><input className="input" type="number" name="targetHours" min={0} max={2000} defaultValue={o?.targetHours ?? 0} /></Field>
              </div>
              <Field label="Why does it matter? (shown on the card)"><input className="input" name="why" defaultValue={o?.why} maxLength={200} /></Field>
              <p className="small muted">Focus rounds on the chosen subject count toward the hour target.</p>
              <footer>
                {o && <button type="button" className="btn danger" style={{ marginRight: 'auto' }} onClick={() => { remove('objectives', o.id, 'Objective'); setEdit(null) }}><Trash2 size={15} />Delete</button>}
                <button type="button" className="btn ghost" onClick={() => setEdit(null)}>Cancel</button>
                <button className="btn primary">{o ? 'Save changes' : 'Create objective'}</button>
              </footer>
            </form>
          )
        })()}
      </Modal>
    </div>
  )
}

const parseDeadline = (k: string) => new Date(k + 'T00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
