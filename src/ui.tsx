import { useEffect, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useStore } from './store'
import type { ID } from './types'

/** Re-render on an interval. Timers read wall-clock time, this only repaints. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(i)
  }, [ms])
  return now
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} className={'modal' + (wide ? ' wide' : '')} onClose={onClose} onMouseDown={e => e.target === ref.current && onClose()}>
      {open && (
        <>
          <header className="row between">
            <h2>{title}</h2>
            <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
          </header>
          {children}
        </>
      )}
    </dialog>
  )
}

export const Field = ({ label, children, grow }: { label: string; children: ReactNode; grow?: boolean }) => (
  <label className={'field' + (grow ? ' grow' : '')}>
    <span>{label}</span>
    {children}
  </label>
)

export function Seg<T extends string>({ options, value, onChange, label }: { options: readonly (T | readonly [T, string])[]; value: T; onChange: (v: T) => void; label?: string }) {
  return (
    <div className="seg" role="tablist" aria-label={label}>
      {options.map(o => {
        const [v, text] = (typeof o === "string" ? [o, o] : o) as readonly [T, string]
        return <button key={v} role="tab" aria-selected={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{text}</button>
      })}
    </div>
  )
}

export function Ring({ value, size = 120, stroke = 10, color, children }: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r
  const v = Math.min(1, Math.max(0, value))
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} role="img" aria-label={`${Math.round(v * 100)} percent`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color ?? 'var(--brand)'} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v)} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <div className="ring-in">{children}</div>
    </div>
  )
}

export const Bar = ({ value, color }: { value: number; color?: string }) => (
  <div className="bar"><i style={{ width: `${Math.min(100, Math.max(0, value * 100))}%`, background: color }} /></div>
)

export function SubjectSelect({ value, name = 'subjectId', onChange }: { value?: ID; name?: string; onChange?: (v: ID | undefined) => void }) {
  const subjects = useStore(s => s.subjects)
  return (
    <select name={name} className="input" defaultValue={onChange ? undefined : value ?? ''} value={onChange ? value ?? '' : undefined} onChange={e => onChange?.(e.target.value || undefined)}>
      <option value="">No subject</option>
      {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
    </select>
  )
}

export function SubjectTag({ id }: { id?: ID }) {
  const s = useStore(st => st.subjects.find(x => x.id === id))
  if (!s) return null
  return <span className="tag"><i className="dot" style={{ background: s.color }} />{s.name}</span>
}
export const useSubjectColor = (id?: ID) => useStore(st => st.subjects.find(x => x.id === id)?.color) ?? 'var(--brand)'

export const Empty = ({ icon, title, hint, children }: { icon: ReactNode; title: string; hint: string; children?: ReactNode }) => (
  <div className="empty">
    <div className="empty-icon">{icon}</div>
    <h3>{title}</h3>
    <p>{hint}</p>
    {children}
  </div>
)

/** Read a submitted form as plain strings. */
export const formData = (e: React.FormEvent<HTMLFormElement>) => {
  e.preventDefault()
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
}
