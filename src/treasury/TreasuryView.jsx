import { useEffect, useMemo, useRef, useState } from 'react'
import {
  formatMoney,
  formatWeekRange,
  loadTreasury,
  saveTreasury,
  shiftWeek,
  todayIso,
  uid,
  weekStartOf,
} from './lib/storage.js'
import { useUi } from '../components/ToastContext.jsx'
import './treasury.css'

export default function TreasuryView() {
  const { toast, confirm: askConfirm } = useUi()
  const [presets, setPresets] = useState([])
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Week filter: ISO Monday string or 'all'
  const currentWeek = useMemo(() => weekStartOf(todayIso()), [])
  const [selectedWeek, setSelectedWeek] = useState(currentWeek)

  // Quick-entry form state
  const [activePresetId, setActivePresetId] = useState(null)
  const [kind, setKind] = useState('expense')
  const [name, setName] = useState('')
  const [qty, setQty] = useState(1)
  const [unitPrice, setUnitPrice] = useState('')
  const [date, setDate] = useState(todayIso())
  const [note, setNote] = useState('')
  const qtyInputRef = useRef(null)

  // New preset form state
  const [managePresets, setManagePresets] = useState(false)
  const [newPresetName, setNewPresetName] = useState('')
  const [newPresetPrice, setNewPresetPrice] = useState('')
  const [newPresetKind, setNewPresetKind] = useState('expense')

  useEffect(() => {
    let cancelled = false
    loadTreasury().then((state) => {
      if (!cancelled) {
        setPresets(state.presets)
        setEntries(state.entries)
        setLoading(false)
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  const persist = async (nextPresets, nextEntries) => {
    setPresets(nextPresets)
    setEntries(nextEntries)
    setSaving(true)
    const ok = await saveTreasury({ presets: nextPresets, entries: nextEntries })
    setSaving(false)
    if (!ok) toast.error('Erreur lors de la sauvegarde en base.')
    return ok
  }

  const pickPreset = (p) => {
    setActivePresetId(p.id)
    setKind(p.kind || 'expense')
    setName(p.name)
    setUnitPrice(String(p.unitPrice))
    setQty(1)
    setTimeout(() => {
      qtyInputRef.current?.focus()
      qtyInputRef.current?.select()
    }, 0)
  }

  const clearEntryForm = () => {
    setActivePresetId(null)
    setName('')
    setQty(1)
    setUnitPrice('')
    setNote('')
  }

  const computedTotal = Math.round((Number(qty) || 0) * (Number(unitPrice) || 0) * 100) / 100

  const handleAddEntry = async (e) => {
    e.preventDefault()
    const trimmed = name.trim()
    const q = Number(qty)
    const up = Number(unitPrice)
    if (!trimmed) {
      toast.error('Indiquez un libellé ou choisissez un preset.')
      return
    }
    if (!(q > 0) || !(up >= 0)) {
      toast.error('Quantité ou prix invalide.')
      return
    }
    const entry = {
      id: uid(),
      date: date || todayIso(),
      name: trimmed,
      presetId: activePresetId,
      kind,
      qty: q,
      unitPrice: up,
      total: Math.round(q * up * 100) / 100,
      note: note.trim(),
      createdAt: Date.now(),
    }
    const nextEntries = [entry, ...entries]
    const ok = await persist(presets, nextEntries)
    if (ok) {
      toast.success(
        `${kind === 'income' ? '+' : '−'}${formatMoney(entry.total)} (${entry.name}) enregistré.`,
      )
      // Switch view to that entry's week if not viewing all
      if (selectedWeek !== 'all') {
        setSelectedWeek(weekStartOf(entry.date))
      }
      setQty(1)
      setNote('')
    }
  }

  const handleDeleteEntry = async (entry) => {
    const ok = await askConfirm({
      title: "Supprimer l'opération",
      message: `Supprimer « ${entry.name} » (${formatMoney(entry.total)}) ?`,
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (!ok) return
    const nextEntries = entries.filter((x) => x.id !== entry.id)
    if (await persist(presets, nextEntries)) {
      toast.info('Opération supprimée.')
    }
  }

  const handleCreatePreset = async (e) => {
    e.preventDefault()
    const trimmed = newPresetName.trim()
    const up = Number(newPresetPrice)
    if (!trimmed) {
      toast.error('Donnez un nom au preset.')
      return
    }
    if (Number.isNaN(up) || up < 0) {
      toast.error('Prix unitaire invalide.')
      return
    }
    const np = {
      id: `tp-${uid()}`,
      name: trimmed,
      unitPrice: up,
      kind: newPresetKind,
    }
    const nextPresets = [...presets, np]
    if (await persist(nextPresets, entries)) {
      setNewPresetName('')
      setNewPresetPrice('')
      toast.success(`Preset « ${trimmed} » (${formatMoney(up)}) ajouté.`)
    }
  }

  const handleDeletePreset = async (p) => {
    const ok = await askConfirm({
      title: 'Supprimer le preset',
      message: `Supprimer le preset de dépense « ${p.name} » ?`,
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (!ok) return
    const nextPresets = presets.filter((x) => x.id !== p.id)
    if (activePresetId === p.id) setActivePresetId(null)
    if (await persist(nextPresets, entries)) {
      toast.info(`Preset « ${p.name} » supprimé.`)
    }
  }

  // Entries filtered by selected week (or all)
  const visibleEntries = useMemo(() => {
    const list =
      selectedWeek === 'all'
        ? entries
        : entries.filter((e) => weekStartOf(e.date) === selectedWeek)
    return [...list].sort(
      (a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt - a.createdAt,
    )
  }, [entries, selectedWeek])

  // Summary for visible selection
  const visibleStats = useMemo(() => {
    let expenses = 0
    let income = 0
    for (const e of visibleEntries) {
      if (e.kind === 'income') income += e.total
      else expenses += e.total
    }
    return { expenses, income, net: income - expenses, count: visibleEntries.length }
  }, [visibleEntries])

  // Global totals across all time
  const globalStats = useMemo(() => {
    let expenses = 0
    let income = 0
    for (const e of entries) {
      if (e.kind === 'income') income += e.total
      else expenses += e.total
    }
    return { expenses, income, net: income - expenses }
  }, [entries])

  // Weekly breakdown (grouped by Monday ISO string, descending)
  const weeklySummaries = useMemo(() => {
    const map = new Map()
    for (const e of entries) {
      const ws = weekStartOf(e.date)
      const cur = map.get(ws) || { weekStart: ws, expenses: 0, income: 0, count: 0 }
      if (e.kind === 'income') cur.income += e.total
      else cur.expenses += e.total
      cur.count += 1
      map.set(ws, cur)
    }
    return Array.from(map.values()).sort((a, b) => b.weekStart.localeCompare(a.weekStart))
  }, [entries])

  const handleCopyReport = async () => {
    const header =
      selectedWeek === 'all'
        ? '**Bilan Trésorerie — Toutes les semaines**'
        : `**Bilan Trésorerie — Semaine du ${formatWeekRange(selectedWeek)}**`
    const lines = [header]
    if (visibleEntries.length === 0) {
      lines.push('_Aucune opération enregistrée._')
    } else {
      for (const e of visibleEntries) {
        const sign = e.kind === 'income' ? '+' : '-'
        const detail = e.qty > 1 ? ` (${e.qty} × ${formatMoney(e.unitPrice)})` : ''
        const extra = e.note ? ` — ${e.note}` : ''
        lines.push(`- ${e.date} | ${e.name}${detail}${extra} : **${sign}${formatMoney(e.total)}**`)
      }
      lines.push('')
      lines.push(`Total dépenses : **${formatMoney(visibleStats.expenses)}**`)
      if (visibleStats.income > 0) {
        lines.push(`Total recettes : **${formatMoney(visibleStats.income)}**`)
        lines.push(`Solde net : **${formatMoney(visibleStats.net)}**`)
      }
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      toast.success('Bilan copié dans le presse-papiers.')
    } catch {
      toast.error('Impossible de copier le bilan.')
    }
  }

  return (
    <div className="treasury-root">
      {/* Top week navigation bar */}
      <div className="treasury-bar">
        <div className="week-nav">
          <button
            type="button"
            className="t-btn"
            onClick={() =>
              setSelectedWeek((w) => shiftWeek(w === 'all' ? currentWeek : w, -1))
            }
            title="Semaine précédente"
          >
            ←
          </button>
          <span className="week-label">
            {selectedWeek === 'all'
              ? 'Toutes les semaines'
              : `Semaine du ${formatWeekRange(selectedWeek)}`}
          </span>
          <button
            type="button"
            className="t-btn"
            onClick={() =>
              setSelectedWeek((w) => shiftWeek(w === 'all' ? currentWeek : w, 1))
            }
            title="Semaine suivante"
          >
            →
          </button>
          <button
            type="button"
            className={`t-btn ${selectedWeek === currentWeek ? 'on' : ''}`}
            onClick={() => setSelectedWeek(currentWeek)}
          >
            Cette semaine
          </button>
          <button
            type="button"
            className={`t-btn ${selectedWeek === 'all' ? 'on' : ''}`}
            onClick={() => setSelectedWeek('all')}
          >
            Tout voir
          </button>
        </div>

        <div className="treasury-bar-right">
          {saving ? <span className="t-subtle">Enregistrement…</span> : null}
          <button type="button" className="t-btn" onClick={handleCopyReport}>
            Copier le bilan
          </button>
        </div>
      </div>

      {/* Summary KPI cards */}
      <div className="treasury-kpis">
        <div className="kpi-card kpi-expense">
          <span className="kpi-label">
            Dépenses ({selectedWeek === 'all' ? 'total' : 'semaine'})
          </span>
          <strong className="kpi-val">{formatMoney(visibleStats.expenses)}</strong>
        </div>
        <div className="kpi-card kpi-income">
          <span className="kpi-label">
            Recettes ({selectedWeek === 'all' ? 'total' : 'semaine'})
          </span>
          <strong className="kpi-val">{formatMoney(visibleStats.income)}</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Opérations affichées</span>
          <strong className="kpi-val">{visibleStats.count}</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Total dépenses cumulées</span>
          <strong className="kpi-val">{formatMoney(globalStats.expenses)}</strong>
        </div>
      </div>

      {/* Main 2-column layout */}
      <div className="treasury-grid">
        {/* Left: Presets + Quick Entry */}
        <div className="treasury-col">
          <section className="t-panel">
            <div className="t-panel-head">
              <h3>Presets de dépenses</h3>
              <button
                type="button"
                className="t-link"
                onClick={() => setManagePresets((v) => !v)}
              >
                {managePresets ? 'Fermer la gestion' : '+ Gérer les presets'}
              </button>
            </div>
            <p className="t-subtle">
              Cliquez sur un preset puis saisissez simplement le nombre.
            </p>
            <div className="preset-chips">
              {presets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`preset-chip ${activePresetId === p.id ? 'on' : ''} ${
                    p.kind === 'income' ? 'is-income' : ''
                  }`}
                  onClick={() => pickPreset(p)}
                >
                  <span className="preset-chip-name">{p.name}</span>
                  <span className="preset-chip-price">{formatMoney(p.unitPrice)}</span>
                </button>
              ))}
            </div>

            {managePresets ? (
              <div className="preset-manager">
                <form className="preset-form" onSubmit={handleCreatePreset}>
                  <input
                    type="text"
                    placeholder="Nom (ex. Affiches, Frais avocat…)"
                    value={newPresetName}
                    onChange={(e) => setNewPresetName(e.target.value)}
                  />
                  <div className="t-row">
                    <input
                      type="number"
                      min={0}
                      step="any"
                      placeholder="Prix unitaire (£)"
                      value={newPresetPrice}
                      onChange={(e) => setNewPresetPrice(e.target.value)}
                    />
                    <select
                      value={newPresetKind}
                      onChange={(e) => setNewPresetKind(e.target.value)}
                    >
                      <option value="expense">Dépense</option>
                      <option value="income">Recette</option>
                    </select>
                    <button type="submit" className="t-btn primary">
                      + Ajouter
                    </button>
                  </div>
                </form>

                <ul className="preset-manage-list">
                  {presets.map((p) => (
                    <li key={p.id}>
                      <span>
                        <strong>{p.name}</strong> · {formatMoney(p.unitPrice)}{' '}
                        <em>({p.kind === 'income' ? 'Recette' : 'Dépense'})</em>
                      </span>
                      <button
                        type="button"
                        className="t-del-x"
                        onClick={() => handleDeletePreset(p)}
                        title="Supprimer ce preset"
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>

          <section className="t-panel">
            <div className="t-panel-head">
              <h3>Nouvelle opération</h3>
              {activePresetId ? (
                <button type="button" className="t-link" onClick={clearEntryForm}>
                  Saisie libre
                </button>
              ) : null}
            </div>
            <form className="entry-form" onSubmit={handleAddEntry}>
              <div className="t-type-toggle">
                <button
                  type="button"
                  className={`t-type-btn ${kind === 'expense' ? 'on expense' : ''}`}
                  onClick={() => setKind('expense')}
                >
                  Dépense
                </button>
                <button
                  type="button"
                  className={`t-type-btn ${kind === 'income' ? 'on income' : ''}`}
                  onClick={() => setKind('income')}
                >
                  Recette
                </button>
              </div>

              <label className="t-field">
                <span>Libellé</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value)
                    setActivePresetId(null)
                  }}
                  placeholder="Ex. Affiches, Frais d'avocat…"
                />
              </label>

              <div className="t-row">
                <label className="t-field grow">
                  <span>Nombre / Quantité</span>
                  <input
                    ref={qtyInputRef}
                    type="number"
                    min={1}
                    step="any"
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                  />
                </label>
                <label className="t-field grow">
                  <span>Prix unitaire (£)</span>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    placeholder="0"
                  />
                </label>
              </div>

              <div className="t-row">
                <label className="t-field grow">
                  <span>Date</span>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </label>
                <label className="t-field grow">
                  <span>Note / Affaire (optionnel)</span>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Ex. Procès Kan"
                  />
                </label>
              </div>

              <div className="entry-submit-row">
                <div className="entry-total-preview">
                  Total :{' '}
                  <strong>
                    {kind === 'income' ? '+' : '−'}
                    {formatMoney(computedTotal)}
                  </strong>
                </div>
                <button type="submit" className="t-btn primary" disabled={saving}>
                  + Enregistrer
                </button>
              </div>
            </form>
          </section>
        </div>

        {/* Right: Entries table + Weekly recap */}
        <div className="treasury-col">
          <section className="t-panel">
            <div className="t-panel-head">
              <h3>
                {selectedWeek === 'all'
                  ? 'Toutes les opérations'
                  : `Opérations — Semaine du ${formatWeekRange(selectedWeek)}`}
              </h3>
              <span className="t-subtle">
                {visibleEntries.length} ligne{visibleEntries.length > 1 ? 's' : ''}
              </span>
            </div>

            {loading ? (
              <p className="t-subtle">Chargement…</p>
            ) : visibleEntries.length === 0 ? (
              <p className="t-empty">
                Aucune opération sur cette période. Sélectionnez un preset à gauche
                pour en ajouter une.
              </p>
            ) : (
              <div className="t-table-wrap">
                <table className="t-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Libellé</th>
                      <th>Détail</th>
                      <th className="num">Montant</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {visibleEntries.map((e) => (
                      <tr key={e.id}>
                        <td className="t-date">{e.date}</td>
                        <td>
                          <div className="t-name">{e.name}</div>
                          {e.note ? <div className="t-note">{e.note}</div> : null}
                        </td>
                        <td className="t-detail">
                          {e.qty} × {formatMoney(e.unitPrice)}
                        </td>
                        <td
                          className={`num t-amount ${
                            e.kind === 'income' ? 'income' : 'expense'
                          }`}
                        >
                          {e.kind === 'income' ? '+' : '−'}
                          {formatMoney(e.total)}
                        </td>
                        <td className="t-act">
                          <button
                            type="button"
                            className="t-del-x"
                            onClick={() => handleDeleteEntry(e)}
                            title="Supprimer"
                          >
                            ×
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="t-panel">
            <div className="t-panel-head">
              <h3>Récapitulatif par semaine</h3>
            </div>
            {weeklySummaries.length === 0 ? (
              <p className="t-subtle">Aucune semaine enregistrée pour le moment.</p>
            ) : (
              <ul className="week-summary-list">
                {weeklySummaries.map((w) => (
                  <li key={w.weekStart}>
                    <button
                      type="button"
                      className={`week-summary-item ${
                        selectedWeek === w.weekStart ? 'on' : ''
                      }`}
                      onClick={() => setSelectedWeek(w.weekStart)}
                    >
                      <span className="ws-range">
                        Semaine du {formatWeekRange(w.weekStart)}
                        <em>
                          {' '}
                          ({w.count} op.)
                        </em>
                      </span>
                      <span className="ws-totals">
                        <span className="expense">−{formatMoney(w.expenses)}</span>
                        {w.income > 0 ? (
                          <span className="income">+{formatMoney(w.income)}</span>
                        ) : null}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
