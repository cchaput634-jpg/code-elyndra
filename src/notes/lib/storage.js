// Notes are persisted as ONE row in the existing `presets` table so we
// don't need a new Supabase table. The row id is '__notes_board__' and
// its `doc` column holds { notes: [...] }.

import { supabase } from '../../lib/supabase.js'

export const COLORS = ['yellow', 'pink', 'blue', 'green', 'orange', 'violet']

const ROW_ID = '__notes_board__'

export function uid() {
  return Math.random().toString(36).slice(2, 10)
}

function normalize(n) {
  return {
    id: n.id,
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

async function readManifest() {
  const { data, error } = await supabase
    .from('presets')
    .select('doc')
    .eq('id', ROW_ID)
    .maybeSingle()
  if (error) {
    console.error('readManifest', error)
    return []
  }
  return (data?.doc?.notes || []).map(normalize)
}

async function writeManifest(notes) {
  const row = {
    id: ROW_ID,
    name: 'Notes board',
    doc: { notes },
    updated_at: new Date().toISOString(),
  }
  const { error } = await supabase.from('presets').upsert(row, { onConflict: 'id' })
  if (error) console.error('writeManifest', error)
}

export async function listNotes() {
  return readManifest()
}

export async function createNote({ x, y, color = 'yellow', rotation = 0 }) {
  const notes = await readManifest()
  const note = normalize({
    id: uid(),
    content: '',
    color,
    x,
    y,
    w: 220,
    h: 200,
    rotation,
    createdAt: Date.now(),
  })
  notes.push(note)
  await writeManifest(notes)
  return note
}

export async function updateNote(id, patch) {
  const notes = await readManifest()
  const next = notes.map((n) => (n.id === id ? { ...n, ...patch } : n))
  await writeManifest(next)
}

export async function deleteNote(id) {
  const notes = await readManifest()
  await writeManifest(notes.filter((n) => n.id !== id))
}
