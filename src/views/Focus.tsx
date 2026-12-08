import { useEffect, useState } from 'react'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { AlarmClock, Flag, Maximize2, Minimize2, Pause, Pin, Play, Plus, RotateCcw, SkipForward, Square, Star, Trash2, ZapOff } from 'lucide-react'
import { cdRemaining, cdSet, cdToggle, inTauri, isFlow, preset, setAmbient, setPreset, swElapsed, swLap, swReset, swToggle, timerExtend, timerFinish, timerPause, timerReset, timerStart, timerView } from '../engine'
import { AMBIENT, BREAK_TIPS, PRESETS, clock, dateKey, dur, pad } from '../lib'
import { useStore } from '../store'
import { Empty, Field, Ring, Seg, SubjectSelect, SubjectTag, formData, useNow } from '../ui'

const TABS = [['pomodoro', 'Focus rounds'], ['stopwatch', 'Stopwatch'], ['timer', 'Countdown'], ['alarms', 'Alarms']] as const
type Tab = (typeof TABS)[number][0]
const PHASE = { focus: 'Focus', short: 'Short break', long: 'Long break' }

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

function Controls({ big }: { big?: boolean }) {
  const t = useStore(s => s.timer)
  const flow = isFlow()
  return (
    <div className="row center wrap">
      <button className="btn" onClick={timerReset} title="Reset this round"><RotateCcw size={16} />Reset</button>
      <button className={'btn primary' + (big ? ' lg' : '')} onClick={t.running ? timerPause : timerStart} style={{ minWidth: 150 }}>
        {t.running ? <><Pause size={18} />Pause</> : <><Play size={18} />{t.phase === 'focus' ? 'Start focus' : 'Start break'}</>}
      </button>
      {flow
        ? <button className="btn" onClick={() => timerFinish(false)}><Square size={15} />Finish and break</button>
        : <button className="btn" onClick={() => timerFinish(false)} title="End this phase now"><SkipForward size={16} />Skip</button>}
      {!flow && <button className="btn" onClick={() => timerExtend(5)}><Plus size={15} />5 min</button>}
    </div>
  )
}

function Dial({ size }: { size: number }) {
  const t = useStore(s => s.timer), rounds = useStore(s => s.settings.rounds)
  const now = useNow(250)
  const v = timerView(t, now)
  return (
    <div className="col center">
      <Ring value={v.progress} size={size} stroke={size / 22} color={t.phase === 'focus' ? 'var(--brand)' : 'var(--ok)'}>
        <div>
          <div className="phase">{PHASE[t.phase]}{v.countUp ? ' · counting up' : ''}</div>
          <div className={'clock' + (size > 340 ? ' xl' : '')}>{clock(v.ms)}</div>
          <div className="rounds" title={`Round ${t.round}`} style={{ marginTop: 10 }}>
            {Array.from({ length: rounds }, (_, i) => <i key={i} className={i < ((t.round - 1) % rounds) + (t.phase === 'focus' ? 0 : 1) ? 'on' : ''} />)}
          </div>
        </div>
      </Ring>
    </div>
  )
}

function Pomodoro() {
  const s = useStore()
  const t = s.timer, st = s.settings
  const [zen, setZen] = useState(false), [pinned, setPinned] = useState(false)
  const today = s.sessions.filter(x => dateKey(x.start) === dateKey()).reverse()
  const open = s.tasks.filter(x => x.status !== 'done')
  const p = preset()

  const toggleZen = (on: boolean) => { setZen(on); if (inTauri) getCurrentWindow().setFullscreen(on).catch(() => {}) }
  useEffect(() => {
    if (!zen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && toggleZen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [zen])
  const pin = () => { const on = !pinned; setPinned(on); if (inTauri) getCurrentWindow().setAlwaysOnTop(on).catch(() => {}); else s.say('Pinning works in the desktop app') }

  if (zen)
    return (
      <div className="zen">
        <div className="col center gap-l">
          <Dial size={420} />
          {t.taskId && <h2>{s.tasks.find(x => x.id === t.taskId)?.title}</h2>}
          <Controls big />
          <button className="btn" onClick={() => toggleZen(false)}><Minimize2 size={16} />Leave zen mode (Esc)</button>
        </div>
      </div>
    )

  return (
    <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.25fr) minmax(300px, 1fr)', alignItems: 'start' }}>
      <div className="card col center gap-l" style={{ padding: '30px 18px' }}>
        <Dial size={320} />
        <Controls big />
        <div className="row wrap center">
          <button className="btn ghost sm" onClick={() => useStore.setState({ timer: { ...t, distractions: t.distractions + 1 } })} title="Count it and get back to work">
            <ZapOff size={15} />I got distracted{t.distractions ? ` (${t.distractions})` : ''}
          </button>
          <button className="btn ghost sm" onClick={() => toggleZen(true)}><Maximize2 size={15} />Zen mode</button>
          <button className={'btn ghost sm' + (pinned ? ' primary' : '')} onClick={pin}><Pin size={15} />{pinned ? 'Pinned on top' : 'Keep on top'}</button>
        </div>
        {t.phase !== 'focus' && <p className="muted">{BREAK_TIPS[t.round % BREAK_TIPS.length]}</p>}
        {s.rateId && (
          <div className="row" role="group" aria-label="Rate your focus">
            <span className="muted small">How was your focus?</span>
            {[1, 2, 3, 4, 5].map(n => (
              <button key={n} className="icon-btn" aria-label={`${n} of 5`} onClick={() => { s.update('sessions', s.rateId!, { rating: n }); useStore.setState({ rateId: null }) }}><Star size={18} /></button>
            ))}
          </div>
        )}
      </div>

      <div className="col gap-l">
        <div className="card">
          <h3>Rhythm</h3>
          <div className="row wrap gap-s">
            {PRESETS.map(x => (
              <button key={x.id} className={'chip' + (st.presetId === x.id ? ' on' : '')} onClick={() => setPreset(x.id)} disabled={t.running}>
                {x.name}{x.focus && x.id !== 'custom' ? <span className="small" style={{ opacity: 0.7 }}>{x.focus}/{x.short}</span> : null}
              </button>
            ))}
          </div>
          <p className="small muted" style={{ marginTop: 10 }}>{p.hint}{t.running ? ' Pause to change rhythm.' : ''}</p>
          {st.presetId === 'custom' && (
            <div className="row" style={{ marginTop: 10 }}>
              {(['focus', 'short', 'long'] as const).map(k => (
                <Field key={k} label={`${PHASE[k]} (min)`} grow>
                  <input className="input" type="number" min={1} max={240} value={st.custom[k]} disabled={t.running}
                    onChange={e => { s.set({ custom: { ...st.custom, [k]: Math.min(240, Math.max(1, +e.target.value || 1)) } }); timerReset() }} />
                </Field>
              ))}
            </div>
          )}
        </div>

        <div className="card col">
          <h3>Working on</h3>
          <select className="input" value={t.taskId ?? ''} onChange={e => useStore.setState({ timer: { ...t, taskId: e.target.value || undefined } })} aria-label="Task">
            <option value="">No specific task</option>
            {open.map(x => <option key={x.id} value={x.id}>{x.title}</option>)}
          </select>
          {!t.taskId && <SubjectSelect value={t.subjectId} onChange={v => useStore.setState({ timer: { ...t, subjectId: v } })} />}
        </div>

        <div className="card col">
          <h3>Background sound</h3>
          <div className="row wrap gap-s">
            {AMBIENT.map(a => <button key={a} className={'chip' + (s.ambient === a ? ' on' : '')} onClick={() => setAmbient(a)}>{a === 'off' ? 'Off' : a[0].toUpperCase() + a.slice(1) + (a === 'rain' ? '' : ' noise')}</button>)}
          </div>
          <input type="range" min={0} max={1} step={0.05} value={s.ambientVol} onChange={e => setAmbient(s.ambient, +e.target.value)} aria-label="Volume" disabled={s.ambient === 'off'} />
        </div>

        <div className="card">
          <h3>Today’s rounds</h3>
          {today.length === 0 ? <p className="muted small">No rounds yet today. The first one is the hardest.</p> : (
            <div className="list">
              {today.map(x => (
                <div className="item" key={x.id}>
                  <span className="num">{pad(new Date(x.start).getHours())}:{pad(new Date(x.start).getMinutes())}</span>
                  <span className="grow truncate">{s.tasks.find(k => k.id === x.taskId)?.title ?? <SubjectTag id={x.subjectId} />}</span>
                  {x.rating && <span className="small muted">{x.rating}/5</span>}
                  <b>{dur(x.minutes)}</b>
                  <button className="icon-btn" aria-label="Delete round" onClick={() => s.remove('sessions', x.id, 'Round')}><Trash2 size={15} /></button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function Stopwatch() {
  const w = useStore(s => s.stopwatch)
  const now = useNow(50)
  const ms = swElapsed(now)
  const cs = pad(Math.floor((ms % 1000) / 10))
  const splits = w.laps.map((l, i) => l - (w.laps[i - 1] ?? 0))
  const best = Math.min(...splits), worst = Math.max(...splits)
  return (
    <div className="grid g2">
      <div className="card col center gap-l" style={{ padding: 40 }}>
        <div className="clock xl">{clock(Math.floor(ms / 1000) * 1000)}<span style={{ fontSize: '0.4em', color: 'var(--muted)' }}>.{cs}</span></div>
        <div className="row">
          <button className="btn" onClick={swReset} disabled={!ms}><RotateCcw size={16} />Reset</button>
          <button className="btn primary lg" onClick={swToggle} style={{ minWidth: 150 }}>{w.running ? <><Pause size={18} />Pause</> : <><Play size={18} />Start</>}</button>
          <button className="btn" onClick={swLap} disabled={!w.running}><Flag size={16} />Lap</button>
        </div>
      </div>
      <div className="card">
        <h3>Laps</h3>
        {splits.length === 0 ? <p className="muted small">Press Lap while the stopwatch runs. Useful for timing exam questions one by one.</p> : (
          <div className="list laps">
            {splits.map((sp, i) => (
              <div className="item" key={i}>
                <span className="muted">Lap {i + 1}</span>
                {splits.length > 1 && sp === best && <span className="badge ok">Fastest</span>}
                {splits.length > 1 && sp === worst && <span className="badge bad">Slowest</span>}
                <span className="grow" />
                <span className="num">{clock(sp)}</span>
                <span className="num muted">{clock(w.laps[i])}</span>
              </div>
            )).reverse()}
          </div>
        )}
      </div>
    </div>
  )
}

function Countdown() {
  const c = useStore(s => s.countdown)
  const now = useNow(250)
  const ms = cdRemaining(now)
  return (
    <div className="card col center gap-l" style={{ padding: 34 }}>
      <Ring value={c.totalMs ? 1 - ms / c.totalMs : 0} size={300} stroke={14} color="var(--gold)">
        <div className="clock">{clock(ms)}</div>
      </Ring>
      <div className="row wrap center gap-s">
        {[1, 5, 10, 15, 20, 30, 45, 60, 90, 120].map(m => <button key={m} className={'chip' + (c.totalMs === m * 60000 ? ' on' : '')} onClick={() => cdSet(m)}>{dur(m)}</button>)}
        <input className="input" style={{ width: 110 }} type="number" min={1} max={600} placeholder="Minutes" aria-label="Custom minutes" onChange={e => +e.target.value > 0 && cdSet(Math.min(600, +e.target.value))} />
      </div>
      <div className="row">
        <button className="btn" onClick={() => cdSet(c.totalMs / 60000)}><RotateCcw size={16} />Reset</button>
        <button className="btn primary lg" onClick={cdToggle} style={{ minWidth: 150 }} disabled={ms <= 0}>{c.running ? <><Pause size={18} />Pause</> : <><Play size={18} />Start</>}</button>
      </div>
      <p className="small muted">For timed past papers, presentations, or a quick nap.</p>
    </div>
  )
}

const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
function Alarms() {
  const alarms = useStore(s => s.alarms), add = useStore(s => s.add), update = useStore(s => s.update), remove = useStore(s => s.remove)
  const [days, setDays] = useState<number[]>([])
  const sorted = [...alarms].sort((a, b) => a.time.localeCompare(b.time))
  return (
    <div className="grid g2">
      <div className="card">
        <h3>Alarms</h3>
        {sorted.length === 0 ? <Empty icon={<AlarmClock />} title="No alarms" hint="Set one for wake-up, the start of a study block, or bedtime." /> : (
          <div className="list">
            {sorted.map(a => (
              <div className="item" key={a.id}>
                <span className="num" style={{ fontSize: 26, opacity: a.on ? 1 : 0.4 }}>{a.time}</span>
                <div className="grow">
                  <div className="truncate">{a.label || 'Alarm'}</div>
                  <div className="small muted">{a.days.length === 0 ? 'Once' : a.days.length === 7 ? 'Every day' : [...a.days].sort().map(d => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d]).join(', ')}</div>
                </div>
                <button className={'switch' + (a.on ? ' on' : '')} role="switch" aria-checked={a.on} aria-label="Alarm on" onClick={() => update('alarms', a.id, { on: !a.on })} />
                <button className="icon-btn" aria-label="Delete alarm" onClick={() => remove('alarms', a.id, 'Alarm')}><Trash2 size={16} /></button>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="card">
        <h3>New alarm</h3>
        <form className="form" onSubmit={e => { const f = formData(e); add('alarms', { time: f.time, label: f.label, days, on: true }); e.currentTarget.reset(); setDays([]) }}>
          <div className="row">
            <Field label="Time"><input className="input" type="time" name="time" required defaultValue="07:00" /></Field>
            <Field label="Label" grow><input className="input" name="label" placeholder="Start revision" maxLength={60} /></Field>
          </div>
          <Field label="Repeat on">
            <div className="row gap-s">
              {DAYS.map((d, i) => <button type="button" key={i} className={'chip' + (days.includes(i) ? ' on' : '')} aria-pressed={days.includes(i)} onClick={() => setDays(v => (v.includes(i) ? v.filter(x => x !== i) : [...v, i]))}>{d}</button>)}
            </div>
          </Field>
          <p className="small muted">No days selected means it rings once. Alarms ring while Studentify is open.</p>
          <button className="btn primary" style={{ alignSelf: 'flex-start' }}><Plus size={16} />Add alarm</button>
        </form>
      </div>
    </div>
  )
}
