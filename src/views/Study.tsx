import { useState } from 'react'
import { Layers, Plus, StickyNote, Trash2 } from 'lucide-react'
import { setPreset } from '../engine'
import { TECHNIQUES, dateKey, leitner } from '../lib'
import { useStore } from '../store'
import { Empty, Field, Seg, SubjectSelect, SubjectTag, formData } from '../ui'

const TABS = [['cards', 'Flashcards'], ['notes', 'Notes'], ['grades', 'Grades'], ['methods', 'Study methods']] as const

export default function Study() {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('cards')
  return (
    <div className="col gap-l">
      <Seg options={TABS} value={tab} onChange={setTab} label="Study tool" />
      {tab === 'cards' && <Flashcards />}
      {tab === 'notes' && <Notes />}
      {tab === 'grades' && <Grades />}
      {tab === 'methods' && <Methods />}
    </div>
  )
}

function Flashcards() {
  const cards = useStore(s => s.cards), add = useStore(s => s.add), update = useStore(s => s.update), remove = useStore(s => s.remove)
  const [deck, setDeck] = useState(''), [shown, setShown] = useState(false), [browse, setBrowse] = useState(false)
  const today = dateKey()
  const decks = [...new Set(cards.map(c => c.deck))].sort()
  const inDeck = cards.filter(c => !deck || c.deck === deck)
  const due = inDeck.filter(c => c.due <= today)
  const card = due[0]
  const answer = (ok: boolean) => { update('cards', card.id, leitner(card.box, ok, today)); setShown(false) }

  return (
    <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.4fr) minmax(280px, 1fr)' }}>
      <div className="col">
        <div className="row wrap gap-s">
          <button className={'chip' + (!deck ? ' on' : '')} onClick={() => setDeck('')}>All decks</button>
          {decks.map(d => <button key={d} className={'chip' + (deck === d ? ' on' : '')} onClick={() => setDeck(d)}>{d}<span className="small" style={{ opacity: 0.7 }}>{cards.filter(c => c.deck === d && c.due <= today).length}</span></button>)}
          <span className="grow" />
          <button className="btn sm ghost" onClick={() => setBrowse(b => !b)}>{browse ? 'Back to review' : `Browse ${inDeck.length} cards`}</button>
        </div>
        {browse ? (
          <div className="card list">
            {inDeck.length === 0 && <p className="muted small">No cards here yet.</p>}
            {inDeck.map(c => (
              <div className="item" key={c.id}>
                <div className="grow"><b>{c.front}</b><div className="small muted">{c.back}</div></div>
                <span className="badge" title="Leitner box: higher means you know it better">Box {c.box}</span>
                <button className="icon-btn" aria-label="Delete card" onClick={() => remove('cards', c.id, 'Card')}><Trash2 size={15} /></button>
              </div>
            ))}
          </div>
        ) : card ? (
          <div className="card col">
            <div className="row between small muted"><span>{card.deck} · box {card.box} of 5</span><span>{due.length} due</span></div>
            <div className="flash">{shown ? card.back : card.front}</div>
            {shown ? (
              <div className="row center">
                <button className="btn lg" onClick={() => answer(false)}>Missed it</button>
                <button className="btn primary lg" onClick={() => answer(true)}>Got it</button>
              </div>
            ) : <div className="row center"><button className="btn primary lg" onClick={() => setShown(true)}>Show answer</button></div>}
          </div>
        ) : (
          <div className="card"><Empty icon={<Layers />} title={inDeck.length ? 'All caught up' : 'No flashcards yet'} hint={inDeck.length ? 'No cards are due. Cards you got right come back after 1, 2, 4, 8 and 16 days.' : 'Write a question on the front and the answer on the back. Review a few every day.'} /></div>
        )}
      </div>
      <div className="card">
        <h3>New card</h3>
        <form className="form" onSubmit={e => { const f = formData(e); add('cards', { deck: f.deck.trim() || 'General', front: f.front.trim(), back: f.back.trim(), box: 1, due: today }); e.currentTarget.front.value = ''; e.currentTarget.back.value = ''; e.currentTarget.front.focus() }}>
          <Field label="Deck"><input className="input" name="deck" list="decks" defaultValue={deck} placeholder="Calculus" maxLength={40} /><datalist id="decks">{decks.map(d => <option key={d} value={d} />)}</datalist></Field>
          <Field label="Front (question)"><textarea className="input" name="front" required maxLength={500} /></Field>
          <Field label="Back (answer)"><textarea className="input" name="back" required maxLength={1000} /></Field>
          <button className="btn primary" style={{ alignSelf: 'flex-start' }}><Plus size={16} />Add card</button>
        </form>
      </div>
    </div>
  )
}

function Notes() {
  const notes = useStore(s => s.notes), add = useStore(s => s.add), update = useStore(s => s.update), remove = useStore(s => s.remove)
  const [id, setId] = useState<string | null>(notes[0]?.id ?? null), [q, setQ] = useState('')
  const sorted = [...notes].filter(n => (n.title + n.body).toLowerCase().includes(q.toLowerCase())).sort((a, b) => b.updatedAt - a.updatedAt)
  const n = notes.find(x => x.id === id)
  const create = () => setId(add('notes', { title: '', body: '', updatedAt: Date.now() }))
  return (
    <div className="notes">
      <div className="card col">
        <button className="btn primary" onClick={create}><Plus size={16} />New note</button>
        <input className="input" placeholder="Search notes" value={q} onChange={e => setQ(e.target.value)} aria-label="Search notes" />
        <div className="list">
          {sorted.map(x => (
            <button key={x.id} className="item click" style={{ background: x.id === id ? 'var(--surface-2)' : undefined, textAlign: 'left' }} onClick={() => setId(x.id)}>
              <div className="grow"><div className="truncate"><b>{x.title || 'Untitled'}</b></div><div className="small muted truncate">{x.body.slice(0, 60) || 'Empty'}</div></div>
            </button>
          ))}
        </div>
      </div>
      <div className="card col">
        {n ? (
          <>
            <div className="row">
              <input className="note-title" value={n.title} placeholder="Title" maxLength={120} onChange={e => update('notes', n.id, { title: e.target.value, updatedAt: Date.now() })} aria-label="Note title" />
              <div style={{ width: 190 }}><SubjectSelect value={n.subjectId} onChange={v => update('notes', n.id, { subjectId: v })} /></div>
              <button className="icon-btn" aria-label="Delete note" onClick={() => { remove('notes', n.id, 'Note'); setId(null) }}><Trash2 size={16} /></button>
            </div>
            <textarea className="note-body grow" value={n.body} placeholder="Write here. Saved as you type." onChange={e => update('notes', n.id, { body: e.target.value, updatedAt: Date.now() })} aria-label="Note text" />
            <span className="small muted">{n.body.trim() ? n.body.trim().split(/\s+/).length : 0} words · saved automatically <SubjectTag id={n.subjectId} /></span>
          </>
        ) : <Empty icon={<StickyNote />} title="Pick or create a note" hint="Quick notes per subject: formulas, summaries, questions for your teacher."><button className="btn primary" onClick={create}><Plus size={16} />New note</button></Empty>}
      </div>
    </div>
  )
}

function Grades() {
  const grades = useStore(s => s.grades), subjects = useStore(s => s.subjects), add = useStore(s => s.add), remove = useStore(s => s.remove)
  const avg = (list: typeof grades) => { const w = list.reduce((a, g) => a + g.weight, 0); return w ? list.reduce((a, g) => a + (g.score / g.max) * g.weight, 0) / w : null }
  const pct = (v: number | null) => (v === null ? '–' : `${(v * 100).toFixed(1)}%`)
  const on20 = (v: number | null) => (v === null ? '' : `${(v * 20).toFixed(2)} / 20`)
  const all = avg(grades)
  return (
    <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.5fr) minmax(280px, 1fr)' }}>
      <div className="card">
        <h3>Results</h3>
        {grades.length === 0 ? <p className="muted small">Add a result to see your weighted average overall and per subject.</p> : (
          <table className="tbl">
            <thead><tr><th>Assessment</th><th>Subject</th><th>Score</th><th>Weight</th><th /></tr></thead>
            <tbody>
              {grades.map(g => (
                <tr key={g.id}><td><b>{g.name}</b></td><td><SubjectTag id={g.subjectId} /></td><td className="num">{g.score} / {g.max}</td><td>×{g.weight}</td>
                  <td><button className="icon-btn" aria-label="Delete result" onClick={() => remove('grades', g.id, 'Result')}><Trash2 size={15} /></button></td></tr>
              ))}
            </tbody>
          </table>
        )}
        <form className="row wrap" style={{ marginTop: 14, alignItems: 'flex-end' }} onSubmit={e => {
          const f = formData(e), max = +f.max
          if (!(max > 0) || +f.score < 0 || +f.score > max) return useStore.getState().say('Score must be between 0 and the maximum')
          add('grades', { name: f.name.trim(), subjectId: f.subjectId || undefined, score: +f.score, max, weight: Math.max(0.1, +f.weight || 1) }); e.currentTarget.reset()
        }}>
          <Field label="Assessment" grow><input className="input" name="name" required maxLength={60} placeholder="Midterm" /></Field>
          <Field label="Subject"><SubjectSelect /></Field>
          <Field label="Score"><input className="input" style={{ width: 80 }} name="score" type="number" step="any" min={0} required /></Field>
          <Field label="Out of"><input className="input" style={{ width: 80 }} name="max" type="number" step="any" min={1} defaultValue={20} required /></Field>
          <Field label="Weight"><input className="input" style={{ width: 80 }} name="weight" type="number" step="any" min={0.1} defaultValue={1} /></Field>
          <button className="btn primary"><Plus size={16} />Add</button>
        </form>
      </div>
      <div className="card col">
        <h3>Averages</h3>
        <div><div className="small muted">Overall, weighted</div><div className="num" style={{ fontSize: 34 }}>{pct(all)}</div><div className="small muted">{on20(all)}</div></div>
        {subjects.filter(s => grades.some(g => g.subjectId === s.id)).map(s => { const v = avg(grades.filter(g => g.subjectId === s.id)); return (
          <div className="row between" key={s.id}><span className="row gap-s"><i className="dot" style={{ background: s.color }} />{s.name}</span><b className="num">{pct(v)} <span className="muted small">{on20(v)}</span></b></div>
        ) })}
      </div>
    </div>
  )
}

function Methods() {
  const go = useStore(s => s.go), say = useStore(s => s.say), running = useStore(s => s.timer.running)
  return (
    <div className="grid auto">
      {TECHNIQUES.map(t => (
        <div className="card col" key={t.name}>
          <div><h3>{t.name}</h3><p className="muted">{t.summary}</p></div>
          <ol style={{ margin: 0, paddingLeft: 20 }} className="col gap-s">{t.steps.map(s => <li key={s}>{s}</li>)}</ol>
          {t.presetId && <button className="btn sm" style={{ alignSelf: 'flex-start', marginTop: 'auto' }} onClick={() => { if (running) return say('Pause the running timer first'); setPreset(t.presetId!); go('focus') }}>Use this timer rhythm</button>}
        </div>
      ))}
    </div>
  )
}
