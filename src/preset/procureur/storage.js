// Persistence for Procureur multi-page dossiers.
// Stored as individual rows in the existing `presets` table with IDs prefixed
// by '__procureur__' so they stay hidden from the regular preset library and
// require no Supabase schema change.

import { supabase } from '../../lib/supabase.js'

const PREFIX = '__procureur__'

export function uid() {
  return Math.random().toString(36).slice(2, 10)
}

export function emptyPiece() {
  return {
    id: uid(),
    mode: 'text',
    title: '',
    text: '',
    image: '',
    imageCaption: '',
  }
}

export function emptyDossier() {
  return {
    id: `${PREFIX}${uid()}`,
    name: 'Nouveau dossier de jugement',
    title: 'DOSSIER DE JUGEMENT',
    suspectName: '',
    placeAndDate: '',
    victims: '',
    witnesses: '',
    suspectInfo: '',
    factsDate: '',
    openingText:
      "Nous, [Nom], Émissaire de la Justice et représentant(e) du bureau du Procureur, après recueil des premiers éléments ci-dessous, décidons d'ouvrir une procédure pour les chefs d'accusation suivants :",
    charges: [],
    pieces: [emptyPiece()],
    prosecutorTitle: '',
    signatureText: '',
    signatureFont: 'allura',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  }
}

function mapRow(r) {
  const doc = r.doc || {}
  return {
    ...emptyDossier(),
    ...doc,
    id: r.id,
    name: r.name || doc.name || 'Dossier sans nom',
    charges: Array.isArray(doc.charges) ? doc.charges : [],
    pieces: Array.isArray(doc.pieces)
      ? doc.pieces.map((p) => ({
          ...emptyPiece(),
          ...p,
          mode: p.mode || (p.image && !p.text ? 'image' : 'text'),
        }))
      : [],
    createdAt: r.created_at ? new Date(r.created_at).getTime() : Date.now(),
    updatedAt: r.updated_at ? new Date(r.updated_at).getTime() : Date.now(),
  }
}

export async function listProcureurDossiers() {
  const { data, error } = await supabase
    .from('presets')
    .select('*')
    .like('id', `${PREFIX}%`)
    .order('updated_at', { ascending: false })
  if (error) {
    console.error('listProcureurDossiers', error)
    return []
  }
  return (data || []).map(mapRow)
}

export async function saveProcureurDossier(dossier) {
  const id = dossier.id?.startsWith(PREFIX) ? dossier.id : `${PREFIX}${uid()}`
  const name =
    (dossier.name || '').trim() ||
    (dossier.suspectName
      ? `Dossier — ${dossier.suspectName.trim()}`
      : `Dossier — ${new Date().toLocaleDateString('fr-FR')}`)
  const { id: _id, name: _name, createdAt: _c, updatedAt: _u, ...rest } = dossier
  const row = {
    id,
    name,
    doc: rest,
    updated_at: new Date().toISOString(),
  }
  const { error } = await supabase.from('presets').upsert(row, { onConflict: 'id' })
  if (error) {
    console.error('saveProcureurDossier', error)
    return null
  }
  return { ...dossier, id, name, updatedAt: Date.now() }
}

export async function deleteProcureurDossier(id) {
  const { error } = await supabase.from('presets').delete().eq('id', id)
  if (error) console.error('deleteProcureurDossier', error)
}
