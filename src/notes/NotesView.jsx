import { useEffect, useRef, useState } from 'react'
import { Rnd } from 'react-rnd'
import {
  COLORS,
  createNote,
  deleteNote,
  listNotes,
  updateNote,
} from './lib/storage.js'
import './notes.css'

const COLOR_LABELS = {
  yellow: 'Jaune',
  pink: 'Rose',
  blue: 'Bleu',
  green: 'Vert',
  orange: 'Orange',
  violet: 'Violet',
}

export default function NotesView() {
  const [notes, setNotes] = useState([])
  const [loading, setLoading] = useState(true)
  const [nextColor, setNextColor] = useState('yellow')
  const [editingId, setEditingId] = useState(null)
  const boardRef = useRef(null)

  const refresh = async () => {
    setNotes(await listNotes())
    setLoading(false)
  }

  useEffect(() => {
    refresh()
  }, [])

  const handleAdd = async () => {
    const board = boardRef.current
    const w = board?.clientWidth ?? 800
    const h = board?.clientHeight ?? 500
    const scroll = { x: board?.scrollLeft ?? 0, y: board?.scrollTop ?? 0 }
    const x = scroll.x + Math.round(w / 2 - 110 + (Math.random() * 120 - 60))
    const y = scroll.y + Math.round(h / 2 - 100 + (Math.random() * 120 - 60))
    const rotation = Math.round((Math.random() * 10 - 5) * 10) / 10
    const note = await createNote({ x, y, color: nextColor, rotation })
    if (note) setNotes((cur) => [...cur, note])
  }

  const handleChange = (id, patch) => {
    setNotes((cur) => cur.map((n) => (n.id === id ? { ...n, ...patch } : n)))
    updateNote(id, patch)
  }

  const handleDelete = async (id) => {
    setNotes((cur) => cur.filter((n) => n.id !== id))
    await deleteNote(id)
  }

  return (
    <div className="notes-root">
      <div className="notes-toolbar">
        <button type="button" className="notes-add" onClick={handleAdd}>
          + Nouveau post-it
        </button>
        <div className="notes-color-picker" aria-label="Couleur par défaut">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              className={`notes-color notes-color-${c} ${nextColor === c ? 'on' : ''}`}
              onClick={() => setNextColor(c)}
              aria-label={COLOR_LABELS[c] || c}
              title={COLOR_LABELS[c] || c}
            />
          ))}
        </div>
        <span className="notes-count">
          {loading ? 'Chargement…' : `${notes.length} post-it${notes.length > 1 ? 's' : ''}`}
        </span>
      </div>

      <div className="notes-board" ref={boardRef}>
        {notes.map((n) => (
          <Rnd
            key={n.id}
            className={`notes-rnd notes-${n.color}`}
            default={{ x: n.x, y: n.y, width: n.w, height: n.h }}
            position={{ x: n.x, y: n.y }}
            size={{ width: n.w, height: n.h }}
            minWidth={140}
            minHeight={120}
            bounds="parent"
            dragHandleClassName="notes-handle"
            disableDragging={editingId === n.id}
            onDragStop={(_, d) => handleChange(n.id, { x: Math.round(d.x), y: Math.round(d.y) })}
            onResizeStop={(_, __, ref, ___, pos) =>
              handleChange(n.id, {
                w: Math.round(parseFloat(ref.style.width)),
                h: Math.round(parseFloat(ref.style.height)),
                x: Math.round(pos.x),
                y: Math.round(pos.y),
              })
            }
          >
            <div
              className="notes-paper"
              style={{ transform: `rotate(${n.rotation}deg)` }}
            >
              <div className="notes-pin" />
              <div className="notes-handle" />
              <button
                type="button"
                className="notes-delete"
                onClick={() => handleDelete(n.id)}
                aria-label="Supprimer"
              >
                ×
              </button>
              <textarea
                className="notes-text"
                value={n.content}
                placeholder="Écrire…"
                onFocus={() => setEditingId(n.id)}
                onBlur={() => setEditingId(null)}
                onChange={(e) => handleChange(n.id, { content: e.target.value })}
              />
            </div>
          </Rnd>
        ))}
      </div>
    </div>
  )
}
