// Run: npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addDays, clock, eventsOn, leitner, level, newer, nextRepeat, parseQuickAdd, planDay, streak, weekStart } from './lib.ts'

test('dates', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(weekStart('2026-12-09'), '2026-12-07') // Wednesday → Monday
  assert.equal(weekStart('2026-12-13'), '2026-12-07') // Sunday → Monday
  assert.equal(clock(61_000), '01:01')
  assert.equal(clock(3_600_000), '1:00:00')
})

test('quick add tokens', () => {
  const q = parseQuickAdd('Read ch.4 #Physics !high @fri ~3 *weekly', '2026-12-09')
  assert.deepEqual(q, { title: 'Read ch.4', subject: 'physics', priority: 3, due: '2026-12-11', est: 3, repeat: 'weekly' })
  assert.equal(parseQuickAdd('x @wed', '2026-12-09').due, '2026-12-16') // same weekday → next week
  assert.equal(parseQuickAdd('email a@b.c !!', '2026-12-09').title, 'email a@b.c !!')
})

test('weekly events repeat only forward on the same weekday', () => {
  const ev = { id: '1', title: 'Math', date: '2026-12-07', start: '09:00', end: '10:00', repeat: 'weekly' as const, kind: 'class' as const, location: '' }
  assert.equal(eventsOn([ev], '2026-12-14').length, 1)
  assert.equal(eventsOn([ev], '2026-12-15').length, 0)
  assert.equal(eventsOn([ev], '2026-11-30').length, 0)
})

test('streak counts back from today or yesterday', () => {
  assert.equal(streak(new Set(['2026-12-09', '2026-12-08', '2026-12-07']), '2026-12-09'), 3)
  assert.equal(streak(new Set(['2026-12-08', '2026-12-07']), '2026-12-09'), 2)
  assert.equal(streak(new Set(['2026-12-06']), '2026-12-09'), 0)
})

test('newer compares versions by number, not text', () => {
  assert.equal(newer('0.10.0', '0.9.3'), true)
  assert.equal(newer('0.4.1', '0.4.0'), true)
  assert.equal(newer('0.4.0', '0.4.0'), false)
  assert.equal(newer('0.3.9', '0.4.0'), false)
})

test('leitner', () => {
  assert.deepEqual(leitner(2, true, '2026-12-09'), { box: 3, due: '2026-12-13' })
  assert.deepEqual(leitner(4, false, '2026-12-09'), { box: 1, due: '2026-12-09' })
})

test('level thresholds', () => {
  assert.equal(level(0).lvl, 1)
  assert.equal(level(100).lvl, 2)
  assert.deepEqual(level(250), { lvl: 2, into: 150, need: 300 })
})

test('recurring task skips past dates', () => {
  assert.equal(nextRepeat('2026-12-01', 'weekly', '2026-12-09'), '2026-12-15')
  assert.equal(nextRepeat(undefined, 'daily', '2026-12-09'), '2026-12-10')
})

test('planDay avoids busy slots and orders by priority', () => {
  const t = (id: string, priority: 1 | 2 | 3, est = 2) =>
    ({ id, title: id, priority, est, pomos: 0, status: 'todo' as const, subtasks: [], notes: '', repeat: 'none' as const, createdAt: 0 })
  const plan = planDay([t('low', 1), t('high', 3)], [{ start: '08:30', end: '09:30' }], 8 * 60, 12 * 60)
  assert.deepEqual(plan.map(b => [b.taskId, b.start, b.end]), [['high', '09:40', '10:30'], ['low', '10:40', '11:30']])
  assert.equal(planDay([t('a', 3)], [], 8 * 60, 8 * 60 + 20).length, 0)
})
