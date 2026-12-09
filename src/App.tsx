import { useEffect, useMemo, useState } from 'react'
import { BookOpen, CalendarDays, ChartColumn, Flag, Flame, House, ListChecks, Moon, PanelLeft, Pause, PenLine, Play, Plus, Repeat, Search, SlidersHorizontal, Sun, Timer } from 'lucide-react'
import { addQuick, useTotals } from './derive'
import { tick, timerToggle, timerView } from './engine'
import { LEVELS, STUDY_TIMES, SUBJECT_COLORS, clock, dateKey, dur } from './lib'
import { useStore, type View } from './store'
import { Bar, Field, Modal, formData, useNow } from './ui'
import { checkUpdate } from './update'
import Dashboard from './views/Dashboard'
import Focus, { FocusFull } from './views/Focus'
import Habits from './views/Habits'
import Objectives from './views/Objectives'
import Review from './views/Review'
import SettingsView from './views/Settings'
import Stats from './views/Stats'
import Study from './views/Study'
import Tasks from './views/Tasks'
import Timetable from './views/Timetable'

type Nav = { id: View; label: string; icon: typeof House; sub: string; group?: string }
export const NAV: Nav[] = [
  { id: 'home', label: 'Today', icon: House, sub: '' },
  { id: 'timetable', label: 'Timetable', icon: CalendarDays, sub: 'Your week at a glance', group: 'Plan' },
  { id: 'tasks', label: 'Tasks', icon: ListChecks, sub: 'One thing at a time' },
  { id: 'objectives', label: 'Goals', icon: Flag, sub: 'What you are working toward' },
  { id: 'focus', label: 'Focus', icon: Timer, sub: 'Quiet time for deep work', group: 'Study' },
  { id: 'study', label: 'Library', icon: BookOpen, sub: 'Flashcards, notes, grades and study methods' },
  { id: 'habits', label: 'Habits', icon: Repeat, sub: 'Small things, every day' },
  { id: 'stats', label: 'Progress', icon: ChartColumn, sub: 'Look how far you have come', group: 'Reflect' },
  { id: 'review', label: 'Review', icon: PenLine, sub: 'Pause, look back, plan ahead' },
  { id: 'settings', label: 'Settings', icon: SlidersHorizontal, sub: 'Make it yours' },
]
const VIEWS: Record<View, () => React.JSX.Element> = { home: Dashboard, timetable: Timetable, tasks: Tasks, objectives: Objectives, focus: Focus, habits: Habits, study: Study, stats: Stats, review: Review, settings: SettingsView }

const typing = (e: KeyboardEvent) => /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName) || (e.target as HTMLElement).isContentEditable

export default function App() {
  const view = useStore(s => s.view), go = useStore(s => s.go)
  const settings = useStore(s => s.settings), set = useStore(s => s.set)
  const toast = useStore(s => s.toast), quickAdd = useStore(s => s.quickAdd), fullscreen = useStore(s => s.fullscreen)
  const [palette, setPalette] = useState(false)
  const [sysDark, setSysDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  const dark = settings.theme === 'dark' || (settings.theme === 'auto' && sysDark)
  const totals = useTotals()

  useEffect(() => {
    const s = useStore.getState()
    if (s.settings.autoUpdate) checkUpdate().then(v => v && s.say(`Aminofy ${v} is out. Get it in Settings.`))
  }, [])

  useEffect(() => {
    const i = setInterval(tick, 500)
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const onMq = () => setSysDark(mq.matches)
    mq.addEventListener('change', onMq)
    return () => { clearInterval(i); mq.removeEventListener('change', onMq) }
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    document.documentElement.style.setProperty('--acc', settings.accent)
  }, [dark, settings.accent])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(p => !p) }
      else if (mod && e.key.toLowerCase() === 'n') { e.preventDefault(); useStore.setState({ quickAdd: true }) }
      else if (mod && e.key >= '1' && e.key <= '9') { e.preventDefault(); go(NAV[+e.key - 1].id) }
      else if (mod && (e.key === '0' || e.key === ',')) { e.preventDefault(); go('settings') }
      else if (e.key === ' ' && !typing(e) && !document.querySelector('dialog[open]') && (e.target as HTMLElement).tagName !== 'BUTTON') { e.preventDefault(); timerToggle() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  const Page = VIEWS[view]
  const cur = NAV.find(n => n.id === view)!
  const item = (n: Nav, i: number) => (
    <button key={n.id} className={'nav' + (view === n.id ? ' on' : '')} onClick={() => go(n.id)} title={`${n.label} (Ctrl+${i < 9 ? i + 1 : 0})`} aria-current={view === n.id ? 'page' : undefined}>
      <n.icon size={18} /><span>{n.label}</span>
    </button>
  )
  return (
    <div className={'app' + (settings.collapsed ? ' collapsed' : '')}>
      <aside className="side">
        <div className="brand"><img src="/logo.png" alt="" /><span>Aminofy</span></div>
        <button className="side-search" onClick={() => setPalette(true)} aria-label="Search"><Search size={17} /><span>Search</span><kbd>Ctrl K</kbd></button>
        {NAV.slice(0, 9).flatMap((n, i) => [n.group ? <div key={n.group} className="grp eyebrow">{n.group}</div> : null, item(n, i)])}
        <div className="side-foot col gap-s">
          <div className="row between small"><b className="xb">Level {totals.lvl}</b><span className="muted">{totals.into} / {totals.need} XP</span></div>
          <Bar value={totals.into / totals.need} h={4} />
        </div>
        {item(NAV[9], 9)}
      </aside>

      <div className="main">
        <header className="top">
          <button className="icon-btn" onClick={() => set({ collapsed: !settings.collapsed })} aria-label="Toggle sidebar"><PanelLeft size={18} /></button>
          <div>
            <h1>{cur.label}</h1>
            <div className="sub">{cur.sub || new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
          </div>
          <span className="grow" />
          <TimerPill />
          <button className="pill" onClick={() => go('stats')} title={`${totals.streak}-day study streak`}><Flame size={16} className="flame" />{totals.streak}</button>
          <button className="btn primary" onClick={() => useStore.setState({ quickAdd: true })} title="New task (Ctrl+N)"><Plus size={16} />New task</button>
          <button className="icon-btn" onClick={() => set({ theme: dark ? 'light' : 'dark' })} aria-label="Switch theme">{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
        </header>
        <main className="page" key={view}><Page /></main>
      </div>

      {fullscreen && <FocusFull />}
      <Palette open={palette} onClose={() => setPalette(false)} />
      <QuickAdd open={quickAdd} onClose={() => useStore.setState({ quickAdd: false })} />
      <ProfileSetup />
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
  const t = useStore(s => s.timer)
  const now = useNow(500)
  const v = timerView(t, now)
  return (
    <span className={'pill' + (t.running ? ' live' : '')}>
      <button onClick={timerToggle} aria-label={t.running ? 'Pause timer' : 'Start timer'} style={{ display: 'grid' }}>{t.running ? <Pause size={15} /> : <Play size={15} />}</button>
      <button onClick={() => useStore.setState({ fullscreen: true })} title="Open full-screen focus" style={{ fontWeight: 800 }}>{clock(v.ms)}</button>
    </span>
  )
}

function QuickAdd({ open, onClose }: { open: boolean; onClose: () => void }) {
  const say = useStore(s => s.say)
  return (
    <Modal open={open} onClose={onClose} title="New task">
      <form onSubmit={e => { const f = formData(e); if (addQuick(f.text)) { say('Task added'); onClose() } }}>
        <input name="text" className="input" style={{ height: 42 }} autoFocus placeholder="Read chapter 4 #physics !high @fri ~2" required />
        <p className="small muted">
          Shortcuts: <b>#subject</b>, <b>!high</b> or <b>!low</b>, <b>@today</b>, <b>@tomorrow</b>, <b>@fri</b>, <b>@2027-01-15</b>, <b>~3</b> rounds, <b>*daily</b> or <b>*weekly</b>.
        </p>
        <footer><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn primary">Add task</button></footer>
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
      ...NAV.map((n, i) => ({ label: `Go to ${n.label}`, hint: `Ctrl ${i < 9 ? i + 1 : 0}`, run: () => go(n.id) })),
      { label: 'Start or pause the focus timer', hint: 'Space', run: timerToggle },
      { label: 'Open full-screen focus', hint: '', run: () => useStore.setState({ fullscreen: true }) },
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
          <input autoFocus value={q} placeholder="Search pages and tasks, or type a new task" aria-label="Command"
            onChange={e => { setQ(e.target.value); setSel(0) }}
            onKeyDown={e => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(items.length - 1, s + 1)) }
              if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(0, s - 1)) }
              if (e.key === 'Enter') run(sel)
            }} />
          <ul>
            {items.map((it, i) => (
              <li key={i} className={i === sel ? 'on' : ''} onMouseEnter={() => setSel(i)} onClick={() => run(i)}>
                <span className="grow truncate">{it.label}</span>{it.hint && <span className="kbd">{it.hint}</span>}
              </li>
            ))}
          </ul>
        </>
      )}
    </dialog>
  )
}

/** First-run profile setup: who you are, then how you study. */
function ProfileSetup() {
  const st = useStore(s => s.settings), set = useStore(s => s.set), say = useStore(s => s.say)
  const [step, setStep] = useState(0), [goal, setGoal] = useState(120), [time, setTime] = useState('')
  const [who, setWho] = useState({ name: '', age: '', school: '', level: '', field: '' })
  const [subjects, setSubjects] = useState('')
  const finish = (sample: boolean) => {
    const s = useStore.getState()
    if (sample) s.loadSample()
    else subjects.split(',').map(x => x.trim()).filter(Boolean).slice(0, 12).forEach((name, i) => s.add('subjects', { name: name.slice(0, 40), color: SUBJECT_COLORS[i % SUBJECT_COLORS.length], weeklyTargetH: 0 }))
    const age = Math.round(+who.age)
    set({ name: who.name.trim(), age: age >= 5 && age <= 99 ? age : null, school: who.school.trim(), level: who.level, field: who.field.trim(), studyTime: time, dailyGoalMin: goal, joined: dateKey(), onboarded: true })
    setStep(0)
    say(who.name.trim() ? `Welcome, ${who.name.trim()}. Your profile is set.` : 'Your profile is set.')
  }
  const w = (k: keyof typeof who) => ({ value: who[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setWho({ ...who, [k]: e.target.value }) })
  return (
    <Modal open={!st.onboarded} onClose={() => finish(false)} title={step === 0 ? 'Welcome to Aminofy' : 'How you study'}>
      <div className="form">
        <div className="eyebrow acc">Step {step + 1} of 2</div>
        {step === 0 ? (
          <>
            <p className="ink2">Tell us a little about you. It shapes your overview, and it never leaves this computer.</p>
            <div className="row">
              <Field label="First name" grow><input className="input" autoFocus maxLength={40} placeholder="Sam" {...w('name')} /></Field>
              <label className="field" style={{ width: 96 }}><span>Age</span><input className="input" type="number" min={5} max={99} placeholder="17" {...w('age')} /></label>
            </div>
            <Field label="School or university"><input className="input" maxLength={60} placeholder="Lincoln High School" {...w('school')} /></Field>
            <div className="row">
              <Field label="Level" grow><select className="input" {...w('level')}><option value="">Choose one</option>{LEVELS.map(l => <option key={l}>{l}</option>)}</select></Field>
              <Field label="Field or major" grow><input className="input" maxLength={60} placeholder="Sciences" {...w('field')} /></Field>
            </div>
            <footer><button className="btn" onClick={() => finish(false)}>Skip for now</button><button className="btn primary" onClick={() => setStep(1)}>Continue</button></footer>
          </>
        ) : (
          <>
            <Field label="Daily focus goal">
              <div className="stepper"><button type="button" aria-label="Less" onClick={() => setGoal(g => Math.max(15, g - 15))}>−</button><b>{dur(goal)}</b><button type="button" aria-label="More" onClick={() => setGoal(g => Math.min(900, g + 15))}>+</button></div>
            </Field>
            <Field label="When do you study best?">
              <div className="row wrap gap-s">{STUDY_TIMES.map(t => <button type="button" key={t} className={'chip' + (time === t ? ' on' : '')} aria-pressed={time === t} onClick={() => setTime(time === t ? '' : t)}>{t}</button>)}</div>
            </Field>
            <Field label="Your subjects, separated by commas"><input className="input" value={subjects} onChange={e => setSubjects(e.target.value)} placeholder="Mathematics, Physics, Literature" maxLength={400} /></Field>
            <p className="small muted">You can change all of this later in Settings.</p>
            <footer>
              <button className="btn" style={{ marginRight: 'auto' }} onClick={() => setStep(0)}>Back</button>
              <button className="btn" onClick={() => finish(true)}>Start with example data</button>
              <button className="btn primary" onClick={() => finish(false)}>Start</button>
            </footer>
          </>
        )}
      </div>
    </Modal>
  )
}
