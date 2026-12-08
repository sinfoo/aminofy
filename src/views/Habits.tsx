import { Check, Plus, Repeat, Trash2 } from 'lucide-react'
import { addDays, dateKey, parseKey, streak } from '../lib'
import { useStore } from '../store'
import type { Habit } from '../types'
import { Empty, formData } from '../ui'

export function HabitBox({ h, day }: { h: Habit; day: string }) {
  const update = useStore(s => s.update)
  const on = h.log.includes(day)
  return (
    <button className={'hbox' + (on ? ' on' : '')} role="checkbox" aria-checked={on} aria-label={`${h.name}, ${day}`}
      onClick={() => update('habits', h.id, { log: on ? h.log.filter(d => d !== day) : [...h.log, day] })}>
      <Check size={16} strokeWidth={3} />
    </button>
  )
}

export default function Habits() {
  const habits = useStore(s => s.habits), add = useStore(s => s.add), remove = useStore(s => s.remove)
  const today = dateKey()
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
  return (
    <div className="col gap-l">
      <form className="row" onSubmit={e => { const f = formData(e); if (f.name.trim()) { add('habits', { name: f.name.trim(), log: [] }); e.currentTarget.reset() } }}>
        <input className="input" name="name" placeholder="A small thing to do every day, like “Review flashcards”" maxLength={80} aria-label="New habit" />
        <button className="btn primary"><Plus size={17} />Add habit</button>
      </form>
      {habits.length === 0 ? <Empty icon={<Repeat />} title="No habits yet" hint="Good grades come from small things repeated. Add one or two, not ten." /> : (
        <div className="card">
          <div className="habit-grid">
            <span />
            {days.map(d => <span key={d} className="hd">{parseKey(d).toLocaleDateString(undefined, { weekday: 'narrow' })}<br />{parseKey(d).getDate()}</span>)}
            <span className="hd">Streak</span><span />
            {habits.map(h => {
              const n = streak(new Set(h.log), today)
              return [
                <b key={h.id} className="truncate">{h.name}</b>,
                ...days.map(d => <HabitBox key={h.id + d} h={h} day={d} />),
                <span key={h.id + 's'} className="num" style={{ textAlign: 'center' }}>{n} {n === 1 ? 'day' : 'days'}</span>,
                <button key={h.id + 'x'} className="icon-btn" aria-label={`Delete ${h.name}`} onClick={() => remove('habits', h.id, 'Habit')}><Trash2 size={15} /></button>,
              ]
            })}
          </div>
        </div>
      )}
    </div>
  )
}
