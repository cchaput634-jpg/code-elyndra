import { supabase, STORAGE_BUCKET } from '../../lib/supabase.js'

export function uid() {
  return Math.random().toString(36).slice(2, 10)
}

// ---- Folder statuses (stored as a single JSON row in the presets table
// so no Supabase schema change is needed). ----

export const FOLDER_STATUSES = [
  { id: 'autre', label: 'Autre', color: '#e8e8e8' },
  { id: 'termine', label: 'Terminé', color: '#4caf50' },
  { id: 'en-cours', label: 'En cours', color: '#ff9800' },
  { id: 'non-traite', label: 'Non traité', color: '#e53935' },
]

const STATUS_ROW_ID = '__folder_statuses__'

async function readStatusMap() {
  const { data, error } = await supabase
    .from('presets')
    .select('doc')
    .eq('id', STATUS_ROW_ID)
    .maybeSingle()
  if (error) {
    console.error('readStatusMap', error)
    return {}
  }
  return data?.doc?.map || {}
}

async function writeStatusMap(map) {
  const row = {
    id: STATUS_ROW_ID,
    name: 'Folder statuses',
    doc: { map },
    updated_at: new Date().toISOString(),
  }
  const { error } = await supabase.from('presets').upsert(row, { onConflict: 'id' })
  if (error) console.error('writeStatusMap', error)
}

export async function listFolderStatuses() {
  return readStatusMap()
}

export async function setFolderStatus(id, status) {
  const map = await readStatusMap()
  if (!status || status === 'autre') delete map[id]
  else map[id] = status
  await writeStatusMap(map)
}

function mapFolderRow(r) {
  return {
    id: r.id,
    name: r.name,
    parentId: r.parent_id,
    createdAt: r.created_at ? new Date(r.created_at).getTime() : Date.now(),
  }
}

function mapDocRow(r) {
  const publicUrl = r.storage_path
    ? supabase.storage.from(STORAGE_BUCKET).getPublicUrl(r.storage_path).data.publicUrl
    : null
  return {
    id: r.id,
    folderId: r.folder_id,
    name: r.name,
    mime: r.mime,
    size: r.size || 0,
    storagePath: r.storage_path,
    src: publicUrl,
    createdAt: r.created_at ? new Date(r.created_at).getTime() : Date.now(),
  }
}

export async function listFolders() {
  const { data, error } = await supabase.from('folders').select('*')
  if (error) {
    console.error('listFolders', error)
    return []
  }
  return data.map(mapFolderRow)
}

export async function listDocuments() {
  const { data, error } = await supabase.from('documents').select('*')
  if (error) {
    console.error('listDocuments', error)
    return []
  }
  return data.map(mapDocRow)
}

export async function createFolder({ name, parentId = null }) {
  const row = {
    id: uid(),
    name: String(name || 'Dossier').trim() || 'Dossier',
    parent_id: parentId,
  }
  const { data, error } = await supabase.from('folders').insert(row).select().single()
  if (error) {
    console.error('createFolder', error)
    return null
  }
  return mapFolderRow(data)
}

export async function renameFolder(id, name) {
  const { error } = await supabase
    .from('folders')
    .update({ name: String(name).trim() })
    .eq('id', id)
  if (error) console.error('renameFolder', error)
}

async function descendantIds(id) {
  const all = await listFolders()
  const children = (parent) => all.filter((f) => f.parentId === parent)
  const walk = (parent) => [parent, ...children(parent).flatMap((f) => walk(f.id))]
  return walk(id)
}

export async function deleteFolderRecursive(id) {
  const ids = await descendantIds(id)
  // Remove all docs' binary files too
  const { data: docs } = await supabase
    .from('documents')
    .select('storage_path')
    .in('folder_id', ids)
  const paths = (docs || []).map((d) => d.storage_path).filter(Boolean)
  if (paths.length) {
    await supabase.storage.from(STORAGE_BUCKET).remove(paths)
  }
  await supabase.from('folders').delete().in('id', ids)
}

export async function addDocument({ folderId, name, mime, src, size }) {
  // `src` is a Blob (from a generated PDF) or a data URL string (from
  // FileReader for a dropped file). Normalize to a Blob before upload.
  let blob
  if (src instanceof Blob) {
    blob = src
  } else if (typeof src === 'string' && src.startsWith('data:')) {
    const res = await fetch(src)
    blob = await res.blob()
  } else {
    blob = new Blob([src])
  }
  const id = uid()
  const safeName = name.replace(/[^a-zA-Z0-9._-]/g, '_')
  const path = `docs/${id}-${safeName}`
  const { error: upErr } = await supabase.storage.from(STORAGE_BUCKET).upload(path, blob, {
    contentType: mime || 'application/octet-stream',
    upsert: false,
  })
  if (upErr) {
    console.error('addDocument upload', upErr)
    return null
  }
  const row = {
    id,
    folder_id: folderId,
    name,
    mime,
    size: size || blob.size,
    storage_path: path,
  }
  const { data, error } = await supabase.from('documents').insert(row).select().single()
  if (error) {
    console.error('addDocument insert', error)
    await supabase.storage.from(STORAGE_BUCKET).remove([path])
    return null
  }
  return mapDocRow(data)
}

export async function renameDocument(id, name) {
  const { error } = await supabase
    .from('documents')
    .update({ name: String(name).trim() })
    .eq('id', id)
  if (error) console.error('renameDocument', error)
}

export async function deleteDocument(id) {
  const { data: row } = await supabase
    .from('documents')
    .select('storage_path')
    .eq('id', id)
    .single()
  if (row?.storage_path) {
    await supabase.storage.from(STORAGE_BUCKET).remove([row.storage_path])
  }
  await supabase.from('documents').delete().eq('id', id)
}

export async function moveDocument(id, folderId) {
  const { error } = await supabase
    .from('documents')
    .update({ folder_id: folderId })
    .eq('id', id)
  if (error) console.error('moveDocument', error)
}

export async function moveFolder(id, newParentId) {
  const ids = await descendantIds(id)
  if (ids.includes(newParentId)) return false
  const { error } = await supabase
    .from('folders')
    .update({ parent_id: newParentId })
    .eq('id', id)
  if (error) {
    console.error('moveFolder', error)
    return false
  }
  return true
}

export function pathTo(folderId, folders) {
  const map = new Map(folders.map((f) => [f.id, f]))
  const out = []
  let cur = map.get(folderId)
  while (cur) {
    out.unshift(cur)
    cur = cur.parentId ? map.get(cur.parentId) : null
  }
  return out
}

export function formatSize(bytes) {
  if (!bytes) return ''
  const units = ['o', 'Ko', 'Mo', 'Go']
  let v = bytes
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${v.toFixed(v < 10 && i > 0 ? 1 : 0)} ${units[i]}`
}
