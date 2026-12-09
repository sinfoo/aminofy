import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { addDays, dateKey, nextRepeat, uid, weekStart, type Ambient } from './lib'
import type { Alarm, Card, Ev, Grade, Habit, ID, Journal, Note, Objective, Phase, Session, Subject, Task, WeeklyReview } from './types'

export type View = 'home' | 'timetable' | 'tasks' | 'objectives' | 'focus' | 'habits' | 'study' | 'stats' | 'review' | 'settings'

export interface Data {
  subjects: Subject[]; tasks: Task[]; objectives: Objective[]; events: Ev[]; sessions: Session[]
  alarms: Alarm[]; habits: Habit[]; notes: Note[]; cards: Card[]; grades: Grade[]; journal: Journal[]; weeklyReviews: WeeklyReview[]
}
export type Coll = keyof Data
type Item<C extends Coll> = Data[C][number]

export interface Settings {
  name: string; theme: 'light' | 'dark' | 'auto'; accent: string; dailyGoalMin: number
  presetId: string; custom: { focus: number; short: number; long: number }; rounds: number
  autoStart: boolean; sound: boolean; notify: boolean; autoUpdate: boolean; collapsed: boolean; onboarded: boolean
  dayStart: number; dayEnd: number
  // profile
  age: number | null; school: string; level: string; field: string; studyTime: string; joined: string
}
export interface TimerState {
  phase: Phase; running: boolean; endAt: number | null; remainingMs: number; totalMs: number
  startedAt: number | null; elapsedMs: number; round: number; taskId?: ID; subjectId?: ID; distractions: number
}

interface State extends Data {
  settings: Settings
  timer: TimerState
  stopwatch: { running: boolean; startAt: number; elapsedMs: number; laps: number[] }
  countdown: { running: boolean; endAt: number; remainingMs: number; totalMs: number }
  view: View
  // not persisted
  ambient: Ambient; ambientVol: number
  toast: { msg: string; undo?: () => void } | null
  rateId: ID | null
  quickAdd: boolean
  fullscreen: boolean
  /** Newer released version, once an update check has found one. */
  latest: string | null
  go: (v: View) => void
  set: (p: Partial<Settings>) => void
  add: <C extends Coll>(c: C, item: Omit<Item<C>, 'id'> & { id?: ID }) => ID
  update: <C extends Coll>(c: C, id: ID, patch: Partial<Item<C>>) => void
  remove: (c: Coll, id: ID, label?: string) => void
  toggleTask: (id: ID) => void
  say: (msg: string, undo?: () => void) => void
  importData: (json: string) => void
  loadSample: () => void
  reset: () => void
}

export const emptyData = (): Data => ({ subjects: [], tasks: [], objectives: [], events: [], sessions: [], alarms: [], habits: [], notes: [], cards: [], grades: [], journal: [], weeklyReviews: [] })
const COLLS = Object.keys(emptyData()) as Coll[]

const defaults = {
  settings: {
    name: '', theme: 'light', accent: '#5B46C9', dailyGoalMin: 120, presetId: 'classic',
    custom: { focus: 30, short: 5, long: 15 }, rounds: 4, autoStart: false, sound: true, notify: true, autoUpdate: true,
    collapsed: false, onboarded: false, dayStart: 7, dayEnd: 23,
    age: null, school: '', level: '', field: '', studyTime: '', joined: '',
  } as Settings,
  timer: { phase: 'focus', running: false, endAt: null, remainingMs: 25 * 60000, totalMs: 25 * 60000, startedAt: null, elapsedMs: 0, round: 1, distractions: 0 } as TimerState,
  stopwatch: { running: false, startAt: 0, elapsedMs: 0, laps: [] as number[] },
  countdown: { running: false, endAt: 0, remainingMs: 10 * 60000, totalMs: 10 * 60000 },
  view: 'home' as View,
}

// The app was called Studentify before 0.3: carry saved data over to the new key once.
if (!localStorage.getItem('aminofy') && localStorage.getItem('studentify')) localStorage.setItem('aminofy', localStorage.getItem('studentify')!)

let toastTimer = 0

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      ...emptyData(),
      ...defaults,
      ambient: 'off', ambientVol: 0.4, toast: null, rateId: null, quickAdd: false, fullscreen: false, latest: null,
      go: view => set({ view }),
      set: p => set(s => ({ settings: { ...s.settings, ...p } })),
      add: (c, item) => {
        const id = item.id ?? uid()
        set(s => ({ [c]: [...s[c], { ...item, id }] }) as Partial<State>)
        return id
      },
      update: (c, id, patch) =>
        set(s => ({ [c]: (s[c] as { id: ID }[]).map(x => (x.id === id ? { ...x, ...patch } : x)) }) as Partial<State>),
      remove: (c, id, label) => {
        const before = get()[c]
        set({ [c]: (before as { id: ID }[]).filter(x => x.id !== id) } as Partial<State>)
        if (label) get().say(`${label} deleted`, () => set({ [c]: before } as Partial<State>))
      },
      toggleTask: id => {
        const t = get().tasks.find(x => x.id === id)
        if (!t) return
        const done = t.status !== 'done'
        const before = get().tasks
        get().update('tasks', id, { status: done ? 'done' : 'todo', doneAt: done ? Date.now() : undefined })
        if (done && t.repeat !== 'none')
          get().add('tasks', { ...t, id: undefined, status: 'todo', doneAt: undefined, pomos: 0, due: nextRepeat(t.due, t.repeat), subtasks: t.subtasks.map(s => ({ ...s, done: false })), createdAt: Date.now() })
        if (done) get().say('Done. One less thing to carry.', () => set({ tasks: before }))
      },
      say: (msg, undo) => {
        clearTimeout(toastTimer)
        set({ toast: { msg, undo } })
        toastTimer = window.setTimeout(() => set({ toast: null }), 5000)
      },
      importData: json => {
        // Trust boundary: a backup file. Accept only known keys with the right shape.
        const raw = JSON.parse(json)
        if (!raw || typeof raw !== 'object' || !['aminofy', 'studentify'].includes(raw.app)) throw new Error('Not an Aminofy backup file')
        const next: Partial<State> = {}
        for (const c of COLLS) if (Array.isArray(raw[c])) (next as Record<string, unknown>)[c] = raw[c].filter((x: unknown) => x && typeof (x as { id?: unknown }).id === 'string')
        if (raw.settings && typeof raw.settings === 'object') next.settings = { ...defaults.settings, ...raw.settings, onboarded: true }
        set(next)
      },
      loadSample: () => set(sample()),
      reset: () => set({ ...emptyData(), ...defaults, settings: { ...defaults.settings, onboarded: false } }),
    }),
    {
      name: 'aminofy',
      version: 1,
      // New settings fields must get their defaults for people upgrading from an older build.
      merge: (saved, current) => {
        const p = (saved ?? {}) as Partial<State>
        const settings = { ...current.settings, ...p.settings }
        if (settings.accent === '#6A4CF0') settings.accent = defaults.settings.accent
        return { ...current, ...p, settings, weeklyReviews: p.weeklyReviews ?? [] }
      },
      // ponytail: whole state as one localStorage JSON blob (fine to ~5 MB, years of sessions).
      // Move to tauri-plugin-sql / SQLite if attachments or sync ever arrive.
      partialize: s => {
        const { ambient, ambientVol, toast, rateId, quickAdd, fullscreen, latest, ...keep } = s
        return keep
      },
    },
  ),
)

export const exportJson = () => {
  const s = useStore.getState()
  const out: Record<string, unknown> = { app: 'aminofy', version: 1, exportedAt: new Date().toISOString(), settings: s.settings }
  for (const c of COLLS) out[c] = s[c]
  return JSON.stringify(out, null, 2)
}

function sample(): Partial<State> {
  const today = dateKey(), mon = weekStart(today)
  const sub = (name: string, color: string, weeklyTargetH: number): Subject => ({ id: uid(), name, color, weeklyTargetH })
  const [math, phys, lit, cs] = [sub('Mathematics', '#2068E0', 6), sub('Physics', '#E0431B', 5), sub('Literature', '#D42A8C', 3), sub('Computer Science', '#0B8A63', 4)]
  const task = (title: string, s: Subject, priority: 1 | 2 | 3, dueIn: number, est: number, subtasks: string[] = []): Task => ({
    id: uid(), title, subjectId: s.id, priority, due: addDays(today, dueIn), est, pomos: 0, status: 'todo',
    subtasks: subtasks.map(t => ({ id: uid(), title: t, done: false })), notes: '', repeat: 'none', createdAt: Date.now(),
  })
  const ev = (title: string, s: Subject, day: number, start: string, end: string, location: string): Ev => ({
    id: uid(), title, subjectId: s.id, date: addDays(mon, day - 7), start, end, repeat: 'weekly', kind: 'class', location,
  })
  const sessions: Session[] = []
  for (let d = 13; d >= 0; d--)
    if (d % 5 !== 3)
      for (let i = 0; i < 1 + ((d * 7) % 3); i++) {
        const at = new Date(); at.setDate(at.getDate() - d); at.setHours(9 + i * 3 + (d % 2), 0, 0, 0)
        if (at.getTime() < Date.now()) sessions.push({ id: uid(), start: at.getTime(), minutes: [25, 50, 45][(d + i) % 3], subjectId: [math, phys, lit, cs][(d + i) % 4].id, mode: 'classic', distractions: 0 })
      }
  return {
    subjects: [math, phys, lit, cs],
    tasks: [
      task('Problem set 6: integration by parts', math, 3, 0, 3, ['Exercises 1–8', 'Exercises 9–15', 'Check answers']),
      task('Lab report: pendulum experiment', phys, 3, 2, 4, ['Tidy data table', 'Plot period vs length', 'Write discussion']),
      task('Read “The Stranger”, part one', lit, 2, 4, 3),
      task('Binary search tree implementation', cs, 2, 1, 2),
      task('Revise kinematics formulas', phys, 1, 6, 1),
    ],
    objectives: [
      { id: uid(), title: 'Calculus final exam', subjectId: math.id, deadline: addDays(today, 24), why: 'Needs a 15/20 to keep the scholarship.', kind: 'exam', targetHours: 30, done: false, createdAt: Date.now() - 14 * 864e5,
        milestones: [{ id: uid(), title: 'Finish limits and derivatives review', due: addDays(today, -3), done: true }, { id: uid(), title: 'All integration techniques', due: addDays(today, 6), done: false }, { id: uid(), title: 'Three past papers under time', due: addDays(today, 18), done: false }] },
      { id: uid(), title: 'Ship the CS semester project', subjectId: cs.id, deadline: addDays(today, 40), why: '', kind: 'project', targetHours: 20, done: false, createdAt: Date.now() - 7 * 864e5,
        milestones: [{ id: uid(), title: 'Data model done', due: addDays(today, 5), done: false }, { id: uid(), title: 'Working demo', due: addDays(today, 25), done: false }, { id: uid(), title: 'Report written', due: addDays(today, 36), done: false }] },
    ],
    events: [
      ev('Calculus lecture', math, 0, '08:30', '10:00', 'Hall A'), ev('Physics lecture', phys, 0, '10:15', '11:45', 'Hall C'),
      ev('Algorithms', cs, 1, '09:00', '10:30', 'Lab 2'), ev('Literature seminar', lit, 1, '14:00', '15:30', 'Room 12'),
      ev('Calculus tutorial', math, 2, '10:15', '11:45', 'Room 4'), ev('Physics lab', phys, 3, '13:30', '16:30', 'Lab P1'),
      ev('Algorithms lab', cs, 4, '08:30', '10:00', 'Lab 2'),
    ],
    sessions,
    habits: [{ id: uid(), name: 'Review flashcards', log: [addDays(today, -1), addDays(today, -2)] }, { id: uid(), name: 'Read 20 pages', log: [addDays(today, -1)] }, { id: uid(), name: 'In bed by 23:30', log: [] }],
    cards: [
      { id: uid(), deck: 'Calculus', front: '∫ u dv = ?', back: 'uv − ∫ v du', box: 1, due: today },
      { id: uid(), deck: 'Calculus', front: 'd/dx sin x', back: 'cos x', box: 2, due: today },
      { id: uid(), deck: 'Physics', front: 'Period of a simple pendulum', back: 'T = 2π√(L/g)', box: 1, due: today },
    ],
    notes: [{ id: uid(), title: 'Integration by parts: when to use it', body: 'Product of two functions where one gets simpler when differentiated.\n\nLIATE order for choosing u: Log, Inverse trig, Algebraic, Trig, Exponential.', subjectId: math.id, updatedAt: Date.now() }],
    grades: [{ id: uid(), name: 'Midterm', subjectId: math.id, score: 14, max: 20, weight: 2 }, { id: uid(), name: 'Lab 1', subjectId: phys.id, score: 16.5, max: 20, weight: 1 }],
    alarms: [{ id: uid(), time: '07:00', label: 'Wake up', days: [1, 2, 3, 4, 5], on: true }],
  }
}
