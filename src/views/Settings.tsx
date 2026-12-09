import { useRef, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { chime, notify } from '../engine'
import { ACCENTS, LEVELS, STUDY_TIMES, SUBJECT_COLORS, dateKey, dur } from '../lib'
import { exportJson, useStore, type Settings as S } from '../store'
import { Field, Seg, formData } from '../ui'
import { VERSION, checkUpdate, openDownload } from '../update'
import { download } from './Stats'

const Toggle = ({ k, label, hint }: { k: 'autoStart' | 'sound' | 'notify' | 'autoUpdate'; label: string; hint: string }) => {
  const v = useStore(s => s.settings[k]), set = useStore(s => s.set)
  return (
    <div className="row">
      <div className="grow"><div className="b">{label}</div><div className="small muted">{hint}</div></div>
      <button className={'switch' + (v ? ' on' : '')} role="switch" aria-checked={v} aria-label={label} onClick={() => set({ [k]: !v } as Partial<S>)} />
    </div>
  )
}
const clamp = (v: string, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(+v) || lo))

export default function Settings() {
  const latest = useStore(s => s.latest), [checking, setChecking] = useState(false)
  const st = useStore(s => s.settings), set = useStore(s => s.set), subjects = useStore(s => s.subjects)
  const add = useStore(s => s.add), update = useStore(s => s.update), remove = useStore(s => s.remove), say = useStore(s => s.say)
  const file = useRef<HTMLInputElement>(null)

  const onImport = async (f?: File) => {
    if (!f) return
    if (!confirm('Importing replaces the data in this app with the backup file. Continue?')) return
    try { useStore.getState().importData(await f.text()); say('Backup imported') }
    catch (e) { say(e instanceof Error ? `Import failed: ${e.message}` : 'Import failed') }
  }

  return (
    <div className="grid fit" style={{ alignItems: 'start' }}>
      <div className="col gap-l">
        <div className="card col">
          <div className="row" style={{ gap: 14 }}>
            <div className="avatar lg">{(st.name.trim()[0] ?? 'S').toUpperCase()}</div>
            <div><h3>You</h3><p className="small muted">Your profile shapes the Today overview. It stays on this computer.</p></div>
          </div>
          <div className="row">
            <Field label="First name" grow><input className="input" value={st.name} maxLength={40} onChange={e => set({ name: e.target.value })} /></Field>
            <label className="field" style={{ width: 90 }}><span>Age</span><input className="input" type="number" min={5} max={99} value={st.age ?? ''} onChange={e => { const n = Math.round(+e.target.value); set({ age: n >= 5 && n <= 99 ? n : null }) }} /></label>
          </div>
          <Field label="School or university"><input className="input" value={st.school} maxLength={60} onChange={e => set({ school: e.target.value })} /></Field>
          <div className="row">
            <Field label="Level" grow><select className="input" value={st.level} onChange={e => set({ level: e.target.value })}><option value="">Not set</option>{LEVELS.map(l => <option key={l}>{l}</option>)}</select></Field>
            <Field label="Field or major" grow><input className="input" value={st.field} maxLength={60} onChange={e => set({ field: e.target.value })} /></Field>
          </div>
          <Field label="When do you study best?">
            <div className="row wrap gap-s">{STUDY_TIMES.map(t => <button key={t} className={'chip' + (st.studyTime === t ? ' on' : '')} aria-pressed={st.studyTime === t} onClick={() => set({ studyTime: st.studyTime === t ? '' : t })}>{t}</button>)}</div>
          </Field>
          <div className="row between">
            <span className="b">Daily focus goal</span>
            <div className="stepper"><button aria-label="15 minutes less" onClick={() => set({ dailyGoalMin: Math.max(15, st.dailyGoalMin - 15) })}>−</button><b>{dur(st.dailyGoalMin)}</b><button aria-label="15 minutes more" onClick={() => set({ dailyGoalMin: Math.min(900, st.dailyGoalMin + 15) })}>+</button></div>
          </div>
        </div>

        <div className="card col">
          <h3>Appearance</h3>
          <div className="row between"><span className="b">Theme</span><Seg options={[['auto', 'System'], ['light', 'Light'], ['dark', 'Dark']] as const} value={st.theme} onChange={theme => set({ theme })} label="Theme" /></div>
          <div className="row between"><span className="b">Accent colour</span>
            <div className="row" style={{ gap: 12 }}>{ACCENTS.map(c => <button key={c} className={'swatch' + (st.accent.toUpperCase() === c ? ' on' : '')} style={{ background: c }} aria-label={`Accent ${c}`} aria-pressed={st.accent.toUpperCase() === c} onClick={() => set({ accent: c })} />)}</div>
          </div>
          <div className="row">
            <Field label="Timetable starts at (hour)" grow><input className="input" type="number" min={0} max={12} value={st.dayStart} onChange={e => set({ dayStart: clamp(e.target.value, 0, 12) })} /></Field>
            <Field label="Timetable ends at (hour)" grow><input className="input" type="number" min={13} max={24} value={st.dayEnd} onChange={e => set({ dayEnd: clamp(e.target.value, 13, 24) })} /></Field>
          </div>
        </div>

        <div className="card col">
          <h3>Timer</h3>
          <div className="row between"><span className="b">Rounds before a long break</span><input className="input" style={{ width: 80 }} type="number" min={2} max={8} value={st.rounds} aria-label="Rounds before a long break" onChange={e => set({ rounds: clamp(e.target.value, 2, 8) })} /></div>
          <Toggle k="autoStart" label="Start the next phase automatically" hint="Breaks and focus rounds follow each other without a click." />
          <Toggle k="sound" label="Chime" hint="Play a sound when a round, countdown or alarm ends." />
          <Toggle k="notify" label="Notifications" hint="Rounds, alarms, and timetable entries starting in 10 minutes." />
          <div className="row"><button className="btn sm" onClick={() => chime()}>Test chime</button><button className="btn sm" onClick={() => notify('Aminofy', 'Notifications are working.')}>Test notification</button></div>
        </div>
      </div>

      <div className="col gap-l">
        <div className="card col">
          <h3>Subjects</h3>
          {subjects.length === 0 && <p className="small muted">Subjects colour your timetable and split your progress. Add the ones you study.</p>}
          {subjects.map(s => (
            <div className="row" key={s.id}>
              <input type="color" value={s.color} onChange={e => update('subjects', s.id, { color: e.target.value })} aria-label={`Colour for ${s.name}`} style={{ width: 26, height: 28, border: 0, background: 'none', padding: 0, flex: 'none' }} />
              <input className="input grow" value={s.name} maxLength={40} onChange={e => update('subjects', s.id, { name: e.target.value })} aria-label="Subject name" />
              <input className="input" style={{ width: 70 }} type="number" min={0} max={80} value={s.weeklyTargetH} title="Weekly hours target" aria-label={`Weekly hours target for ${s.name}`} onChange={e => update('subjects', s.id, { weeklyTargetH: clamp(e.target.value, 0, 80) })} />
              <span className="small muted">h a week</span>
              <button className="icon-btn" aria-label={`Delete ${s.name}`} onClick={() => remove('subjects', s.id, 'Subject')}><Trash2 size={15} /></button>
            </div>
          ))}
          <form className="row" onSubmit={e => { const f = formData(e); if (f.name.trim()) { add('subjects', { name: f.name.trim(), color: SUBJECT_COLORS[subjects.length % SUBJECT_COLORS.length], weeklyTargetH: 0 }); e.currentTarget.reset() } }}>
            <input className="input" name="name" placeholder="New subject" maxLength={40} aria-label="New subject name" />
            <button className="btn">Add subject</button>
          </form>
        </div>

        <div className="card col">
          <h3>Your data</h3>
          <p className="ink2">Everything stays on this computer. No account, no cloud. Keep a backup somewhere safe.</p>
          <div className="row wrap">
            <button className="btn" onClick={() => download(`aminofy-backup-${dateKey()}.json`, exportJson(), 'application/json')}>Export backup</button>
            <button className="btn" onClick={() => file.current?.click()}>Import backup</button>
            <input ref={file} type="file" accept="application/json,.json" hidden onChange={e => { onImport(e.target.files?.[0]); e.target.value = '' }} />
          </div>
          <div className="row wrap">
            <button className="btn" onClick={() => { if (confirm('Replace current data with the example data?')) { useStore.getState().loadSample(); say('Example data loaded') } }}>Load example data</button>
            <button className="btn danger" onClick={() => { if (confirm('Delete all tasks, timetable entries, goals, focus history, profile and settings? This cannot be undone.')) useStore.getState().reset() }}>Erase everything</button>
          </div>
        </div>

        <div className="card col">
          <h3>Updates</h3>
          <p className="ink2" role="status">You have Aminofy {VERSION}. {latest ? `Version ${latest} is available.` : ''}</p>
          <Toggle k="autoUpdate" label="Check when Aminofy starts" hint="Asks GitHub for the newest version. Nothing about you is sent." />
          <div className="row wrap">
            <button className="btn" disabled={checking} onClick={async () => {
              setChecking(true)
              const v = await checkUpdate()
              setChecking(false)
              say(v ? `Aminofy ${v} is available` : v === null ? 'You have the newest version' : 'Could not check. Are you online?')
            }}>{checking ? 'Checking…' : 'Check for updates'}</button>
            {latest && <button className="btn primary" onClick={openDownload}>Download {latest}</button>}
          </div>
        </div>

        <div className="card col">
          <h3>Keyboard</h3>
          {[['Ctrl K', 'Search and commands'], ['Ctrl N', 'New task'], ['Ctrl 1 – 9', 'Jump to a page'], ['Ctrl ,', 'Settings'], ['Space', 'Start or pause the focus timer'], ['Esc', 'Close a dialog or leave full-screen focus']].map(([k, d]) => (
            <div className="row between" key={k}><span className="ink2">{d}</span><span className="kbd">{k}</span></div>
          ))}
        </div>
      </div>
    </div>
  )
}
