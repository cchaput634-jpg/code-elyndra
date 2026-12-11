import { supabase } from '../../lib/supabase.js'

export function uid() {
  return Math.random().toString(36).slice(2, 10)
}

export function normalizePages(doc, defaultBg = '/bg-parchemin.jpg') {
  if (Array.isArray(doc?.pages) && doc.pages.length > 0) {
    return doc.pages.map((p, idx) => ({
      ...p,
      id: p.id || `p-${idx}`,
      background: p.background !== undefined ? p.background : (doc.background ?? defaultBg),
      elements: Array.isArray(p.elements) ? p.elements : [],
    }))
  }
  return [
    {
      id: 'p-0',
      background: doc?.background !== undefined ? doc.background : defaultBg,
      elements: Array.isArray(doc?.elements) ? doc.elements : [],
    },
  ]
}

// Clones a page with fresh element IDs so duplicating a page (in design or fill)
// creates independent editable/fillable zones.
export function clonePageWithFreshIds(page) {
  return {
    id: `p-${uid()}`,
    background: page.background,
    elements: (page.elements || []).map((el) => ({
      ...structuredClone(el),
      id: `${el.kind?.slice(0, 1) || 'e'}-${uid()}`,
    })),
  }
}

// Fill values can be either a plain string, an object { text, font }
// (used when the filler picks a different font than the designer set),
// or { kind: 'image', src, text?, font? } when a text zone is switched to image mode.
export function valueText(v) {
  if (v == null) return ''
  if (typeof v === 'string') return v
  return v.text || ''
}
export function valueFont(v) {
  if (v && typeof v === 'object') return v.font || null
  return null
}
export function isImageValue(v) {
  return Boolean(v && typeof v === 'object' && v.kind === 'image')
}
export function valueImage(v) {
  return isImageValue(v) ? v.src || '' : ''
}

// Handwritten fonts offered under every signature zone in fill mode.
// SIGNATURE_FONTS are the two used daily — always shown as quick chips.
// EXTRA_SIGNATURE_FONTS are the wider catalogue — hidden behind a
// "Autres polices" toggle for external signatures.
export const SIGNATURE_FONTS = ['belle-aurore', 'allura']
export const EXTRA_SIGNATURE_FONTS = [
  'great-vibes',
  'pinyon-script',
  'herr-muellerhoff',
  'mrs-delafield',
  'dr-sugiyama',
  'alex-brush',
  'sacramento',
  'dancing-script',
  'caveat',
  'homemade-apple',
]
export const ALL_SIGNATURE_FONTS = [...SIGNATURE_FONTS, ...EXTRA_SIGNATURE_FONTS]

function mapPresetRow(r) {
  const doc = r.doc || {}
  const pages = normalizePages(doc)
  return {
    ...doc,
    id: r.id,
    name: r.name,
    scope: doc.scope || 'general',
    pages,
    background: pages[0]?.background ?? doc.background ?? null,
    elements: pages[0]?.elements || [],
    createdAt: r.created_at ? new Date(r.created_at).getTime() : Date.now(),
    updatedAt: r.updated_at ? new Date(r.updated_at).getTime() : Date.now(),
  }
}

function mapInstanceRow(r) {
  return {
    id: r.id,
    presetId: r.preset_id,
    presetName: r.preset_name,
    name: r.name,
    values: r.values || {},
    updatedAt: r.updated_at ? new Date(r.updated_at).getTime() : Date.now(),
  }
}

export async function listPresets() {
  const { data, error } = await supabase.from('presets').select('*').order('updated_at', { ascending: false })
  if (error) {
    console.error('listPresets', error)
    return []
  }
  // Exclude internal rows (e.g. the notes board manifest).
  return data.filter((r) => !r.id.startsWith('__')).map(mapPresetRow)
}

export async function getPreset(id) {
  const { data, error } = await supabase.from('presets').select('*').eq('id', id).single()
  if (error) {
    console.error('getPreset', error)
    return null
  }
  return mapPresetRow(data)
}

export async function savePreset(preset) {
  const { id, name, createdAt: _c, updatedAt: _u, ...rest } = preset
  const pages = normalizePages(rest)
  // Keep top-level background/elements synced with page 0 for backward compat.
  const doc = {
    ...rest,
    scope: rest.scope || 'general',
    pages,
    background: pages[0]?.background ?? null,
    elements: pages[0]?.elements || [],
  }
  const row = {
    id,
    name,
    doc,
    updated_at: new Date().toISOString(),
  }
  const { error } = await supabase.from('presets').upsert(row, { onConflict: 'id' })
  if (error) console.error('savePreset', error)
  return { ...preset, ...doc }
}

export async function deletePreset(id) {
  const { error } = await supabase.from('presets').delete().eq('id', id)
  if (error) console.error('deletePreset', error)
}

export async function listInstances() {
  const { data, error } = await supabase
    .from('instances')
    .select('*')
    .order('updated_at', { ascending: false })
  if (error) {
    console.error('listInstances', error)
    return []
  }
  return data.map(mapInstanceRow)
}

export async function saveInstance(instance) {
  const row = {
    id: instance.id,
    preset_id: instance.presetId,
    preset_name: instance.presetName,
    name: instance.name,
    values: instance.values || {},
    updated_at: new Date().toISOString(),
  }
  const { error } = await supabase.from('instances').upsert(row, { onConflict: 'id' })
  if (error) console.error('saveInstance', error)
  return instance
}

export async function deleteInstance(id) {
  const { error } = await supabase.from('instances').delete().eq('id', id)
  if (error) console.error('deleteInstance', error)
}

export function exportJSON(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
