import { Check, Trash2 } from 'lucide-react'
import { addDays, dateKey, parseKey, streak } from '../lib'
import { useStore } from '../store'
import { formData } from '../ui'

export default function Habits() {
  const habits = useStore(s => s.habits), add = useStore(s => s.add), update = useStore(s => s.update), remove = useStore(s => s.remove)
  const today = dateKey()
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
  return (
    <div><div className="card col" style={{ maxWidth: 720, gap: 18 }}>
      {habits.length === 0 ? <p className="ink2">Good grades come from small things repeated. Add one or two habits, not ten.</p> : (
        <div className="hgrid">
          <span />
          {days.map(d => <span key={d} className={'hd' + (d === today ? ' today' : '')}>{parseKey(d).toLocaleDateString(undefined, { weekday: 'short' })}</span>)}
          <span /><span />
          {habits.map(h => {
            const n = streak(new Set(h.log), today)
            return [
              <span key={h.id} className="truncate b">{h.name}</span>,
              ...days.map(d => {
                const on = h.log.includes(d)
                return (
                  <button key={h.id + d} className={'hbox' + (on ? ' on' : '')} role="checkbox" aria-checked={on} aria-label={`${h.name}, ${d}`}
                    onClick={() => update('habits', h.id, { log: on ? h.log.filter(x => x !== d) : [...h.log, d] })}><Check size={15} strokeWidth={3} /></button>
                )
              }),
              <span key={h.id + 's'} className="small muted" style={{ textAlign: 'right' }}>{n ? `${n} ${n === 1 ? 'day' : 'days'}` : 'Start today'}</span>,
              <button key={h.id + 'x'} className="icon-btn" aria-label={`Delete ${h.name}`} onClick={() => remove('habits', h.id, 'Habit')}><Trash2 size={15} /></button>,
            ]
          })}
        </div>
      )}
      <form className="row" onSubmit={e => { const f = formData(e); if (f.name.trim()) { add('habits', { name: f.name.trim(), log: [] }); e.currentTarget.reset() } }}>
        <input className="input" name="name" placeholder="A small daily habit, like stretching after class" maxLength={80} aria-label="New habit" />
        <button className="btn primary">Add habit</button>
      </form>
    </div></div>
  )
}
