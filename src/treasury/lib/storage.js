// Treasury persistence stored as a single JSON row ('__treasury__') in the
// existing `presets` table so no Supabase schema migration is needed.

import { supabase } from '../../lib/supabase.js'

const ROW_ID = '__treasury__'

export function uid() {
  return Math.random().toString(36).slice(2, 10)
}

export const DEFAULT_PRESETS = [
  { id: 'tp-affiches', name: 'Affiches', unitPrice: 25, kind: 'expense' },
  { id: 'tp-avocat', name: "Frais d'avocat", unitPrice: 150, kind: 'expense' },
  { id: 'tp-greffe', name: 'Frais de greffe', unitPrice: 50, kind: 'expense' },
  { id: 'tp-courrier', name: 'Courrier / Convocation', unitPrice: 15, kind: 'expense' },
]

// Returns the ISO Monday date string ('YYYY-MM-DD') for a given date/timestamp.
export function weekStartOf(dateInput) {
  const d =
    typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)
      ? new Date(`${dateInput}T12:00:00`)
      : new Date(dateInput || Date.now())
  if (Number.isNaN(d.getTime())) return weekStartOf(Date.now())
  const day = d.getDay() // 0 = Sun, 1 = Mon, ...
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${dd}`
}

export function todayIso() {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${dd}`
}

export function shiftWeek(weekStartIso, deltaWeeks) {
  const d = new Date(`${weekStartIso}T12:00:00`)
  d.setDate(d.getDate() + deltaWeeks * 7)
  return weekStartOf(d)
}

export function formatWeekRange(weekStartIso) {
  const start = new Date(`${weekStartIso}T12:00:00`)
  const end = new Date(start)
  end.setDate(end.getDate() + 6)
  const fmt = (d) =>
    d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })
  return `${fmt(start)} – ${fmt(end)} ${end.getFullYear()}`
}

export function formatMoney(amount) {
  return `${Number(amount || 0).toLocaleString('fr-FR')} £`
}

function normalizeState(raw) {
  const presets = Array.isArray(raw?.presets)
    ? raw.presets.map((p) => ({
        id: p.id || uid(),
        name: String(p.name || 'Sans nom'),
        unitPrice: Number(p.unitPrice ?? 0),
        kind: p.kind === 'income' ? 'income' : 'expense',
      }))
    : DEFAULT_PRESETS

  const entries = Array.isArray(raw?.entries)
    ? raw.entries.map((e) => {
        const qty = Number(e.qty ?? 1)
        const unitPrice = Number(e.unitPrice ?? 0)
        return {
          id: e.id || uid(),
          date: e.date || todayIso(),
          name: String(e.name || 'Opération'),
          presetId: e.presetId || null,
          kind: e.kind === 'income' ? 'income' : 'expense',
          qty,
          unitPrice,
          total: Number(e.total ?? qty * unitPrice),
          note: String(e.note || ''),
          createdAt: Number(e.createdAt ?? Date.now()),
        }
      })
    : []

  return { presets, entries }
}

export async function loadTreasury() {
  const { data, error } = await supabase
    .from('presets')
    .select('doc')
    .eq('id', ROW_ID)
    .maybeSingle()
  if (error) {
    console.error('loadTreasury', error)
    return normalizeState(null)
  }
  return normalizeState(data?.doc || null)
}

export async function saveTreasury(state) {
  const normalized = normalizeState(state)
  const row = {
    id: ROW_ID,
    name: 'Treasury ledger',
    doc: normalized,
    updated_at: new Date().toISOString(),
  }
  const { error } = await supabase.from('presets').upsert(row, { onConflict: 'id' })
  if (error) {
    console.error('saveTreasury', error)
    return false
  }
  return true
}
