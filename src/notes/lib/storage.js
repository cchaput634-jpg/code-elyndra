// Post-it storage: uses Cloudflare D1 (via the companion Cloudflare Worker)
// when VITE_R2_WORKER_URL is configured and D1 is bound, and falls back
// automatically to Supabase (`presets` row '__notes_board__') otherwise.

import { supabase } from '../../lib/supabase.js'

export const COLORS = ['yellow', 'pink', 'blue', 'green', 'orange', 'violet']

const ROW_ID = '__notes_board__'
const WORKER_URL = (import.meta.env.VITE_R2_WORKER_URL || '').replace(/\/+$/, '')
const WORKER_TOKEN = import.meta.env.VITE_R2_TOKEN || ''

// Runtime flag: starts true if WORKER_URL is configured; automatically falls
// back to Supabase if the worker returns 501 (D1 not bound yet).
let d1Available = Boolean(WORKER_URL)

export function activeNotesBackend() {
  return d1Available ? 'Cloudflare D1' : 'Supabase'
}

export function uid() {
  return Math.random().toString(36).slice(2, 10)
}

function normalizeNote(n) {
  return {
    id: n.id,
    title: n.title || '',
    content: n.content || '',
    color: n.color || 'yellow',
    x: n.x ?? 100,
    y: n.y ?? 100,
    w: n.w ?? 220,
    h: n.h ?? 200,
    rotation: n.rotation ?? 0,
    createdAt: n.createdAt ?? Date.now(),
  }
}

function workerHeaders(hasBody = false) {
  const h = {}
  if (hasBody) h['Content-Type'] = 'application/json'
  if (WORKER_TOKEN) h['X-Upload-Token'] = WORKER_TOKEN
  return h
}

// ---- Supabase fallback ----

async function readSupabaseManifest() {
  const { data, error } = await supabase
    .from('presets')
    .select('doc')
    .eq('id', ROW_ID)
    .maybeSingle()
  if (error) {
    console.error('readManifest', error)
    return []
  }
  return (data?.doc?.notes || []).map(normalizeNote)
}

async function writeSupabaseManifest(notes) {
  const row = {
    id: ROW_ID,
    name: 'Notes board',
    doc: { notes },
    updated_at: new Date().toISOString(),
  }
  const { error } = await supabase.from('presets').upsert(row, { onConflict: 'id' })
  if (error) console.error('writeManifest', error)
}

// ---- Public API ----

export async function listNotes() {
  if (d1Available) {
    try {
      const res = await fetch(`${WORKER_URL}/notes`)
      if (res.status === 501) {
        d1Available = false
      } else if (res.ok) {
        const data = await res.json()
        return (data.notes || []).map(normalizeNote)
      }
    } catch (e) {
      console.warn('D1 listNotes failed, falling back to Supabase', e)
      d1Available = false
    }
  }
  return readSupabaseManifest()
}

export async function createNote({
  x,
  y,
  color = 'yellow',
  rotation = 0,
  title = '',
}) {
  const note = normalizeNote({
    id: uid(),
    title,
    content: '',
    color,
    x,
    y,
    w: 230,
    h: 210,
    rotation,
    createdAt: Date.now(),
  })

  if (d1Available) {
    try {
      const res = await fetch(`${WORKER_URL}/notes`, {
        method: 'POST',
        headers: workerHeaders(true),
        body: JSON.stringify(note),
      })
      if (res.status === 501) {
        d1Available = false
      } else if (res.ok) {
        const data = await res.json()
        return normalizeNote(data.note || note)
      }
    } catch (e) {
      console.warn('D1 createNote failed, falling back to Supabase', e)
      d1Available = false
    }
  }

  const notes = await readSupabaseManifest()
  notes.push(note)
  await writeSupabaseManifest(notes)
  return note
}

export async function updateNote(id, patch) {
  if (d1Available) {
    try {
      const res = await fetch(`${WORKER_URL}/notes/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: workerHeaders(true),
        body: JSON.stringify(patch),
      })
      if (res.status === 501) {
        d1Available = false
      } else if (res.ok) {
        return
      }
    } catch (e) {
      console.warn('D1 updateNote failed, falling back to Supabase', e)
      d1Available = false
    }
  }

  const notes = await readSupabaseManifest()
  const next = notes.map((n) => (n.id === id ? { ...n, ...patch } : n))
  await writeSupabaseManifest(next)
}

export async function deleteNote(id) {
  if (d1Available) {
    try {
      const res = await fetch(`${WORKER_URL}/notes/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: workerHeaders(false),
      })
      if (res.status === 501) {
        d1Available = false
      } else if (res.ok) {
        return
      }
    } catch (e) {
      console.warn('D1 deleteNote failed, falling back to Supabase', e)
      d1Available = false
    }
  }

  const notes = await readSupabaseManifest()
  await writeSupabaseManifest(notes.filter((n) => n.id !== id))
}
