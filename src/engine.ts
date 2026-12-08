// Timers, alarms, sound and notifications. All time math uses wall-clock
// timestamps, so a throttled or sleeping window never drifts.
import { isPermissionGranted, requestPermission, sendNotification } from '@tauri-apps/plugin-notification'
import { PRESETS, clock, dateKey, eventsOn, hm, pad, type Ambient } from './lib'
import { useStore, type TimerState } from './store'
import type { Phase, Preset } from './types'

const get = useStore.getState
const set = useStore.setState
export const inTauri = '__TAURI_INTERNALS__' in window

export function preset(): Preset {
  const s = get().settings
  const p = PRESETS.find(x => x.id === s.presetId) ?? PRESETS[0]
  return p.id === 'custom' ? { ...p, ...s.custom } : p
}
export const isFlow = () => get().settings.presetId === 'flow' && get().timer.phase === 'focus'

/** What the big clock shows right now. */
export function timerView(t: TimerState, now: number) {
  if (get().settings.presetId === 'flow' && t.phase === 'focus') {
    const ms = t.elapsedMs + (t.running && t.startedAt ? now - t.startedAt : 0)
    return { ms, progress: (ms % 3_600_000) / 3_600_000, countUp: true }
  }
  const ms = t.running && t.endAt ? Math.max(0, t.endAt - now) : t.remainingMs
  return { ms, progress: t.totalMs ? 1 - ms / t.totalMs : 0, countUp: false }
}
const focusedMs = (t: TimerState, now: number) => {
  const v = timerView(t, now)
  return v.countUp ? v.ms : t.totalMs - v.ms
}

export function timerStart() {
  const t = get().timer, now = Date.now()
  if (t.running) return
  set({ timer: isFlow() ? { ...t, running: true, startedAt: now } : { ...t, running: true, endAt: now + t.remainingMs }, rateId: null })
}
export function timerPause() {
  const t = get().timer, now = Date.now()
  if (!t.running) return
  set({ timer: isFlow() ? { ...t, running: false, elapsedMs: t.elapsedMs + now - (t.startedAt ?? now), startedAt: null } : { ...t, running: false, remainingMs: Math.max(0, (t.endAt ?? now) - now), endAt: null } })
}
export const timerToggle = () => (get().timer.running ? timerPause() : timerStart())

function goPhase(phase: Phase, round: number, autoStart: boolean, ms?: number) {
  const total = ms ?? preset()[phase] * 60000
  const t = get().timer
  set({ timer: { ...t, phase, round, running: false, endAt: null, remainingMs: total, totalMs: total, startedAt: null, elapsedMs: 0, distractions: 0 } })
  if (autoStart) timerStart()
}
/** Back to a fresh focus phase with the current preset's length. */
export const timerReset = () => goPhase('focus', get().timer.round, false)
export function setPreset(id: string) {
  get().set({ presetId: id })
  goPhase('focus', 1, false)
}
export function timerExtend(min: number) {
  const t = get().timer
  if (isFlow()) return
  set({ timer: { ...t, totalMs: t.totalMs + min * 60000, remainingMs: t.remainingMs + min * 60000, endAt: t.endAt ? t.endAt + min * 60000 : null } })
}

function logFocus(ms: number) {
  const minutes = Math.round(ms / 60000)
  if (minutes < 1) return
  const s = get(), t = s.timer
  const task = s.tasks.find(x => x.id === t.taskId)
  const id = s.add('sessions', { start: Date.now() - ms, minutes, subjectId: task?.subjectId ?? t.subjectId, taskId: task?.id, mode: s.settings.presetId, distractions: t.distractions })
  if (task) s.update('tasks', task.id, { pomos: task.pomos + 1 })
  set({ rateId: id })
}

/** End the current phase. `natural` = the clock ran out (ring + notify). */
export function timerFinish(natural: boolean) {
  const s = get(), t = s.timer, st = s.settings, now = Date.now()
  if (t.phase === 'focus') {
    const ms = focusedMs(t, now)
    const flow = isFlow()
    logFocus(ms)
    if (flow) goPhase('short', t.round, st.autoStart, Math.max(60000, Math.round(ms / 5)))
    else goPhase(t.round % st.rounds === 0 ? 'long' : 'short', t.round, st.autoStart)
    if (natural) { chime(); notify('Focus round done', 'Step away for a break.') }
  } else {
    goPhase('focus', t.round + 1, st.autoStart)
    if (natural) { chime(); notify('Break over', 'Ready for the next round?') }
  }
}

// ---------- stopwatch + countdown ----------
export const swElapsed = (now: number) => { const w = get().stopwatch; return w.elapsedMs + (w.running ? now - w.startAt : 0) }
export const swToggle = () => { const w = get().stopwatch, now = Date.now(); set({ stopwatch: w.running ? { ...w, running: false, elapsedMs: w.elapsedMs + now - w.startAt } : { ...w, running: true, startAt: now } }) }
export const swLap = () => { const w = get().stopwatch; set({ stopwatch: { ...w, laps: [...w.laps, swElapsed(Date.now())] } }) }
export const swReset = () => set({ stopwatch: { running: false, startAt: 0, elapsedMs: 0, laps: [] } })

export const cdRemaining = (now: number) => { const c = get().countdown; return c.running ? Math.max(0, c.endAt - now) : c.remainingMs }
export const cdSet = (min: number) => set({ countdown: { running: false, endAt: 0, remainingMs: min * 60000, totalMs: min * 60000 } })
export const cdToggle = () => {
  const c = get().countdown, now = Date.now()
  if (c.running) set({ countdown: { ...c, running: false, remainingMs: Math.max(0, c.endAt - now) } })
  else if (c.remainingMs > 0) set({ countdown: { ...c, running: true, endAt: now + c.remainingMs } })
}

// ---------- tick ----------
const reminded = new Set<string>()
export function tick() {
  const s = get(), now = Date.now()
  if (s.timer.running && !isFlow() && s.timer.endAt && now >= s.timer.endAt) timerFinish(true)

  if (s.countdown.running && now >= s.countdown.endAt) {
    set({ countdown: { ...s.countdown, running: false, remainingMs: 0 } })
    chime(3); notify('Timer done', 'Your countdown finished.'); s.say('Timer done')
  }

  const d = new Date(now), key = dateKey(d), hhmm = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  for (const a of s.alarms)
    if (a.on && a.time === hhmm && a.lastFired !== key + hhmm && (a.days.length === 0 || a.days.includes(d.getDay()))) {
      s.update('alarms', a.id, { lastFired: key + hhmm, on: a.days.length > 0 })
      chime(4); notify(a.label || 'Alarm', `It is ${a.time}.`); s.say(`Alarm: ${a.label || a.time}`)
    }

  const mins = d.getHours() * 60 + d.getMinutes()
  for (const e of eventsOn(s.events, key))
    if (hm(e.start) - mins === 10 && !reminded.has(key + e.id)) {
      reminded.add(key + e.id)
      notify(`${e.title} in 10 minutes`, [e.start, e.location].filter(Boolean).join(' · '))
    }

  const t = get().timer
  document.title = t.running ? `${clock(timerView(t, now).ms)} · ${t.phase === 'focus' ? 'Focus' : 'Break'}` : 'Studentify'
}

// ---------- notifications ----------
export async function notify(title: string, body: string) {
  if (!get().settings.notify) return
  try {
    if (inTauri) {
      if (!(await isPermissionGranted()) && (await requestPermission()) !== 'granted') return
      sendNotification({ title, body })
    } else if ('Notification' in window) {
      if (Notification.permission === 'default') await Notification.requestPermission()
      if (Notification.permission === 'granted') new Notification(title, { body })
    }
  } catch { /* a missed toast must never break the timer */ }
}

// ---------- sound (Web Audio, no asset files) ----------
let ctx: AudioContext | undefined
const ac = () => (ctx ??= new AudioContext())

export function chime(times = 2) {
  if (!get().settings.sound) return
  try {
    const c = ac()
    const notes = [659.25, 880, 1108.73]
    for (let r = 0; r < times; r++)
      notes.forEach((f, i) => {
        const at = c.currentTime + r * 0.75 + i * 0.16
        const o = c.createOscillator(), g = c.createGain()
        o.type = 'sine'; o.frequency.value = f
        g.gain.setValueAtTime(0.0001, at)
        g.gain.exponentialRampToValueAtTime(0.25, at + 0.02)
        g.gain.exponentialRampToValueAtTime(0.0001, at + 0.6)
        o.connect(g).connect(c.destination)
        o.start(at); o.stop(at + 0.65)
      })
  } catch { /* no audio device */ }
}

let amb: { src: AudioBufferSourceNode; gain: GainNode } | null = null
export function setAmbient(kind: Ambient, vol = get().ambientVol) {
  set({ ambient: kind, ambientVol: vol })
  if (amb && kind !== 'off' && amb.src.buffer && (amb.src as unknown as { kind?: string }).kind === kind) { amb.gain.gain.value = vol; return }
  amb?.src.stop(); amb = null
  if (kind === 'off') return
  const c = ac(), n = c.sampleRate * 4
  const buf = c.createBuffer(2, n, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    let last = 0, b0 = 0, b1 = 0, b2 = 0
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1
      if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5 }
      else if (kind === 'pink') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2 }
      else d[i] = w * (kind === 'rain' ? 0.5 : 0.3)
    }
  }
  const src = c.createBufferSource(), gain = c.createGain()
  src.buffer = buf; src.loop = true; gain.gain.value = vol
  ;(src as unknown as { kind: string }).kind = kind
  if (kind === 'rain') {
    const hp = c.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 2400; hp.Q.value = 0.4
    src.connect(hp).connect(gain)
  } else src.connect(gain)
  gain.connect(c.destination)
  src.start()
  amb = { src, gain }
}
