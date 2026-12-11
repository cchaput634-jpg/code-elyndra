import { useEffect, useRef, useState } from 'react'
import { Rnd } from 'react-rnd'
import {
  COLORS,
  activeNotesBackend,
  createNote,
  deleteNote,
  listNotes,
  updateNote,
} from './lib/storage.js'
import { useUi } from '../components/ToastContext.jsx'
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
  const { toast, confirm: askConfirm } = useUi()
  const [notes, setNotes] = useState([])
  const [loading, setLoading] = useState(true)
  const [saveState, setSaveState] = useState('idle') // 'idle' | 'saving' | 'saved'
  const [nextColor, setNextColor] = useState('yellow')
  const [layoutMode, setLayoutMode] = useState('board') // 'board' | 'grid'
  const [editingId, setEditingId] = useState(null)
  const [colorMenuId, setColorMenuId] = useState(null)
  const boardRef = useRef(null)
  const pendingTimers = useRef(new Map())
  const pendingPatches = useRef(new Map())

  const refresh = async () => {
    setNotes(await listNotes())
    setLoading(false)
  }

  useEffect(() => {
    refresh()
    return () => {
      // Flush any pending debounced saves on unmount
      for (const [id, timer] of pendingTimers.current.entries()) {
        clearTimeout(timer)
        const patch = pendingPatches.current.get(id)
        if (patch) updateNote(id, patch)
      }
      pendingTimers.current.clear()
      pendingPatches.current.clear()
    }
  }, [])

  const flushSave = async (id) => {
    const timer = pendingTimers.current.get(id)
    if (timer) {
      clearTimeout(timer)
      pendingTimers.current.delete(id)
    }
    const patch = pendingPatches.current.get(id)
    if (!patch) return
    pendingPatches.current.delete(id)
    setSaveState('saving')
    await updateNote(id, patch)
    if (pendingTimers.current.size === 0) {
      setSaveState('saved')
    }
  }

  const scheduleSave = (id, patch, immediate = false) => {
    setNotes((cur) => cur.map((n) => (n.id === id ? { ...n, ...patch } : n)))
    const prev = pendingPatches.current.get(id) || {}
    pendingPatches.current.set(id, { ...prev, ...patch })

    if (immediate) {
      flushSave(id)
      return
    }

    setSaveState('saving')
    const existing = pendingTimers.current.get(id)
    if (existing) clearTimeout(existing)
    const timer = setTimeout(() => {
      flushSave(id)
    }, 500)
    pendingTimers.current.set(id, timer)
  }

  const handleAdd = async () => {
    const board = boardRef.current
    const w = board?.clientWidth ?? 800
    const h = board?.clientHeight ?? 500
    const scroll = { x: board?.scrollLeft ?? 0, y: board?.scrollTop ?? 0 }
    const x = Math.max(20, scroll.x + Math.round(w / 2 - 115 + (Math.random() * 120 - 60)))
    const y = Math.max(20, scroll.y + Math.round(h / 2 - 105 + (Math.random() * 120 - 60)))
    const rotation = Math.round((Math.random() * 8 - 4) * 10) / 10
    setSaveState('saving')
    const note = await createNote({ x, y, color: nextColor, rotation })
    if (note) setNotes((cur) => [...cur, note])
    setSaveState('saved')
  }

  const handleDelete = async (note) => {
    const label = note.title?.trim() || note.content?.trim().slice(0, 36) || 'ce post-it'
    const ok = await askConfirm({
      title: 'Supprimer le post-it',
      message: `Supprimer « ${label} » ?`,
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (!ok) return
    const timer = pendingTimers.current.get(note.id)
    if (timer) {
      clearTimeout(timer)
      pendingTimers.current.delete(note.id)
      pendingPatches.current.delete(note.id)
    }
    setNotes((cur) => cur.filter((n) => n.id !== note.id))
    setSaveState('saving')
    await deleteNote(note.id)
    setSaveState('saved')
    toast.info('Post-it supprimé.')
  }

  // Neatly arranges all notes in rows on the corkboard.
  const handleTidyBoard = async () => {
    const boardW = boardRef.current?.clientWidth || 1000
    const gap = 24
    const colW = 240
    const cols = Math.max(1, Math.floor((boardW - gap) / (colW + gap)))
    const updated = notes.map((n, idx) => {
      const col = idx % cols
      const row = Math.floor(idx / cols)
      return {
        ...n,
        x: gap + col * (colW + gap),
        y: gap + row * (230 + gap),
        w: Math.max(210, Math.min(240, n.w || 230)),
        h: Math.max(190, Math.min(220, n.h || 210)),
        rotation: 0,
      }
    })
    setNotes(updated)
    setSaveState('saving')
    await Promise.all(
      updated.map((n) =>
        updateNote(n.id, { x: n.x, y: n.y, w: n.w, h: n.h, rotation: 0 }),
      ),
    )
    setSaveState('saved')
    toast.success('Tableau réorganisé.')
  }

  const renderPaper = (n, isGrid) => (
    <div
      className="notes-paper"
      style={isGrid ? undefined : { transform: `rotate(${n.rotation}deg)` }}
    >
      {!isGrid ? <div className="notes-pin" /> : null}
      {!isGrid ? <div className="notes-handle" /> : null}

      <div className="notes-card-controls">
        <button
          type="button"
          className="notes-ctrl-btn"
          title="Changer la couleur"
          aria-label="Changer la couleur"
          onClick={(e) => {
            e.stopPropagation()
            setColorMenuId((cur) => (cur === n.id ? null : n.id))
          }}
        >
          ●
        </button>
        <button
          type="button"
          className="notes-delete"
          onClick={() => handleDelete(n)}
          aria-label="Supprimer"
          title="Supprimer ce post-it"
        >
          ×
        </button>
      </div>

      {colorMenuId === n.id ? (
        <div
          className="notes-inline-colors"
          onClick={(e) => e.stopPropagation()}
        >
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              className={`notes-color-sm notes-color-${c} ${n.color === c ? 'on' : ''}`}
              title={COLOR_LABELS[c] || c}
              onClick={() => {
                scheduleSave(n.id, { color: c }, true)
                setColorMenuId(null)
              }}
            />
          ))}
        </div>
      ) : null}

      <input
        type="text"
        className="notes-title"
        value={n.title || ''}
        placeholder="Titre (optionnel)…"
        onFocus={() => setEditingId(n.id)}
        onBlur={() => {
          setEditingId(null)
          flushSave(n.id)
        }}
        onChange={(e) => scheduleSave(n.id, { title: e.target.value })}
      />
      <textarea
        className="notes-text"
        value={n.content}
        placeholder="Écrire…"
        onFocus={() => setEditingId(n.id)}
        onBlur={() => {
          setEditingId(null)
          flushSave(n.id)
        }}
        onChange={(e) => scheduleSave(n.id, { content: e.target.value })}
      />
    </div>
  )

  return (
    <div className="notes-root" onClick={() => colorMenuId && setColorMenuId(null)}>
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

        <div className="notes-mode-switch" role="group" aria-label="Mode d'affichage">
          <button
            type="button"
            className={`notes-mode-btn ${layoutMode === 'board' ? 'on' : ''}`}
            onClick={() => setLayoutMode('board')}
          >
            Tableau liège
          </button>
          <button
            type="button"
            className={`notes-mode-btn ${layoutMode === 'grid' ? 'on' : ''}`}
            onClick={() => setLayoutMode('grid')}
          >
            Grille
          </button>
        </div>

        {layoutMode === 'board' && notes.length > 0 ? (
          <button
            type="button"
            className="notes-tidy-btn"
            onClick={handleTidyBoard}
            title="Aligner proprement tous les post-its"
          >
            Réorganiser
          </button>
        ) : null}

        <span className="notes-status">
          {saveState === 'saving'
            ? 'Enregistrement…'
            : saveState === 'saved'
              ? 'Enregistré ✓'
              : ''}
        </span>

        <span className="notes-count" title={`Stockage : ${activeNotesBackend()}`}>
          {loading
            ? 'Chargement…'
            : `${notes.length} post-it${notes.length > 1 ? 's' : ''} · ${activeNotesBackend()}`}
        </span>
      </div>

      {layoutMode === 'grid' ? (
        <div className="notes-grid">
          {notes.length === 0 && !loading ? (
            <div className="notes-empty">
              Aucun post-it. Cliquez sur « + Nouveau post-it » pour commencer.
            </div>
          ) : (
            notes.map((n) => (
              <div key={n.id} className={`notes-grid-card notes-${n.color}`}>
                {renderPaper(n, true)}
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="notes-board" ref={boardRef}>
          {notes.map((n) => (
            <Rnd
              key={n.id}
              className={`notes-rnd notes-${n.color}`}
              default={{ x: n.x, y: n.y, width: n.w, height: n.h }}
              position={{ x: n.x, y: n.y }}
              size={{ width: n.w, height: n.h }}
              minWidth={160}
              minHeight={140}
              bounds="parent"
              dragHandleClassName="notes-handle"
              disableDragging={editingId === n.id}
              onDragStop={(_, d) =>
                scheduleSave(n.id, { x: Math.round(d.x), y: Math.round(d.y) }, true)
              }
              onResizeStop={(_, __, ref, ___, pos) =>
                scheduleSave(
                  n.id,
                  {
                    w: Math.round(parseFloat(ref.style.width)),
                    h: Math.round(parseFloat(ref.style.height)),
                    x: Math.round(pos.x),
                    y: Math.round(pos.y),
                  },
                  true,
                )
              }
            >
              {renderPaper(n, false)}
            </Rnd>
          ))}
        </div>
      )}
    </div>
  )
}
