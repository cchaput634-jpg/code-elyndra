import { supabase, STORAGE_BUCKET } from '../../lib/supabase.js'

const BUILT_IN = [
  {
    id: 'builtin-signature-alice',
    name: 'Signature — Alice Hecalys',
    category: 'signature',
    src: '/asset-signature-alice.png',
    builtin: true,
  },
  {
    id: 'builtin-balance-justice',
    name: 'Balance de la justice',
    category: 'sceau',
    src: '/asset-balance-justice.png',
    builtin: true,
  },
  {
    id: 'builtin-bureau-procureur',
    name: 'Bureau du Procureur',
    category: 'sceau',
    src: '/asset-bureau-procureur.png',
    builtin: true,
  },
]

function mapAssetRow(r) {
  const publicUrl = r.storage_path
    ? supabase.storage.from(STORAGE_BUCKET).getPublicUrl(r.storage_path).data.publicUrl
    : null
  return {
    id: r.id,
    name: r.name,
    category: r.category || 'autre',
    src: publicUrl,
    storagePath: r.storage_path,
    builtin: false,
    createdAt: r.created_at ? new Date(r.created_at).getTime() : Date.now(),
  }
}

export async function listAssets() {
  const { data, error } = await supabase
    .from('assets')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) {
    console.error('listAssets', error)
    return [...BUILT_IN]
  }
  return [...BUILT_IN, ...data.map(mapAssetRow)]
}

export async function addUserAsset({ name, src, category = 'autre' }) {
  // src is a data URL from FileReader; upload the blob to Storage.
  let blob
  if (typeof src === 'string' && src.startsWith('data:')) {
    blob = await (await fetch(src)).blob()
  } else if (src instanceof Blob) {
    blob = src
  } else {
    blob = new Blob([src])
  }
  const id = `user-${Math.random().toString(36).slice(2, 10)}`
  const ext = (blob.type || '').split('/')[1] || 'bin'
  const path = `assets/${id}.${ext}`
  const { error: upErr } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(path, blob, { contentType: blob.type || 'image/png', upsert: false })
  if (upErr) {
    console.error('addUserAsset upload', upErr)
    return null
  }
  const row = { id, name, category, storage_path: path }
  const { data, error } = await supabase.from('assets').insert(row).select().single()
  if (error) {
    console.error('addUserAsset insert', error)
    await supabase.storage.from(STORAGE_BUCKET).remove([path])
    return null
  }
  return mapAssetRow(data)
}

export async function deleteUserAsset(id) {
  const { data: row } = await supabase
    .from('assets')
    .select('storage_path')
    .eq('id', id)
    .single()
  if (row?.storage_path) {
    await supabase.storage.from(STORAGE_BUCKET).remove([row.storage_path])
  }
  await supabase.from('assets').delete().eq('id', id)
}

export async function renameUserAsset(id, name) {
  const { error } = await supabase.from('assets').update({ name }).eq('id', id)
  if (error) console.error('renameUserAsset', error)
}
