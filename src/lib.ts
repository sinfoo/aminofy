// Pure helpers. No DOM, no store: runs under `node --test`.
import type { Ev, Preset, Session, Task } from './types'

export const pad = (n: number) => String(n).padStart(2, '0')
export const dateKey = (d: Date | number = new Date()) => {
  const x = new Date(d)
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`
}
export const parseKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const addDays = (k: string, n: number) => {
  const d = parseKey(k)
  d.setDate(d.getDate() + n)
  return dateKey(d)
}
/** Monday of the week containing k. */
export const weekStart = (k: string) => addDays(k, -((parseKey(k).getDay() + 6) % 7))
export const daysBetween = (a: string, b: string) =>
  Math.round((parseKey(b).getTime() - parseKey(a).getTime()) / 864e5)
export const hm = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}
export const toHM = (min: number) => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`
export const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(s / 3600)
  return (h ? h + ':' : '') + pad(Math.floor((s % 3600) / 60)) + ':' + pad(s % 60)
}
export const dur = (min: number) => {
  min = Math.round(min)
  return min < 60 ? `${min}m` : `${Math.floor(min / 60)}h${min % 60 ? ` ${min % 60}m` : ''}`
}
export const niceDate = (k: string, today = dateKey()) => {
  const n = daysBetween(today, k)
  if (n === 0) return 'Today'
  if (n === 1) return 'Tomorrow'
  if (n === -1) return 'Yesterday'
  return parseKey(k).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
}
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

// ---------- quick add ----------
const DOW = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
export interface QuickAdd { title: string; subject?: string; priority: 1 | 2 | 3; due?: string; est: number; repeat: 'none' | 'daily' | 'weekly' }
/** "Read ch.4 #physics !high @fri ~2 *weekly" → structured task. */
export function parseQuickAdd(text: string, today = dateKey()): QuickAdd {
  const out: QuickAdd = { title: '', priority: 2, est: 1, repeat: 'none' }
  const rest: string[] = []
  for (const w of text.trim().split(/\s+/)) {
    const v = w.slice(1).toLowerCase()
    if (w[0] === '#' && v) out.subject = v
    else if (w[0] === '!' && ['high', 'h', '3'].includes(v)) out.priority = 3
    else if (w[0] === '!' && ['med', 'm', '2'].includes(v)) out.priority = 2
    else if (w[0] === '!' && ['low', 'l', '1'].includes(v)) out.priority = 1
    else if (w[0] === '~' && /^\d+$/.test(v)) out.est = Math.min(20, Math.max(1, +v))
    else if (w[0] === '*' && (v === 'daily' || v === 'weekly')) out.repeat = v
    else if (w[0] === '@' && v === 'today') out.due = today
    else if (w[0] === '@' && v === 'tomorrow') out.due = addDays(today, 1)
    else if (w[0] === '@' && /^\d{4}-\d{2}-\d{2}$/.test(v)) out.due = v
    else if (w[0] === '@' && DOW.includes(v.slice(0, 3))) {
      const diff = (DOW.indexOf(v.slice(0, 3)) - parseKey(today).getDay() + 7) % 7
      out.due = addDays(today, diff || 7)
    } else rest.push(w)
  }
  out.title = rest.join(' ')
  return out
}

// ---------- timetable ----------
/** Is version `a` (x.y.z) newer than `b`? */
export const newer = (a: string, b: string) => {
  const x = a.split('.').map(Number), y = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0)
  return false
}

export const eventsOn = (events: Ev[], key: string) =>
  events
    .filter(e => e.date === key || (e.repeat === 'weekly' && e.date <= key && parseKey(e.date).getDay() === parseKey(key).getDay()))
    .sort((a, b) => hm(a.start) - hm(b.start))

export const overlaps = (a: { start: string; end: string }, b: { start: string; end: string }) =>
  hm(a.start) < hm(b.end) && hm(b.start) < hm(a.end)

export interface Block { taskId: string; title: string; subjectId?: string; start: string; end: string }
/** Greedy day planner: most important + soonest-due tasks into the first free gaps. */
export function planDay(tasks: Task[], busy: { start: string; end: string }[], from = 8 * 60, to = 22 * 60, gap = 10): Block[] {
  const taken = busy.map(b => [hm(b.start), hm(b.end)]).sort((a, b) => a[0] - b[0])
  const queue = tasks
    .filter(t => t.status !== 'done')
    .sort((a, b) => b.priority - a.priority || (a.due ?? '9999').localeCompare(b.due ?? '9999'))
  const out: Block[] = []
  let cursor = from
  for (const t of queue) {
    const len = Math.min(120, Math.max(25, (t.est - t.pomos > 0 ? t.est - t.pomos : 1) * 25))
    for (;;) {
      const hit = taken.find(([s, e]) => cursor < e && s < cursor + len)
      if (!hit) break
      cursor = hit[1] + gap
    }
    if (cursor + len > to) break
    out.push({ taskId: t.id, title: t.title, subjectId: t.subjectId, start: toHM(cursor), end: toHM(cursor + len) })
    taken.push([cursor, cursor + len])
    cursor += len + gap
  }
  return out
}

// ---------- progress ----------
export function streak(days: Set<string>, today = dateKey()) {
  let k = days.has(today) ? today : addDays(today, -1)
  let n = 0
  while (days.has(k)) { n++; k = addDays(k, -1) }
  return n
}
export const minutesByDay = (sessions: Session[]) => {
  const m = new Map<string, number>()
  for (const s of sessions) m.set(dateKey(s.start), (m.get(dateKey(s.start)) ?? 0) + s.minutes)
  return m
}
/** Leitner boxes 1..5: right answer moves up, wrong goes back to box 1. */
export function leitner(box: number, ok: boolean, today = dateKey()) {
  const next = ok ? Math.min(5, box + 1) : 1
  return { box: next, due: addDays(today, ok ? [0, 1, 2, 4, 8, 16][next] : 0) }
}
export function level(xp: number) {
  const lvl = Math.floor(Math.sqrt(xp / 100)) + 1
  const floor = (lvl - 1) ** 2 * 100, ceil = lvl ** 2 * 100
  return { lvl, into: xp - floor, need: ceil - floor }
}
export const nextRepeat = (due: string | undefined, repeat: 'daily' | 'weekly', today = dateKey()) => {
  const step = repeat === 'daily' ? 1 : 7
  let k = addDays(due ?? today, step)
  while (k <= today) k = addDays(k, step)
  return k
}

// ---------- content ----------
export const PRESETS: Preset[] = [
  { id: 'classic', name: 'Pomodoro', focus: 25, short: 5, long: 15, hint: 'The classic. Good for getting started.' },
  { id: 'deep', name: 'Deep work', focus: 50, short: 10, long: 30, hint: 'Long stretches for problem sets and writing.' },
  { id: 'desk', name: 'Steady', focus: 52, short: 17, long: 30, hint: 'Longer breaks, steady all-day pace.' },
  { id: 'balanced', name: 'Class period', focus: 45, short: 15, long: 30, hint: 'One school period, one real break.' },
  { id: 'ultra', name: 'Ultradian', focus: 90, short: 20, long: 30, hint: 'One full 90-minute body cycle.' },
  { id: 'sprint', name: 'Sprint', focus: 15, short: 3, long: 10, hint: 'Short bursts when motivation is low.' },
  { id: 'flow', name: 'Flowtime', focus: 0, short: 5, long: 15, hint: 'No countdown. Stop when focus fades; break is a fifth of the time you worked.' },
  { id: 'custom', name: 'Custom', focus: 30, short: 5, long: 15, hint: 'Your own lengths.' },
]
export const SUBJECT_COLORS = ['#2068E0', '#E0431B', '#0B8A63', '#D42A8C', '#B86E00', '#6B4FD8', '#0E7F9A', '#5B6470']
export const ACCENTS = ['#5B46C9', '#1F6FE0', '#0B8A63', '#D9480F', '#C2257E', '#15161A']
export const LEVELS = ['Middle school', 'High school', 'University', 'Graduate school', 'Self-taught'] as const
export const STUDY_TIMES = ['Morning', 'Afternoon', 'Evening', 'Night'] as const
export const AMBIENT = ['off', 'brown', 'pink', 'white', 'rain'] as const
export type Ambient = (typeof AMBIENT)[number]

export const TIPS = [
  'Start with the task you are avoiding. Twenty-five minutes of it is enough.',
  'Close the book and write down everything you remember. That is active recall.',
  'Teach the idea out loud as if to a ten-year-old. Gaps show up fast.',
  'Review yesterday’s notes before starting anything new.',
  'Put the phone in another room. Out of reach beats willpower.',
  'One subject per session. Switching costs more than it feels like.',
  'Plan tomorrow tonight. Decisions are cheaper when you are not tired.',
  'Sleep is when memory gets saved. Do not trade it for one more chapter.',
  'Mix problem types in one session. It is harder now and better on exam day.',
  'A bad session still counts. Show up and keep the streak.',
  'Drink water before reaching for coffee.',
  'Past papers under real time limits beat rereading every time.',
  'Write the question you could not answer on a flashcard right away.',
  'Break a big objective into milestones you can finish in one sitting.',
  'Stand up during breaks. Looking at another screen is not a break.',
  'If you are stuck for ten minutes, write down exactly what you do not understand.',
  'Study the hardest subject at your best hour. Check Stats to find it.',
  'Finish each session by writing the very next step.',
  'Space reviews out: one day, two days, four days, a week.',
  'Reward finished rounds, not hours sat at the desk.',
]
export const BREAK_TIPS = [
  'Stand up and stretch your shoulders and neck.',
  'Look at something far away for twenty seconds.',
  'Refill your water.',
  'Walk to another room and back.',
  'Take ten slow breaths.',
  'Open a window for fresh air.',
  'Tidy one thing on your desk.',
]
export const TECHNIQUES = [
  { name: 'Pomodoro', presetId: 'classic', summary: 'Work in short fixed rounds with a break after each.', steps: ['Pick one task.', 'Focus for 25 minutes.', 'Break for 5.', 'After four rounds, rest 15 to 30 minutes.'] },
  { name: 'Active recall', summary: 'Pull the answer from memory instead of rereading it.', steps: ['Read a section once.', 'Close it and write what you remember.', 'Check what you missed.', 'Turn misses into flashcards.'] },
  { name: 'Spaced repetition', summary: 'Review just before you would forget.', steps: ['Make cards for facts you must keep.', 'Review due cards every day.', 'Right answers come back later, wrong ones tomorrow.'] },
  { name: 'Feynman technique', summary: 'If you cannot explain it simply, you do not know it yet.', steps: ['Write the concept at the top of a page.', 'Explain it in plain words.', 'Find where you got vague.', 'Go back to the source and simplify again.'] },
  { name: 'Flowtime', presetId: 'flow', summary: 'Work until focus drops, then rest in proportion.', steps: ['Start a count-up timer.', 'Stop when attention fades.', 'Break for a fifth of the time worked.'] },
  { name: 'Deep work blocks', presetId: 'deep', summary: 'Fifty protected minutes for demanding work.', steps: ['Block the time in your timetable.', 'Silence everything.', 'One task only.', 'Ten minutes fully away after.'] },
  { name: 'Interleaving', summary: 'Mix topics or problem types in one session.', steps: ['Pick two or three related topics.', 'Rotate every 20 to 30 minutes.', 'Expect it to feel harder. That is the point.'] },
  { name: 'Eisenhower matrix', summary: 'Sort by urgent and important before choosing what to do.', steps: ['Do urgent and important now.', 'Schedule important but not urgent.', 'Shrink urgent but not important.', 'Drop the rest.'] },
  { name: 'SQ3R reading', summary: 'Survey, Question, Read, Recite, Review.', steps: ['Skim headings and summaries.', 'Turn headings into questions.', 'Read to answer them.', 'Recite answers without looking.', 'Review the next day.'] },
  { name: 'Two-minute start', summary: 'Beat procrastination by committing to two minutes.', steps: ['Open the material.', 'Do the smallest first step.', 'Keep going if it feels fine. It usually does.'] },
]

export interface Totals { totalMin: number; streak: number; tasksDone: number; sessions: number; objectivesDone: number; early: boolean; late: boolean; cards: number }
export const ACHIEVEMENTS: { name: string; hint: string; test: (t: Totals) => boolean }[] = [
  { name: 'First round', hint: 'Finish one focus session', test: t => t.sessions >= 1 },
  { name: 'Ten hours in', hint: 'Focus for 10 hours total', test: t => t.totalMin >= 600 },
  { name: 'Fifty hours in', hint: 'Focus for 50 hours total', test: t => t.totalMin >= 3000 },
  { name: 'Century', hint: 'Focus for 100 hours total', test: t => t.totalMin >= 6000 },
  { name: 'Three in a row', hint: 'Keep a 3-day streak', test: t => t.streak >= 3 },
  { name: 'Full week', hint: 'Keep a 7-day streak', test: t => t.streak >= 7 },
  { name: 'Unbroken month', hint: 'Keep a 30-day streak', test: t => t.streak >= 30 },
  { name: 'Ten done', hint: 'Complete 10 tasks', test: t => t.tasksDone >= 10 },
  { name: 'Hundred done', hint: 'Complete 100 tasks', test: t => t.tasksDone >= 100 },
  { name: 'Goal reached', hint: 'Reach a goal', test: t => t.objectivesDone >= 1 },
  { name: 'Early bird', hint: 'Start a session before 8:00', test: t => t.early },
  { name: 'Night owl', hint: 'Start a session after 22:00', test: t => t.late },
  { name: 'Card shark', hint: 'Have 25 flashcards', test: t => t.cards >= 25 },
]
