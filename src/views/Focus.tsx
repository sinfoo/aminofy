import { useEffect, useState } from 'react'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { AlarmClock, Maximize, Pause, Play, Plus, Trash2 } from 'lucide-react'
import { cdRemaining, cdSet, cdToggle, inTauri, isFlow, preset, setAmbient, setPreset, swElapsed, swLap, swReset, swToggle, timerExtend, timerFinish, timerReset, timerToggle, timerView } from '../engine'
import { AMBIENT, BREAK_TIPS, PRESETS, clock, dateKey, dur, pad } from '../lib'
import { useStore } from '../store'
import { Empty, Field, Ring, Seg, SubjectSelect, SubjectTag, formData, useNow } from '../ui'

const TABS = [['pomodoro', 'Focus timer'], ['stopwatch', 'Stopwatch'], ['timer', 'Countdown'], ['alarms', 'Alarms']] as const
type Tab = (typeof TABS)[number][0]
const PHASE = { focus: 'Focus', short: 'Short break', long: 'Long break' }
const LIMIT = { focus: 180, short: 60, long: 60 }

export default function Focus() {
  const [tab, setTab] = useState<Tab>('pomodoro')
  return (
    <div className="col gap-l">
      <Seg options={TABS} value={tab} onChange={setTab} label="Timer type" />
      {tab === 'pomodoro' && <Pomodoro />}
      {tab === 'stopwatch' && <Stopwatch />}
      {tab === 'timer' && <Countdown />}
      {tab === 'alarms' && <Alarms />}
    </div>
  )
}

function Dial({ size, stroke, label }: { size: number; stroke: number; label?: string }) {
  const t = useStore(s => s.timer), rounds = useStore(s => s.settings.rounds)
  const now = useNow(250)
  const v = timerView(t, now)
  return (
    <Ring value={v.countUp ? v.progress : 1 - v.progress} size={size} stroke={stroke} color={t.phase === 'focus' ? 'var(--accent)' : 'var(--ok)'}>
      <div>
        <div className="eyebrow">{label ?? PHASE[t.phase]}{v.countUp ? ' · counting up' : ''}</div>
        <div className="dial-time" role="timer">{clock(v.ms)}</div>
        <div className="rounds" title={`Round ${t.round}`}>
          {Array.from({ length: rounds }, (_, i) => <i key={i} className={i < ((t.round - 1) % rounds) + (t.phase === 'focus' ? 0 : 1) ? 'on' : ''} />)}
        </div>
      </div>
    </Ring>
  )
}

function Controls({ xl }: { xl?: boolean }) {
  const t = useStore(s => s.timer)
  const flow = isFlow()
  return (
    <div className="row center">
      <button className="btn" onClick={() => timerExtend(5)} disabled={flow}>+5 min</button>
      <button className={'btn primary round' + (xl ? ' xl' : '')} onClick={timerToggle} aria-label={t.running ? 'Pause' : t.phase === 'focus' ? 'Start focus' : 'Start break'}>
        {t.running ? <Pause size={24} /> : <Play size={24} />}
      </button>
      <button className="btn" onClick={() => timerFinish(false)} title="End this phase now">{flow ? 'Finish' : 'Skip'}</button>
    </div>
  )
}

function Rate() {
  const rateId = useStore(s => s.rateId), update = useStore(s => s.update)
  if (!rateId) return null
  return (
    <div className="col center gap-s" role="group" aria-label="Rate your focus">
      <span className="ink2">How was that round?</span>
      <div className="row gap-s">
        {[1, 2, 3, 4, 5].map(n => <button key={n} className="chip num" aria-label={`${n} of 5`} onClick={() => { update('sessions', rateId, { rating: n }); useStore.setState({ rateId: null }) }}>{n}</button>)}
      </div>
    </div>
  )
}

const distracted = () => { const t = useStore.getState().timer; useStore.setState({ timer: { ...t, distractions: t.distractions + 1 } }) }

/** Full-screen focus: the timer and nothing else. Esc leaves, Space toggles. */
export function FocusFull() {
  const t = useStore(s => s.timer), rounds = useStore(s => s.settings.rounds)
  const task = useStore(s => s.tasks.find(x => x.id === s.timer.taskId))
  const leave = () => useStore.setState({ fullscreen: false })
  useNow(1000) // keeps the dial size in step with the window
  useEffect(() => {
    if (inTauri) getCurrentWindow().setFullscreen(true).catch(() => {})
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) leave() }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); if (inTauri) getCurrentWindow().setFullscreen(false).catch(() => {}) }
  }, [])
  const size = Math.round(Math.min(360, innerWidth * 0.7, innerHeight * 0.44))
  return (
    <div className="full" role="dialog" aria-label="Full-screen focus">
      <button className="btn leave" onClick={leave}>Leave full screen<span className="kbd">Esc</span></button>
      <div className="col center" style={{ gap: 22, padding: 20 }}>
        <Dial size={size} stroke={2.5} label={t.phase === 'focus' ? `Focus · round ${((t.round - 1) % rounds) + 1} of ${rounds}` : PHASE[t.phase]} />
        <h2 style={{ fontSize: 20, fontWeight: 700, maxWidth: 560 }}>{t.phase === 'focus' ? task?.title ?? 'Free focus' : BREAK_TIPS[t.round % BREAK_TIPS.length]}</h2>
        <Rate />
        <Controls xl />
        {t.phase === 'focus' && <button className="btn link muted" onClick={distracted}>I got distracted · {t.distractions}</button>}
      </div>
    </div>
  )
}

function Pomodoro() {
  const s = useStore()
  const t = s.timer, st = s.settings
  const [pinned, setPinned] = useState(false)
  const today = s.sessions.filter(x => dateKey(x.start) === dateKey()).reverse()
  const open = s.tasks.filter(x => x.status !== 'done')
  const p = preset()
  const pin = () => { const on = !pinned; setPinned(on); if (inTauri) getCurrentWindow().setAlwaysOnTop(on).catch(() => {}); else s.say('Keeping the window on top works in the desktop app') }

  return (
    <div className="panes">
      <div className="card pad col center p3" style={{ gap: 20 }}>
        <div className="row wrap gap-s center">
          {PRESETS.map(x => (
            <button key={x.id} className={'chip' + (st.presetId === x.id ? ' on' : '')} aria-pressed={st.presetId === x.id} onClick={() => setPreset(x.id)} disabled={t.running} title={x.hint}>
              {x.name}{x.id === 'custom' ? <span className="n">{st.custom.focus} / {st.custom.short}</span> : x.focus ? <span className="n">{x.focus} / {x.short}</span> : null}
            </button>
          ))}
        </div>
        {st.presetId === 'custom' && (
          <div className="row" style={{ maxWidth: 420 }}>
            {(['focus', 'short', 'long'] as const).map(k => (
              <Field key={k} label={`${k === 'focus' ? 'Focus' : PHASE[k]} (min)`} grow>
                <input className="input" type="number" min={1} max={LIMIT[k]} value={st.custom[k]} disabled={t.running}
                  onChange={e => { s.set({ custom: { ...st.custom, [k]: Math.min(LIMIT[k], Math.max(1, Math.round(+e.target.value) || 1)) } }); timerReset() }} />
              </Field>
            ))}
          </div>
        )}
        <Dial size={250} stroke={4} />
        <Controls />
        <Rate />
        {t.phase !== 'focus' && <p className="ink2">{BREAK_TIPS[t.round % BREAK_TIPS.length]}</p>}
        <div className="row wrap center">
          <span className="ink2">Working on</span>
          <select className="input" style={{ width: 240 }} value={t.taskId ?? ''} onChange={e => useStore.setState({ timer: { ...t, taskId: e.target.value || undefined } })} aria-label="Task">
            <option value="">No specific task</option>
            {open.map(x => <option key={x.id} value={x.id}>{x.title}</option>)}
          </select>
          {!t.taskId && <div style={{ width: 170 }}><SubjectSelect value={t.subjectId} onChange={v => useStore.setState({ timer: { ...t, subjectId: v } })} /></div>}
          <button className="btn soft" onClick={() => useStore.setState({ fullscreen: true })}><Maximize size={15} />Full screen</button>
        </div>
        <div className="row wrap center small" style={{ gap: 18 }}>
          <button className="btn link muted" onClick={timerReset}>Reset round</button>
          {t.phase === 'focus' && <button className="btn link muted" onClick={distracted}>I got distracted · {t.distractions}</button>}
          <button className={'btn link' + (pinned ? '' : ' muted')} onClick={pin} aria-pressed={pinned}>{pinned ? 'Kept on top' : 'Keep on top'}</button>
        </div>
        <p className="small muted">{p.hint}{t.running ? ' Pause to change rhythm.' : ''}</p>
      </div>

      <div className="col gap-l p2">
        <div className="card">
          <div className="card-h"><h3>Today’s rounds</h3><span className="ink2">{dur(today.reduce((a, x) => a + x.minutes, 0))}</span></div>
          {today.length === 0 ? <p className="muted">No rounds yet today. The first one is the hardest.</p> : today.map((x, i) => (
            <div className="item" key={x.id}>
              <span className="ev-time">{pad(new Date(x.start).getHours())}:{pad(new Date(x.start).getMinutes())}</span>
              <div className="grow">
                <div className="truncate">{s.tasks.find(k => k.id === x.taskId)?.title ?? <SubjectTag id={x.subjectId} always />}</div>
                <div className="small muted">{dur(x.minutes)} · round {today.length - i}{x.rating ? ` · focus ${x.rating} of 5` : ''}</div>
              </div>
              <button className="icon-btn" aria-label="Delete round" onClick={() => s.remove('sessions', x.id, 'Round')}><Trash2 size={15} /></button>
            </div>
          ))}
        </div>
        <div className="card col">
          <h3>Background sound</h3>
          <div className="row wrap gap-s">
            {AMBIENT.map(a => <button key={a} className={'chip' + (s.ambient === a ? ' on' : '')} aria-pressed={s.ambient === a} onClick={() => setAmbient(a)}>{a === 'off' ? 'Off' : a[0].toUpperCase() + a.slice(1) + (a === 'rain' ? '' : ' noise')}</button>)}
          </div>
          {s.ambient !== 'off' && <input type="range" min={0} max={1} step={0.05} value={s.ambientVol} onChange={e => setAmbient(s.ambient, +e.target.value)} aria-label="Volume" />}
        </div>
      </div>
    </div>
  )
}

function Stopwatch() {
  const w = useStore(s => s.stopwatch)
  const now = useNow(50)
  const ms = swElapsed(now)
  const splits = w.laps.map((l, i) => l - (w.laps[i - 1] ?? 0))
  const best = Math.min(...splits), worst = Math.max(...splits)
  return (
    <div className="card pad col center" style={{ gap: 20, maxWidth: 640 }}>
      <div className="big-time" role="timer">{clock(Math.floor(ms / 1000) * 1000)}<span className="muted" style={{ fontSize: '0.45em' }}>.{pad(Math.floor((ms % 1000) / 10))}</span></div>
      <div className="row">
        <button className="btn primary" style={{ minWidth: 110 }} onClick={swToggle}>{w.running ? 'Pause' : ms ? 'Resume' : 'Start'}</button>
        <button className="btn" onClick={swLap} disabled={!w.running}>Lap</button>
        <button className="btn" onClick={swReset} disabled={!ms}>Reset</button>
      </div>
      {splits.length === 0 ? <p className="small muted">Press Lap while it runs. Handy for timing exam questions one by one.</p> : (
        <div className="laps" style={{ width: '100%', maxWidth: 380, textAlign: 'left' }}>
          {splits.map((sp, i) => (
            <div className="item" key={i}>
              <span className="ink2">Lap {i + 1}</span>
              {splits.length > 1 && sp === best && <span className="badge acc">Fastest</span>}
              {splits.length > 1 && sp === worst && <span className="badge">Slowest</span>}
              <span className="grow" />
              <b>{clock(sp)}</b><span className="muted">{clock(w.laps[i])}</span>
            </div>
          )).reverse()}
        </div>
      )}
    </div>
  )
}

function Countdown() {
  const c = useStore(s => s.countdown)
  const now = useNow(250)
  const ms = cdRemaining(now)
  return (
    <div className="card pad col center" style={{ gap: 20, maxWidth: 640 }}>
      <div className="big-time" role="timer">{clock(ms)}</div>
      <div className="row wrap center gap-s">
        {[1, 5, 10, 15, 20, 30, 45, 60, 90, 120].map(m => <button key={m} className={'chip' + (c.totalMs === m * 60000 ? ' on' : '')} onClick={() => cdSet(m)}>{dur(m)}</button>)}
        <input className="input" style={{ width: 104, height: 32 }} type="number" min={1} max={600} placeholder="Minutes" aria-label="Custom minutes" onChange={e => +e.target.value > 0 && cdSet(Math.min(600, +e.target.value))} />
      </div>
      <div className="row">
        <button className="btn primary" style={{ minWidth: 110 }} onClick={cdToggle} disabled={ms <= 0}>{c.running ? 'Pause' : 'Start'}</button>
        <button className="btn" onClick={() => cdSet(c.totalMs / 60000)}>Reset</button>
      </div>
      <p className="small muted">For timed past papers, presentations, or a short nap.</p>
    </div>
  )
}

const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
function Alarms() {
  const alarms = useStore(s => s.alarms), add = useStore(s => s.add), update = useStore(s => s.update), remove = useStore(s => s.remove)
  const [days, setDays] = useState<number[]>([])
  const sorted = [...alarms].sort((a, b) => a.time.localeCompare(b.time))
  return (
    <div className="panes">
      <div className="card p3">
        {sorted.length === 0 ? <Empty icon={<AlarmClock size={22} />} title="No alarms yet" hint="Set one for waking up, the start of a study block, or bedtime." /> : sorted.map(a => (
          <div className="item" key={a.id}>
            <span className="thin" style={{ fontSize: 28, width: 84, opacity: a.on ? 1 : 0.45 }}>{a.time}</span>
            <div className="grow">
              <div className="truncate b">{a.label || 'Alarm'}</div>
              <div className="small muted">{a.days.length === 0 ? 'Once' : a.days.length === 7 ? 'Every day' : [...a.days].sort().map(d => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d]).join(', ')}</div>
            </div>
            <button className={'switch' + (a.on ? ' on' : '')} role="switch" aria-checked={a.on} aria-label={`${a.label || 'Alarm'} on`} onClick={() => update('alarms', a.id, { on: !a.on })} />
            <button className="icon-btn" aria-label="Delete alarm" onClick={() => remove('alarms', a.id, 'Alarm')}><Trash2 size={15} /></button>
          </div>
        ))}
      </div>
      <div className="card p2">
        <h3>New alarm</h3>
        <form className="form" onSubmit={e => { const f = formData(e); add('alarms', { time: f.time, label: f.label, days, on: true }); e.currentTarget.reset(); setDays([]) }}>
          <div className="row">
            <Field label="Time"><input className="input" type="time" name="time" required defaultValue="07:00" /></Field>
            <Field label="Label" grow><input className="input" name="label" placeholder="Start revision" maxLength={60} /></Field>
          </div>
          <Field label="Repeat on">
            <div className="row gap-s">
              {DAYS.map((d, i) => <button type="button" key={i} className={'chip num' + (days.includes(i) ? ' on' : '')} style={{ width: 32, height: 32 }} aria-pressed={days.includes(i)} onClick={() => setDays(v => (v.includes(i) ? v.filter(x => x !== i) : [...v, i]))}>{d}</button>)}
            </div>
          </Field>
          <p className="small muted">With no day chosen it rings once. Alarms ring while Studentify is open.</p>
          <button className="btn primary" style={{ alignSelf: 'flex-start' }}><Plus size={16} />Add alarm</button>
        </form>
      </div>
    </div>
  )
}
