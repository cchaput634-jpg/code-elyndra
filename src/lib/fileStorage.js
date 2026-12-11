// Unified file storage client.
// Uses Cloudflare R2 (via the companion Cloudflare Worker) when
// VITE_R2_WORKER_URL is configured, and falls back to Supabase Storage otherwise.
// Existing documents stored in Supabase (paths without the 'r2:' prefix)
// remain readable and deletable seamlessly.

import { supabase, STORAGE_BUCKET } from './supabase.js'

const R2_PREFIX = 'r2:'
const R2_WORKER_URL = (import.meta.env.VITE_R2_WORKER_URL || '').replace(/\/+$/, '')
const R2_PUBLIC_URL = (import.meta.env.VITE_R2_PUBLIC_URL || '').replace(/\/+$/, '')
const R2_TOKEN = import.meta.env.VITE_R2_TOKEN || ''

export function isR2Enabled() {
  return Boolean(R2_WORKER_URL)
}

function encodeKey(key) {
  return key.split('/').map(encodeURIComponent).join('/')
}

export function getFileUrl(storagePath) {
  if (!storagePath) return null
  if (storagePath.startsWith(R2_PREFIX)) {
    const key = storagePath.slice(R2_PREFIX.length)
    const encoded = encodeKey(key)
    if (R2_PUBLIC_URL) return `${R2_PUBLIC_URL}/${encoded}`
    if (R2_WORKER_URL) return `${R2_WORKER_URL}/files/${encoded}`
    return null
  }
  return supabase.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath).data.publicUrl
}

export async function uploadFile(path, blob, contentType = 'application/octet-stream') {
  if (R2_WORKER_URL) {
    const headers = { 'Content-Type': contentType }
    if (R2_TOKEN) headers['X-Upload-Token'] = R2_TOKEN
    const res = await fetch(`${R2_WORKER_URL}/files/${encodeKey(path)}`, {
      method: 'PUT',
      headers,
      body: blob,
    })
    if (!res.ok) {
      const msg = await res.text().catch(() => res.statusText)
      throw new Error(`R2 upload failed (${res.status}): ${msg}`)
    }
    return `${R2_PREFIX}${path}`
  }

  const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, blob, {
    contentType,
    upsert: false,
  })
  if (error) throw error
  return path
}

export async function deleteFiles(storagePaths) {
  const list = (storagePaths || []).filter(Boolean)
  if (list.length === 0) return

  const r2Keys = list
    .filter((p) => p.startsWith(R2_PREFIX))
    .map((p) => p.slice(R2_PREFIX.length))
  const supaPaths = list.filter((p) => !p.startsWith(R2_PREFIX))

  if (r2Keys.length > 0 && R2_WORKER_URL) {
    const headers = R2_TOKEN ? { 'X-Upload-Token': R2_TOKEN } : {}
    await Promise.all(
      r2Keys.map((key) =>
        fetch(`${R2_WORKER_URL}/files/${encodeKey(key)}`, {
          method: 'DELETE',
          headers,
        }).catch((e) => console.error('R2 delete failed', key, e)),
      ),
    )
  }

  if (supaPaths.length > 0) {
    const { error } = await supabase.storage.from(STORAGE_BUCKET).remove(supaPaths)
    if (error) console.error('Supabase storage delete failed', error)
  }
}
