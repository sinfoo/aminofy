import { useMemo } from 'react'
import { dateKey, level, minutesByDay, parseQuickAdd, streak, type Totals } from './lib'
import { useStore } from './store'

/** Everything the progress UI needs, computed once per data change. */
export function useTotals() {
  const sessions = useStore(s => s.sessions), tasks = useStore(s => s.tasks)
  const objectives = useStore(s => s.objectives), cards = useStore(s => s.cards)
  return useMemo(() => {
    const byDay = minutesByDay(sessions)
    const totalMin = sessions.reduce((a, s) => a + s.minutes, 0)
    const tasksDone = tasks.filter(t => t.status === 'done').length
    const objectivesDone = objectives.filter(o => o.done).length
    const totals: Totals = {
      totalMin, tasksDone, objectivesDone, sessions: sessions.length, cards: cards.length,
      streak: streak(new Set(byDay.keys())),
      early: sessions.some(s => new Date(s.start).getHours() < 8),
      late: sessions.some(s => new Date(s.start).getHours() >= 22),
    }
    const xp = totalMin + tasksDone * 10 + objectivesDone * 100
    return { ...totals, byDay, todayMin: byDay.get(dateKey()) ?? 0, xp, ...level(xp) }
  }, [sessions, tasks, objectives, cards])
}

/** Create a task from one line of text. Returns false if there is no title. */
export function addQuick(text: string, fallbackDue?: string) {
  const q = parseQuickAdd(text)
  if (!q.title) return false
  const s = useStore.getState()
  const subject = q.subject ? s.subjects.find(x => x.name.toLowerCase().replace(/\s+/g, '').startsWith(q.subject!)) : undefined
  s.add('tasks', { title: q.title, subjectId: subject?.id, priority: q.priority, due: q.due ?? fallbackDue, est: q.est, pomos: 0, status: 'todo', subtasks: [], notes: '', repeat: q.repeat, createdAt: Date.now() })
  return true
}
