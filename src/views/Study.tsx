import { useState } from 'react'
import { Layers, Plus, StickyNote, Trash2 } from 'lucide-react'
import { setPreset } from '../engine'
import { TECHNIQUES, dateKey, leitner } from '../lib'
import { useStore } from '../store'
import { Empty, Field, Seg, SubjectSelect, SubjectTag, formData } from '../ui'

const TABS = [['cards', 'Flashcards'], ['notes', 'Notes'], ['grades', 'Grades'], ['methods', 'Study methods']] as const
const words = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0)

export default function Study() {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('cards')
  return (
    <div className="col gap-l">
      <Seg options={TABS} value={tab} onChange={setTab} label="Library section" />
      {tab === 'cards' && <Flashcards />}
      {tab === 'notes' && <Notes />}
      {tab === 'grades' && <Grades />}
      {tab === 'methods' && <Methods />}
    </div>
  )
}

function Flashcards() {
  const cards = useStore(s => s.cards), subjects = useStore(s => s.subjects), add = useStore(s => s.add), update = useStore(s => s.update), remove = useStore(s => s.remove)
  const today = dateKey()
  const decks = [...new Set(cards.map(c => c.deck))].sort()
  const [deck, setDeck] = useState(decks[0] ?? ''), [shown, setShown] = useState(false), [mode, setMode] = useState<'review' | 'browse' | 'add'>('review')
  const inDeck = cards.filter(c => c.deck === deck)
  const due = inDeck.filter(c => c.due <= today)
  const card = due[0]
  const answer = (ok: boolean) => { update('cards', card.id, leitner(card.box, ok, today)); setShown(false) }
  const dot = (d: string) => subjects.find(s => s.name.toLowerCase() === d.toLowerCase())?.color

  return (
    <div className="panes">
      <div className="col p2" style={{ gap: 10 }}>
        {decks.map(d => {
          const n = cards.filter(c => c.deck === d), left = n.filter(c => c.due <= today).length
          return (
            <button key={d} className={'deck' + (deck === d ? ' on' : '')} aria-pressed={deck === d} onClick={() => { setDeck(d); setShown(false); setMode('review') }}>
              <i className="dot" style={{ background: dot(d) }} />
              <div className="grow"><div className="xb truncate">{d}</div><div className="small muted">{n.length} {n.length === 1 ? 'card' : 'cards'}</div></div>
              <span className={'badge' + (left ? ' acc' : '')}>{left ? `${left} to review` : 'Up to date'}</span>
            </button>
          )
        })}
        <button className="btn" onClick={() => setMode('add')}><Plus size={16} />Add cards</button>
      </div>

      <div className="card pad col p3" style={{ gap: 16 }}>
        {mode === 'add' ? (
          <>
            <div className="card-h"><h3>New card</h3>{cards.length > 0 && <button className="btn link" onClick={() => setMode('review')}>Back to review</button>}</div>
            <form className="form" onSubmit={e => { const f = formData(e), d = f.deck.trim() || 'General'; add('cards', { deck: d, front: f.front.trim(), back: f.back.trim(), box: 1, due: today }); setDeck(d); e.currentTarget.front.value = ''; e.currentTarget.back.value = ''; e.currentTarget.front.focus() }}>
              <Field label="Deck"><input className="input" name="deck" list="decks" defaultValue={deck} placeholder="Calculus" maxLength={40} /><datalist id="decks">{decks.map(d => <option key={d} value={d} />)}</datalist></Field>
              <Field label="Question"><textarea className="input" name="front" required maxLength={500} /></Field>
              <Field label="Answer"><textarea className="input" name="back" required maxLength={1000} /></Field>
              <button className="btn primary" style={{ alignSelf: 'flex-start' }}>Add card</button>
            </form>
          </>
        ) : !deck || inDeck.length === 0 ? (
          <Empty icon={<Layers size={22} />} title="No flashcards yet" hint="Write a question on the front and the answer on the back. Review a few every day."><button className="btn primary" onClick={() => setMode('add')}>Write your first card</button></Empty>
        ) : mode === 'browse' ? (
          <>
            <div className="card-h"><h3>{deck}</h3><button className="btn link" onClick={() => setMode('review')}>Back to review</button></div>
            {inDeck.map(c => (
              <div className="item top-al" key={c.id}>
                <div className="grow"><b>{c.front}</b><div className="small muted">{c.back}</div></div>
                <span className="badge" title="Higher boxes come back less often">Box {c.box}</span>
                <button className="icon-btn" aria-label="Delete card" onClick={() => remove('cards', c.id, 'Card')}><Trash2 size={15} /></button>
              </div>
            ))}
          </>
        ) : (
          <>
            <div className="card-h">
              <h3>{deck}</h3>
              <span className="row"><span className="muted">{card ? `Card 1 of ${due.length}` : ''}</span><button className="btn link" onClick={() => setMode('browse')}>Browse {inDeck.length}</button></span>
            </div>
            {card ? (
              <>
                <button className="flash" onClick={() => setShown(!shown)} aria-label={shown ? 'Show question' : 'Show answer'}>
                  <span className="eyebrow">{shown ? 'Answer' : 'Question'}</span>
                  <span className="q">{shown ? card.back : card.front}</span>
                  {!shown && <span className="small muted">Say the answer out loud, then click to check</span>}
                </button>
                <div className="row center">
                  <button className="btn" onClick={() => answer(false)} disabled={!shown}>Not yet</button>
                  <button className="btn primary" onClick={() => answer(true)} disabled={!shown}>Got it</button>
                </div>
              </>
            ) : <Empty title="All caught up" hint="No cards are due in this deck. Cards you got right come back after 1, 2, 4, 8 and 16 days." />}
          </>
        )}
      </div>
    </div>
  )
}

function Notes() {
  const notes = useStore(s => s.notes), subjects = useStore(s => s.subjects), add = useStore(s => s.add), update = useStore(s => s.update), remove = useStore(s => s.remove)
  const [id, setId] = useState<string | null>(notes[0]?.id ?? null), [q, setQ] = useState('')
  const sorted = [...notes].filter(n => (n.title + n.body).toLowerCase().includes(q.toLowerCase())).sort((a, b) => b.updatedAt - a.updatedAt)
  const n = notes.find(x => x.id === id)
  const create = () => setId(add('notes', { title: '', body: '', updatedAt: Date.now() }))
  return (
    <div className="panes">
      <div className="card col p2" style={{ gap: 8 }}>
        <div className="row"><input className="input" placeholder="Search notes" value={q} onChange={e => setQ(e.target.value)} aria-label="Search notes" /><button className="btn primary" onClick={create} aria-label="New note"><Plus size={16} />New</button></div>
        {sorted.map(x => (
          <button key={x.id} className={'note-row' + (x.id === id ? ' on' : '')} onClick={() => setId(x.id)}>
            <div className="xb truncate">{x.title || 'Untitled'}</div>
            <div className="small muted truncate">{[subjects.find(s => s.id === x.subjectId)?.name, `${words(x.body)} words`].filter(Boolean).join(' · ')}</div>
          </button>
        ))}
        {sorted.length === 0 && <p className="small muted">{q ? 'No note matches.' : 'No notes yet.'}</p>}
      </div>
      <div className="card pad col p3">
        {n ? (
          <>
            <div className="row">
              <input className="note-title" value={n.title} placeholder="Title" maxLength={120} onChange={e => update('notes', n.id, { title: e.target.value, updatedAt: Date.now() })} aria-label="Note title" />
              <div style={{ width: 170 }}><SubjectSelect value={n.subjectId} onChange={v => update('notes', n.id, { subjectId: v })} /></div>
              <button className="icon-btn" aria-label="Delete note" onClick={() => { remove('notes', n.id, 'Note'); setId(null) }}><Trash2 size={16} /></button>
            </div>
            <textarea className="note-body" value={n.body} placeholder="Write here." onChange={e => update('notes', n.id, { body: e.target.value, updatedAt: Date.now() })} aria-label="Note text" />
            <span className="small muted">Saved automatically · {words(n.body)} words</span>
          </>
        ) : <Empty icon={<StickyNote size={22} />} title="Pick or create a note" hint="Quick notes per subject: formulas, summaries, questions for your teacher."><button className="btn primary" onClick={create}>New note</button></Empty>}
      </div>
    </div>
  )
}

function Grades() {
  const grades = useStore(s => s.grades), subjects = useStore(s => s.subjects), add = useStore(s => s.add), remove = useStore(s => s.remove)
  const avg = (list: typeof grades) => { const w = list.reduce((a, g) => a + g.weight, 0); return w ? list.reduce((a, g) => a + (g.score / g.max) * g.weight, 0) / w : null }
  const on20 = (v: number | null) => (v === null ? '–' : (v * 20).toFixed(1))
  const all = avg(grades)
  return (
    <div className="panes">
      <div className="card p3">
        {grades.length === 0 && <p className="ink2">Add a result to see your weighted average, overall and per subject.</p>}
        {grades.map(g => (
          <div className="item" key={g.id}>
            <i className="dot" style={{ background: subjects.find(s => s.id === g.subjectId)?.color }} />
            <div className="grow"><div className="b truncate">{g.name}</div><div className="small muted">{subjects.find(s => s.id === g.subjectId)?.name ?? 'No subject'} · weight {g.weight}</div></div>
            <b className="xb">{g.score} / {g.max}</b>
            <button className="icon-btn" aria-label={`Delete ${g.name}`} onClick={() => remove('grades', g.id, 'Result')}><Trash2 size={15} /></button>
          </div>
        ))}
        <form className="row wrap" style={{ marginTop: 14, alignItems: 'flex-end' }} onSubmit={e => {
          const f = formData(e), max = +f.max
          if (!(max > 0) || +f.score < 0 || +f.score > max) return useStore.getState().say('The score must be between 0 and the maximum')
          add('grades', { name: f.name.trim(), subjectId: f.subjectId || undefined, score: +f.score, max, weight: Math.max(0.1, +f.weight || 1) }); e.currentTarget.reset()
        }}>
          <Field label="Assessment" grow><input className="input" name="name" required maxLength={60} placeholder="Midterm" /></Field>
          <Field label="Subject"><SubjectSelect /></Field>
          <Field label="Score"><input className="input" style={{ width: 76 }} name="score" type="number" step="any" min={0} required /></Field>
          <Field label="Out of"><input className="input" style={{ width: 76 }} name="max" type="number" step="any" min={1} defaultValue={20} required /></Field>
          <Field label="Weight"><input className="input" style={{ width: 76 }} name="weight" type="number" step="any" min={0.1} defaultValue={1} /></Field>
          <button className="btn primary">Add</button>
        </form>
      </div>
      <div className="card pad col p2">
        <div className="eyebrow">Weighted average</div>
        <div><span className="avg">{on20(all)}</span><span className="muted"> / 20</span></div>
        <div className="ink2">{all === null ? 'No results yet' : `${(all * 100).toFixed(1)} percent overall`}</div>
        {subjects.filter(s => grades.some(g => g.subjectId === s.id)).map(s => (
          <div className="row between" key={s.id}><SubjectTag id={s.id} /><b>{on20(avg(grades.filter(g => g.subjectId === s.id)))}</b></div>
        ))}
      </div>
    </div>
  )
}

function Methods() {
  const say = useStore(s => s.say), go = useStore(s => s.go), running = useStore(s => s.timer.running)
  return (
    <div className="grid fit-250">
      {TECHNIQUES.map(t => (
        <details className="card col" key={t.name} style={{ gap: 8 }}>
          <summary style={{ cursor: 'pointer', listStyle: 'none' }}>
            <h3>{t.name}</h3><p className="ink2">{t.summary}</p>
          </summary>
          <ol style={{ margin: '10px 0', paddingLeft: 20 }} className="col gap-s small ink2">{t.steps.map(s => <li key={s}>{s}</li>)}</ol>
          {t.presetId && <button className="btn soft sm" onClick={() => { if (running) return say('Pause the running timer first'); setPreset(t.presetId!); go('focus'); say(`${t.name} rhythm is set`) }}>Use this rhythm</button>}
        </details>
      ))}
    </div>
  )
}
