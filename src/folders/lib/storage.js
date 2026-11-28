// Folders + Documents storage backed by localStorage.
// Folders form a tree through parentId (null at the root).
// Documents are leaves that belong to exactly one folder.

const FOLDERS_KEY = 'elyndra.folders.v1'
const DOCS_KEY = 'elyndra.documents.v1'

export function uid() {
  return Math.random().toString(36).slice(2, 10)
}

function read(key) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function write(key, arr) {
  try {
    localStorage.setItem(key, JSON.stringify(arr))
  } catch {
    // quota exceeded — silent for now
  }
}

export function listFolders() {
  return read(FOLDERS_KEY)
}

export function listDocuments() {
  return read(DOCS_KEY)
}

export function createFolder({ name, parentId = null }) {
  const folders = listFolders()
  const folder = {
    id: uid(),
    name: String(name || 'Dossier').trim() || 'Dossier',
    parentId,
    createdAt: Date.now(),
  }
  folders.push(folder)
  write(FOLDERS_KEY, folders)
  return folder
}

export function renameFolder(id, name) {
  const folders = listFolders().map((f) =>
    f.id === id ? { ...f, name: String(name).trim() || f.name } : f,
  )
  write(FOLDERS_KEY, folders)
}

function descendantIds(id, allFolders) {
  const direct = allFolders.filter((f) => f.parentId === id)
  return [id, ...direct.flatMap((f) => descendantIds(f.id, allFolders))]
}

export function deleteFolderRecursive(id) {
  const folders = listFolders()
  const toDelete = new Set(descendantIds(id, folders))
  write(
    FOLDERS_KEY,
    folders.filter((f) => !toDelete.has(f.id)),
  )
  const docs = listDocuments()
  write(
    DOCS_KEY,
    docs.filter((d) => !toDelete.has(d.folderId)),
  )
}

export function addDocument({ folderId, name, mime, src, size }) {
  const docs = listDocuments()
  const doc = {
    id: uid(),
    folderId: folderId || null,
    name: name || 'Document',
    mime: mime || 'application/octet-stream',
    src,
    size: size || 0,
    createdAt: Date.now(),
  }
  docs.push(doc)
  write(DOCS_KEY, docs)
  return doc
}

export function renameDocument(id, name) {
  const docs = listDocuments().map((d) =>
    d.id === id ? { ...d, name: String(name).trim() || d.name } : d,
  )
  write(DOCS_KEY, docs)
}

export function deleteDocument(id) {
  write(
    DOCS_KEY,
    listDocuments().filter((d) => d.id !== id),
  )
}

export function moveDocument(id, folderId) {
  write(
    DOCS_KEY,
    listDocuments().map((d) => (d.id === id ? { ...d, folderId } : d)),
  )
}

export function moveFolder(id, newParentId) {
  // Prevent moving a folder into one of its own descendants.
  const folders = listFolders()
  const banned = new Set(descendantIds(id, folders))
  if (banned.has(newParentId)) return false
  write(
    FOLDERS_KEY,
    folders.map((f) => (f.id === id ? { ...f, parentId: newParentId } : f)),
  )
  return true
}

export function pathTo(folderId, folders = listFolders()) {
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
