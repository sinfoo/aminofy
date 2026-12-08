import { useRef } from 'react'
import { Download, Plus, Trash2, Upload } from 'lucide-react'
import { chime, notify } from '../engine'
import { ACCENTS, SUBJECT_COLORS, dateKey } from '../lib'
import { exportJson, useStore, type Settings as S } from '../store'
import { Field, Seg, formData } from '../ui'
import { download } from './Stats'

const Toggle = ({ k, label, hint }: { k: 'autoStart' | 'sound' | 'notify'; label: string; hint: string }) => {
  const v = useStore(s => s.settings[k]), set = useStore(s => s.set)
  return (
    <div className="row">
      <div className="grow"><b>{label}</b><div className="small muted">{hint}</div></div>
      <button className={'switch' + (v ? ' on' : '')} role="switch" aria-checked={v} aria-label={label} onClick={() => set({ [k]: !v } as Partial<S>)} />
    </div>
  )
}
const clamp = (v: string, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(+v) || lo))

export default function Settings() {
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
    <div className="grid g2" style={{ alignItems: 'start' }}>
      <div className="col gap-l">
        <div className="card col">
          <h3>You</h3>
          <Field label="Name"><input className="input" value={st.name} maxLength={40} onChange={e => set({ name: e.target.value })} /></Field>
          <Field label="Daily focus goal (minutes)"><input className="input" type="number" min={10} max={900} step={5} value={st.dailyGoalMin} onChange={e => set({ dailyGoalMin: clamp(e.target.value, 10, 900) })} /></Field>
        </div>

        <div className="card col">
          <h3>Appearance</h3>
          <div className="row between"><b>Theme</b><Seg options={[['auto', 'System'], ['light', 'Light'], ['dark', 'Dark']] as const} value={st.theme} onChange={theme => set({ theme })} label="Theme" /></div>
          <div className="row between"><b>Accent colour</b>
            <div className="row gap-s">{ACCENTS.map(c => <button key={c} className={'swatch' + (st.accent === c ? ' on' : '')} style={{ background: c }} aria-label={`Accent ${c}`} aria-pressed={st.accent === c} onClick={() => set({ accent: c })} />)}</div>
          </div>
          <div className="row">
            <Field label="Timetable starts at (hour)" grow><input className="input" type="number" min={0} max={12} value={st.dayStart} onChange={e => set({ dayStart: clamp(e.target.value, 0, 12) })} /></Field>
            <Field label="Timetable ends at (hour)" grow><input className="input" type="number" min={13} max={24} value={st.dayEnd} onChange={e => set({ dayEnd: clamp(e.target.value, 13, 24) })} /></Field>
          </div>
        </div>

        <div className="card col">
          <h3>Timer</h3>
          <Field label="Focus rounds before a long break"><input className="input" type="number" min={2} max={8} value={st.rounds} onChange={e => set({ rounds: clamp(e.target.value, 2, 8) })} /></Field>
          <Toggle k="autoStart" label="Start the next phase automatically" hint="Breaks and focus rounds follow each other without a click." />
          <Toggle k="sound" label="Chime" hint="Play a sound when a round, countdown or alarm ends." />
          <Toggle k="notify" label="Windows notifications" hint="Rounds, alarms, and events starting in 10 minutes." />
          <div className="row"><button className="btn sm" onClick={() => chime()}>Test chime</button><button className="btn sm" onClick={() => notify('Studentify', 'Notifications are working.')}>Test notification</button></div>
        </div>
      </div>

      <div className="col gap-l">
        <div className="card col">
          <h3>Subjects</h3>
          {subjects.length === 0 && <p className="small muted">Subjects colour your timetable and split your stats. Add the ones you study.</p>}
          {subjects.map(s => (
            <div className="row" key={s.id}>
              <input type="color" value={s.color} onChange={e => update('subjects', s.id, { color: e.target.value })} aria-label={`Colour for ${s.name}`} style={{ width: 34, height: 34, border: 0, background: 'none', padding: 0 }} />
              <input className="input grow" value={s.name} maxLength={40} onChange={e => update('subjects', s.id, { name: e.target.value })} aria-label="Subject name" />
              <input className="input" style={{ width: 78 }} type="number" min={0} max={80} value={s.weeklyTargetH} title="Weekly hours target" aria-label={`Weekly hours target for ${s.name}`} onChange={e => update('subjects', s.id, { weeklyTargetH: clamp(e.target.value, 0, 80) })} />
              <span className="small muted">h/wk</span>
              <button className="icon-btn" aria-label={`Delete ${s.name}`} onClick={() => remove('subjects', s.id, 'Subject')}><Trash2 size={15} /></button>
            </div>
          ))}
          <form className="row" onSubmit={e => { const f = formData(e); if (f.name.trim()) { add('subjects', { name: f.name.trim(), color: SUBJECT_COLORS[subjects.length % SUBJECT_COLORS.length], weeklyTargetH: 0 }); e.currentTarget.reset() } }}>
            <input className="input" name="name" placeholder="New subject" maxLength={40} aria-label="New subject name" />
            <button className="btn"><Plus size={16} />Add</button>
          </form>
        </div>

        <div className="card col">
          <h3>Your data</h3>
          <p className="small muted">Everything is stored on this computer only. No account, no cloud. Keep a backup file somewhere safe.</p>
          <div className="row wrap">
            <button className="btn" onClick={() => download(`studentify-backup-${dateKey()}.json`, exportJson(), 'application/json')}><Download size={16} />Export backup</button>
            <button className="btn" onClick={() => file.current?.click()}><Upload size={16} />Import backup</button>
            <input ref={file} type="file" accept="application/json,.json" hidden onChange={e => { onImport(e.target.files?.[0]); e.target.value = '' }} />
          </div>
          <div className="row wrap">
            <button className="btn" onClick={() => { if (confirm('Replace current data with the example data?')) { useStore.getState().loadSample(); say('Example data loaded') } }}>Load example data</button>
            <button className="btn danger" onClick={() => { if (confirm('Delete all tasks, events, objectives, focus history and settings? This cannot be undone.')) { useStore.getState().reset(); say('Everything erased') } }}><Trash2 size={15} />Erase everything</button>
          </div>
        </div>

        <div className="card col">
          <h3>Keyboard</h3>
          {[['Ctrl K', 'Search and commands'], ['Ctrl N', 'New task'], ['Ctrl 1 – 9', 'Jump to a page'], ['Space', 'Start or pause the focus timer'], ['Esc', 'Close a dialog or leave zen mode']].map(([k, d]) => (
            <div className="row between" key={k}><span>{d}</span><span className="kbd" style={{ marginLeft: 0 }}>{k}</span></div>
          ))}
        </div>
      </div>
    </div>
  )
}
