import { useEffect, useMemo, useState } from 'react'
import { BookOpen, CalendarDays, ChartColumn, Flame, House, ListChecks, Moon, PanelLeft, Pause, Play, Plus, Repeat, Search, Settings as Cog, Sun, Target, Timer } from 'lucide-react'
import { addQuick, useTotals } from './derive'
import { tick, timerToggle, timerView } from './engine'
import { clock } from './lib'
import { useStore, type View } from './store'
import { Bar, Modal, formData, useNow } from './ui'
import Dashboard from './views/Dashboard'
import Focus from './views/Focus'
import Habits from './views/Habits'
import Objectives from './views/Objectives'
import SettingsView from './views/Settings'
import Stats from './views/Stats'
import Study from './views/Study'
import Tasks from './views/Tasks'
import Timetable from './views/Timetable'

const NAV: [View, string, typeof House][] = [
  ['home', 'Today', House], ['timetable', 'Timetable', CalendarDays], ['tasks', 'Tasks', ListChecks],
  ['objectives', 'Objectives', Target], ['focus', 'Focus', Timer], ['habits', 'Habits', Repeat],
  ['study', 'Study tools', BookOpen], ['stats', 'Progress', ChartColumn], ['settings', 'Settings', Cog],
]
const VIEWS: Record<View, () => React.JSX.Element> = { home: Dashboard, timetable: Timetable, tasks: Tasks, objectives: Objectives, focus: Focus, habits: Habits, study: Study, stats: Stats, settings: SettingsView }

const typing = (e: KeyboardEvent) => /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName) || (e.target as HTMLElement).isContentEditable

export default function App() {
  const view = useStore(s => s.view), go = useStore(s => s.go)
  const settings = useStore(s => s.settings), set = useStore(s => s.set)
  const toast = useStore(s => s.toast), quickAdd = useStore(s => s.quickAdd)
  const [palette, setPalette] = useState(false)
  const [sysDark, setSysDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  const dark = settings.theme === 'dark' || (settings.theme === 'auto' && sysDark)
  const totals = useTotals()

  useEffect(() => {
    const i = setInterval(tick, 500)
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const onMq = () => setSysDark(mq.matches)
    mq.addEventListener('change', onMq)
    return () => { clearInterval(i); mq.removeEventListener('change', onMq) }
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    document.documentElement.style.setProperty('--brand', settings.accent)
  }, [dark, settings.accent])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(p => !p) }
      else if (mod && e.key.toLowerCase() === 'n') { e.preventDefault(); useStore.setState({ quickAdd: true }) }
      else if (mod && e.key >= '1' && e.key <= '9') { e.preventDefault(); go(NAV[+e.key - 1][0]) }
      else if (e.key === ' ' && !typing(e) && !document.querySelector('dialog[open]') && (e.target as HTMLElement).tagName !== 'BUTTON') { e.preventDefault(); timerToggle() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  const Page = VIEWS[view]
  return (
    <div className={'app' + (settings.collapsed ? ' collapsed' : '')}>
      <aside className="side">
        <div className="brand"><img src="/logo.png" alt="" /><b>Studentify</b></div>
        {NAV.map(([id, label, Icon], i) => (
          <button key={id} className={'nav' + (view === id ? ' on' : '')} onClick={() => go(id)} title={`${label} (Ctrl+${i + 1})`} aria-current={view === id ? 'page' : undefined}>
            <Icon size={19} /><span>{label}</span>
          </button>
        ))}
        <div className="side-foot col gap-s">
          <div className="lvl row between small"><b>Level {totals.lvl}</b><span>{totals.into} / {totals.need} XP</span></div>
          <Bar value={totals.into / totals.need} />
        </div>
      </aside>

      <div className="main">
        <header className="top">
          <button className="icon-btn" onClick={() => set({ collapsed: !settings.collapsed })} aria-label="Toggle sidebar"><PanelLeft size={19} /></button>
          <h1>{NAV.find(n => n[0] === view)![1]}</h1>
          <span className="muted small">{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          <span className="grow" />
          <button className="search" onClick={() => setPalette(true)}><Search size={16} />Search or jump to<kbd>Ctrl K</kbd></button>
          <TimerPill />
          <span className="pill gold" title={`${totals.streak}-day study streak`}><Flame size={16} /><span className="num">{totals.streak}</span></span>
          <button className="btn primary" onClick={() => useStore.setState({ quickAdd: true })} title="New task (Ctrl+N)"><Plus size={17} />New task</button>
          <button className="icon-btn" onClick={() => set({ theme: dark ? 'light' : 'dark' })} aria-label="Switch theme">{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
        </header>
        <main className="page"><Page /></main>
      </div>

      <Palette open={palette} onClose={() => setPalette(false)} />
      <QuickAdd open={quickAdd} onClose={() => useStore.setState({ quickAdd: false })} />
      <Onboarding />
      {toast && (
        <div className="toast" role="status">
          {toast.msg}
          {toast.undo && <button onClick={() => { toast.undo!(); useStore.setState({ toast: null }) }}>Undo</button>}
        </div>
      )}
    </div>
  )
}

function TimerPill() {
  const t = useStore(s => s.timer), go = useStore(s => s.go)
  const now = useNow(500)
  const v = timerView(t, now)
  return (
    <span className={'pill' + (t.running ? ' live' : '')}>
      <button onClick={timerToggle} aria-label={t.running ? 'Pause timer' : 'Start timer'} style={{ display: 'grid' }}>{t.running ? <Pause size={15} /> : <Play size={15} />}</button>
      <button className="num" onClick={() => go('focus')} title="Open Focus (Space starts and pauses)">{clock(v.ms)}</button>
    </span>
  )
}

function QuickAdd({ open, onClose }: { open: boolean; onClose: () => void }) {
  const say = useStore(s => s.say)
  return (
    <Modal open={open} onClose={onClose} title="New task">
      <form onSubmit={e => { const f = formData(e); if (addQuick(f.text)) { say('Task added'); onClose() } }}>
        <input name="text" className="input" autoFocus placeholder="Read chapter 4 #physics !high @fri ~2" required />
        <p className="small muted">
          Shortcuts: <b>#subject</b>, <b>!high</b> / <b>!low</b>, <b>@today</b> / <b>@tomorrow</b> / <b>@fri</b> / <b>@2027-01-15</b>, <b>~3</b> rounds, <b>*daily</b> / <b>*weekly</b>.
        </p>
        <footer><button type="button" className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary">Add task</button></footer>
      </form>
    </Modal>
  )
}

function Palette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const go = useStore(s => s.go), tasks = useStore(s => s.tasks), say = useStore(s => s.say)
  const theme = useStore(s => s.settings.theme), set = useStore(s => s.set)
  const [q, setQ] = useState(''), [sel, setSel] = useState(0)
  useEffect(() => { if (open) { setQ(''); setSel(0) } }, [open])
  const items = useMemo(() => {
    const all: { label: string; hint: string; run: () => void }[] = [
      ...NAV.map(([id, label], i) => ({ label: `Go to ${label}`, hint: `Ctrl ${i + 1}`, run: () => go(id) })),
      { label: 'Start or pause the focus timer', hint: 'Space', run: timerToggle },
      { label: 'Switch between light and dark', hint: '', run: () => set({ theme: theme === 'dark' ? 'light' : 'dark' }) },
      ...tasks.filter(t => t.status !== 'done').map(t => ({ label: t.title, hint: 'Task', run: () => go('tasks') })),
    ]
    const hit = all.filter(i => i.label.toLowerCase().includes(q.toLowerCase())).slice(0, 9)
    if (q.trim()) hit.push({ label: `Add task “${q.trim()}”`, hint: 'Enter', run: () => { if (addQuick(q)) say('Task added') } })
    return hit
  }, [q, tasks, theme, go, set, say])
  const run = (i: number) => { items[i]?.run(); onClose() }
  return (
    <dialog className="modal palette" ref={d => { if (d && open && !d.open) d.showModal(); if (d && !open && d.open) d.close() }} onClose={onClose} onMouseDown={e => e.target === e.currentTarget && onClose()}>
      {open && (
        <>
          <input autoFocus value={q} placeholder="Type a page, a task, or a new task to add" aria-label="Command"
            onChange={e => { setQ(e.target.value); setSel(0) }}
            onKeyDown={e => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(items.length - 1, s + 1)) }
              if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(0, s - 1)) }
              if (e.key === 'Enter') run(sel)
            }} />
          <ul>
            {items.map((it, i) => (
              <li key={i} className={i === sel ? 'on' : ''} onMouseEnter={() => setSel(i)} onClick={() => run(i)}>
                <span className="grow truncate">{it.label}</span>{it.hint && <span className="kbd" style={{ marginLeft: 0 }}>{it.hint}</span>}
              </li>
            ))}
          </ul>
        </>
      )}
    </dialog>
  )
}

function Onboarding() {
  const onboarded = useStore(s => s.settings.onboarded), set = useStore(s => s.set), loadSample = useStore(s => s.loadSample)
  const [name, setName] = useState('')
  const done = (sample: boolean) => { if (sample) loadSample(); set({ name: name.trim(), onboarded: true }) }
  return (
    <Modal open={!onboarded} onClose={() => done(false)} title="Welcome to Studentify">
      <div className="form">
        <p className="muted">Your timetable, tasks, objectives and focus timers in one place. Everything stays on this computer. No account.</p>
        <label className="field"><span>What should we call you?</span><input className="input" autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="Your first name" /></label>
        <footer>
          <button className="btn" onClick={() => done(false)}>Start empty</button>
          <button className="btn primary" onClick={() => done(true)}>Start with example data</button>
        </footer>
      </div>
    </Modal>
  )
}
