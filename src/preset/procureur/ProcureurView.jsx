import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'
import { SECTIONS } from '../../data/articles.js'
import { normalize } from '../../utils/normalize.js'
import {
  EXPORT_FORMATS,
  canvasToExport,
  formatMeta,
  triggerBlobDownload,
} from '../../utils/convert.js'
import { addDocument, listFolders, pathTo } from '../../folders/lib/storage.js'
import { DEFAULT_BG, FONTS, fontStackOf } from '../lib/constants.js'
import { EXTRA_SIGNATURE_FONTS, SIGNATURE_FONTS } from '../lib/presets.js'
import {
  deleteProcureurDossier,
  emptyDossier,
  emptyPiece,
  listProcureurDossiers,
  saveProcureurDossier,
} from './storage.js'
import {
  PROC_CONTENT_H,
  PROC_CONTENT_W,
  PROC_PAD_BOTTOM,
  PROC_PAD_TOP,
  PROC_PAD_X,
  PROC_PAGE_H,
  PROC_PAGE_W,
  paginateDossier,
} from './paginate.js'

const PROCUREUR_LOGO = '/asset-bureau-procureur.png'

const ALL_ARTICLES = SECTIONS.flatMap((sec) =>
  sec.articles.map((a) => ({
    ...a,
    sectionTitle: sec.title,
    searchKey: normalize(`${a.code} ${a.titre} ${a.description || ''}`),
  })),
)

function SignatureFontPicker({ currentFont, onPick }) {
  const [expanded, setExpanded] = useState(false)
  return (
    <>
      <div className="font-switch">
        {SIGNATURE_FONTS.map((f) => {
          const entry = FONTS.find((x) => x.id === f)
          if (!entry) return null
          return (
            <button
              key={f}
              type="button"
              className={`font-chip ${currentFont === f ? 'on' : ''}`}
              onClick={() => onPick(f)}
              style={{ fontFamily: entry.stack }}
            >
              {entry.label}
            </button>
          )
        })}
        <button
          type="button"
          className={`font-chip font-more ${expanded ? 'on' : ''}`}
          onClick={() => setExpanded((v) => !v)}
          title="Autres polices manuscrites"
        >
          {expanded ? '×' : '+'}
        </button>
      </div>
      {expanded ? (
        <div className="font-switch font-extras">
          {EXTRA_SIGNATURE_FONTS.map((f) => {
            const entry = FONTS.find((x) => x.id === f)
            if (!entry) return null
            return (
              <button
                key={f}
                type="button"
                className={`font-chip ${currentFont === f ? 'on' : ''}`}
                onClick={() => onPick(f)}
                style={{ fontFamily: entry.stack }}
              >
                {entry.label}
              </button>
            )
          })}
        </div>
      ) : null}
    </>
  )
}

function CoverContent({ dossier, hasSignature }) {
  const bodyRef = useRef(null)

  // Shrink cover font slightly if a dossier has many witnesses / charges
  // so page 1 never overflows its parchment frame.
  useLayoutEffect(() => {
    const node = bodyRef.current
    if (!node) return
    let size = 16.5
    node.style.fontSize = `${size}px`
    while (node.scrollHeight > node.clientHeight && size > 10.5) {
      size -= 0.5
      node.style.fontSize = `${size}px`
    }
  }, [dossier, hasSignature])

  const signatureStack = fontStackOf(dossier.signatureFont || 'allura')

  return (
    <div ref={bodyRef} className="proc-cover">
      {dossier.placeAndDate ? (
        <div className="proc-cover-date">{dossier.placeAndDate}</div>
      ) : null}
      <div className="proc-cover-head">
        <div className="proc-cover-title">
          {dossier.title || 'DOSSIER DE JUGEMENT'}
        </div>
        {dossier.suspectName ? (
          <div className="proc-cover-suspect">{dossier.suspectName}</div>
        ) : null}
      </div>

      <hr className="proc-rule" />

      <div className="proc-block">
        <div className="proc-label">Nom et prénom des victime(s) présumée(s) :</div>
        <div className="proc-value">{dossier.victims || '—'}</div>
      </div>

      <hr className="proc-rule" />

      <div className="proc-block">
        <div className="proc-label">Témoin(s) des faits reprochés :</div>
        <div className="proc-value">{dossier.witnesses || '—'}</div>
      </div>

      <hr className="proc-rule" />

      <div className="proc-block">
        <div className="proc-label">Informations du/des suspect(s) présumé(s) :</div>
        <div className="proc-value">{dossier.suspectInfo || '—'}</div>
      </div>

      <hr className="proc-rule" />

      <div className="proc-block proc-inline-row">
        <span className="proc-label">Date des fait(s) :</span>{' '}
        <span className="proc-value-inline">{dossier.factsDate || '—'}</span>
      </div>

      <div className="proc-opening">
        {dossier.openingText ? (
          <div className="proc-opening-text">{dossier.openingText}</div>
        ) : null}
        {dossier.charges.length > 0 ? (
          <ul className="proc-charges-list">
            {dossier.charges.map((c, idx) => (
              <li key={idx}>– {c}</li>
            ))}
          </ul>
        ) : null}
      </div>

      {hasSignature ? (
        <div className="proc-signature">
          {dossier.prosecutorTitle ? (
            <div className="proc-sig-title">{dossier.prosecutorTitle}</div>
          ) : null}
          {dossier.signatureText ? (
            <div className="proc-sig-hand" style={{ fontFamily: signatureStack }}>
              {dossier.signatureText}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

function PiecePageContent({ page, dossier }) {
  const signatureStack = fontStackOf(dossier.signatureFont || 'allura')

  return (
    <div className="proc-piece">
      {page.kind === 'piece' && !page.isContinuation ? (
        <div className="proc-piece-head">
          <div className="proc-piece-num">Pièce n°{page.pieceNumber}</div>
          {page.title ? <div className="proc-piece-sub">{page.title}</div> : null}
        </div>
      ) : null}

      {page.text ? <div className="proc-piece-body">{page.text}</div> : null}

      {page.image ? (
        <figure className="proc-piece-figure">
          <img
            src={page.image}
            alt={page.imageCaption || `Pièce n°${page.pieceNumber}`}
            style={{ maxHeight: page.imageMaxH || 520 }}
          />
          {page.imageCaption ? (
            <figcaption>{page.imageCaption}</figcaption>
          ) : null}
        </figure>
      ) : null}

      {page.hasSignature ? (
        <div className="proc-signature">
          {dossier.prosecutorTitle ? (
            <div className="proc-sig-title">{dossier.prosecutorTitle}</div>
          ) : null}
          {dossier.signatureText ? (
            <div className="proc-sig-hand" style={{ fontFamily: signatureStack }}>
              {dossier.signatureText}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

export default function ProcureurView({
  zoom,
  setZoom,
  clampZoom,
  onBusyChange,
  onEditingChange,
}) {
  const [subView, setSubView] = useState('list')
  const [dossiers, setDossiers] = useState([])
  const [dossier, setDossier] = useState(emptyDossier())
  const [folders, setFolders] = useState([])
  const [folderId, setFolderId] = useState('')
  const [exportFormat, setExportFormat] = useState('pdf')
  const [exporting, setExporting] = useState(false)
  const [chargeQuery, setChargeQuery] = useState('')
  const [customCharge, setCustomCharge] = useState('')
  const [fontsVersion, setFontsVersion] = useState(0)
  const pageRefs = useRef([])
  const stageRef = useRef(null)

  const refreshDossiers = async () => {
    onBusyChange?.(true)
    const list = await listProcureurDossiers()
    setDossiers(list)
    onBusyChange?.(false)
  }

  useEffect(() => {
    refreshDossiers()
  }, [])

  useEffect(() => {
    onEditingChange?.(subView === 'edit')
    return () => onEditingChange?.(false)
  }, [subView, onEditingChange])

  useEffect(() => {
    if (subView === 'edit') {
      listFolders().then(setFolders)
    }
  }, [subView])

  useEffect(() => {
    if (!document.fonts?.ready) return
    let cancelled = false
    document.fonts.ready.then(() => {
      if (!cancelled) setFontsVersion((v) => v + 1)
    })
    return () => {
      cancelled = true
    }
  }, [])

  // Ctrl/Cmd + mouse wheel zoom on the preview stage.
  useEffect(() => {
    if (subView !== 'edit') return
    const stage = stageRef.current
    if (!stage) return
    const onWheel = (e) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      const delta = e.deltaY < 0 ? 0.1 : -0.1
      setZoom?.((z) => clampZoom(z + delta))
    }
    stage.addEventListener('wheel', onWheel, { passive: false })
    return () => stage.removeEventListener('wheel', onWheel)
  }, [subView, setZoom, clampZoom])

  const pages = useMemo(
    () => paginateDossier(dossier),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dossier, fontsVersion],
  )

  const matchingArticles = useMemo(() => {
    const q = normalize(chargeQuery.trim())
    if (!q) return ALL_ARTICLES.slice(0, 8)
    return ALL_ARTICLES.filter((a) => a.searchKey.includes(q)).slice(0, 12)
  }, [chargeQuery])

  const patchDossier = (patch) => setDossier((cur) => ({ ...cur, ...patch }))

  const addCharge = (label) => {
    const text = label.trim()
    if (!text) return
    setDossier((cur) =>
      cur.charges.includes(text) ? cur : { ...cur, charges: [...cur.charges, text] },
    )
  }

  const removeCharge = (idx) => {
    setDossier((cur) => ({
      ...cur,
      charges: cur.charges.filter((_, i) => i !== idx),
    }))
  }

  const addPiece = () => {
    setDossier((cur) => ({ ...cur, pieces: [...cur.pieces, emptyPiece()] }))
  }

  const patchPiece = (id, patch) => {
    setDossier((cur) => ({
      ...cur,
      pieces: cur.pieces.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }))
  }

  const movePiece = (idx, dir) => {
    setDossier((cur) => {
      const next = [...cur.pieces]
      const target = idx + dir
      if (target < 0 || target >= next.length) return cur
      ;[next[idx], next[target]] = [next[target], next[idx]]
      return { ...cur, pieces: next }
    })
  }

  const removePiece = (id) => {
    setDossier((cur) => ({
      ...cur,
      pieces: cur.pieces.filter((p) => p.id !== id),
    }))
  }

  const onPieceImageFile = (pieceId, e) => {
    const f = e.target.files?.[0]
    if (!f) return
    const reader = new FileReader()
    reader.onload = () => patchPiece(pieceId, { image: String(reader.result) })
    reader.readAsDataURL(f)
    e.target.value = ''
  }

  const handleNew = () => {
    setDossier(emptyDossier())
    setSubView('edit')
  }

  const handleOpen = (d) => {
    setDossier(structuredClone(d))
    setSubView('edit')
  }

  const handleDelete = async (id) => {
    if (!confirm('Supprimer ce dossier Procureur ?')) return
    onBusyChange?.(true)
    await deleteProcureurDossier(id)
    await refreshDossiers()
    onBusyChange?.(false)
  }

  const handleSaveDraft = async () => {
    onBusyChange?.(true)
    const saved = await saveProcureurDossier(dossier)
    if (saved) setDossier(saved)
    await refreshDossiers()
    onBusyChange?.(false)
    if (saved) alert(`Dossier « ${saved.name} » enregistré.`)
    else alert("Échec de l'enregistrement du dossier.")
  }

  // Captures all parchment pages at scale(1) and builds either a single
  // multi-page PDF or one JPEG/PNG file per page.
  const buildExportFiles = async (formatId = 'pdf') => {
    if (document.fonts?.ready) {
      await document.fonts.ready
    }
    setExporting(true)
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    try {
      const nodes = pageRefs.current.slice(0, pages.length).filter(Boolean)
      const canvases = []
      for (const node of nodes) {
        const canvas = await html2canvas(node, {
          backgroundColor: null,
          scale: 2,
          useCORS: true,
          width: PROC_PAGE_W,
          height: PROC_PAGE_H,
          windowWidth: PROC_PAGE_W,
          windowHeight: PROC_PAGE_H,
        })
        canvases.push(canvas)
      }

      const base = (
        dossier.name ||
        (dossier.suspectName ? `Dossier-${dossier.suspectName}` : 'dossier-jugement')
      ).replace(/\s+/g, '-')

      if (formatId === 'pdf') {
        const pdf = new jsPDF({
          orientation: 'portrait',
          unit: 'pt',
          format: 'a4',
        })
        const pageWpt = pdf.internal.pageSize.getWidth()
        const pageHpt = pdf.internal.pageSize.getHeight()
        canvases.forEach((canvas, idx) => {
          if (idx > 0) pdf.addPage()
          pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, pageWpt, pageHpt)
        })
        const blob = pdf.output('blob')
        return [{ blob, name: `${base}.pdf`, mime: 'application/pdf', size: blob.size }]
      }

      const files = []
      for (let i = 0; i < canvases.length; i++) {
        const { blob, mime, ext } = await canvasToExport(canvases[i], formatId, 'portrait')
        const name =
          canvases.length > 1 ? `${base}-p${i + 1}.${ext}` : `${base}.${ext}`
        files.push({ blob, name, mime, size: blob.size })
      }
      return files
    } finally {
      setExporting(false)
    }
  }

  const handleDownload = async () => {
    onBusyChange?.(true)
    try {
      const files = await buildExportFiles(exportFormat)
      for (const f of files) {
        triggerBlobDownload(f.blob, f.name)
      }
    } catch (e) {
      console.error('procureur download', e)
      alert("Échec de l'export.")
    } finally {
      onBusyChange?.(false)
    }
  }

  const handleSaveToFolder = async () => {
    if (!folderId) return
    onBusyChange?.(true)
    try {
      const files = await buildExportFiles(exportFormat)
      for (const f of files) {
        await addDocument({
          folderId,
          name: f.name,
          mime: f.mime,
          src: f.blob,
          size: f.size,
        })
      }
      alert(
        files.length > 1
          ? `${files.length} pages enregistrées dans le dossier.`
          : 'Document enregistré dans le dossier.',
      )
    } catch (e) {
      console.error('procureur saveToFolder', e)
      alert("Échec de l'enregistrement dans le dossier.")
    } finally {
      onBusyChange?.(false)
    }
  }

  const currentFormat = formatMeta(exportFormat)
  const effectiveScale = exporting ? 1 : zoom

  if (subView === 'list') {
    return (
      <div className="library">
        <div className="lib-head">
          <h2>Preset Procureur</h2>
        </div>
        <ul className="lib-grid">
          <li className="lib-card proc-template-card">
            <div className="proc-template-head">
              <img
                src={PROCUREUR_LOGO}
                alt="Bureau du Procureur"
                className="proc-template-logo"
              />
              <div>
                <h3>Dossier de Jugement (vierge)</h3>
                <p className="subtle">
                  Modèle multi-pages A4 · Bureau du Procureur · Page de garde +
                  Pièces (texte ou image) + Signature
                </p>
              </div>
            </div>
            <div className="row" style={{ marginTop: 10 }}>
              <button type="button" className="btn primary" onClick={handleNew}>
                Remplir un nouveau dossier
              </button>
            </div>
          </li>
        </ul>

        <div className="lib-head">
          <h2>Dossiers enregistrés</h2>
          <button type="button" className="btn" onClick={handleNew}>
            + Nouveau dossier
          </button>
        </div>
        {dossiers.length === 0 ? (
          <p className="subtle">
            Aucun dossier Procureur enregistré pour le moment. Utilisez le
            modèle vierge ci-dessus pour démarrer.
          </p>
        ) : (
          <ul className="lib-grid">
            {dossiers.map((d) => (
              <li key={d.id} className="lib-card">
                <h3>{d.name || '(sans nom)'}</h3>
                <p className="subtle">
                  {d.suspectName ? `Prévenu : ${d.suspectName} · ` : ''}
                  {d.pieces.length} pièce{d.pieces.length > 1 ? 's' : ''} ·{' '}
                  {d.charges.length} chef{d.charges.length > 1 ? 's' : ''}
                </p>
                <div className="row">
                  <button type="button" className="btn" onClick={() => handleOpen(d)}>
                    Rouvrir
                  </button>
                  <button
                    type="button"
                    className="link danger"
                    onClick={() => handleDelete(d.id)}
                  >
                    Supprimer
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    )
  }

  return (
    <div className="editor">
      <div className="stage-area proc-stage" ref={stageRef}>
        <div className="proc-pages-stack">
          {pages.map((page, idx) => (
            <div key={idx} className="proc-page-wrap">
              <div className="proc-page-badge">
                Page {idx + 1} / {pages.length}
                {page.kind === 'cover'
                  ? ' — Page de garde'
                  : page.kind === 'piece'
                    ? ` — Pièce n°${page.pieceNumber}${page.isContinuation ? ' (suite)' : ''}`
                    : ' — Signature'}
              </div>
              <div
                className="canvas-shell"
                style={{
                  width: PROC_PAGE_W * effectiveScale,
                  height: PROC_PAGE_H * effectiveScale,
                }}
              >
                <div
                  ref={(el) => {
                    pageRefs.current[idx] = el
                  }}
                  className="canvas-page proc-page"
                  style={{
                    width: PROC_PAGE_W,
                    height: PROC_PAGE_H,
                    transform: `scale(${effectiveScale})`,
                    padding: `${PROC_PAD_TOP}px ${PROC_PAD_X}px ${PROC_PAD_BOTTOM}px`,
                  }}
                >
                  <img
                    className="canvas-bg"
                    src={DEFAULT_BG}
                    alt=""
                    draggable={false}
                  />
                  <img
                    className="proc-page-logo"
                    src={PROCUREUR_LOGO}
                    alt="Bureau du Procureur"
                    draggable={false}
                  />
                  <div
                    className="proc-page-inner"
                    style={{ width: PROC_CONTENT_W, height: PROC_CONTENT_H }}
                  >
                    {page.kind === 'cover' ? (
                      <CoverContent
                        dossier={dossier}
                        hasSignature={page.hasSignature}
                      />
                    ) : (
                      <PiecePageContent page={page} dossier={dossier} />
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <aside className="sidebar proc-sidebar">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            type="button"
            className="link"
            onClick={() => setSubView('list')}
          >
            ← Liste des dossiers
          </button>
          <span className="subtle">
            {pages.length} page{pages.length > 1 ? 's' : ''}
          </span>
        </div>

        <section className="side-block">
          <h3>Dossier</h3>
          <label className="field">
            <span>Nom du dossier (fichier)</span>
            <input
              type="text"
              value={dossier.name}
              onChange={(e) => patchDossier({ name: e.target.value })}
              placeholder="Ex. Dossier Jugement Ludeus Kan"
            />
          </label>
          <label className="field">
            <span>Titre (Page de garde)</span>
            <input
              type="text"
              value={dossier.title}
              onChange={(e) => patchDossier({ title: e.target.value })}
              placeholder="DOSSIER DE JUGEMENT"
            />
          </label>
          <label className="field">
            <span>Nom du prévenu / Affaire (sous-titre)</span>
            <input
              type="text"
              value={dossier.suspectName}
              onChange={(e) => patchDossier({ suspectName: e.target.value })}
              placeholder="Ex. Ludeus Kan"
            />
          </label>
          <label className="field">
            <span>Lieu et date (en-tête)</span>
            <input
              type="text"
              value={dossier.placeAndDate || ''}
              onChange={(e) => patchDossier({ placeAndDate: e.target.value })}
              placeholder="Ex. Elyndra, le 12 novembre 1986"
            />
          </label>
        </section>

        <section className="side-block">
          <h3>Page de garde</h3>
          <label className="field">
            <span>Victime(s) présumée(s)</span>
            <textarea
              rows={2}
              value={dossier.victims}
              onChange={(e) => patchDossier({ victims: e.target.value })}
              placeholder="Ex. Territoire d'Aetherion et d'Elyndra"
            />
          </label>
          <label className="field">
            <span>Témoin(s) des faits reprochés</span>
            <textarea
              rows={3}
              value={dossier.witnesses}
              onChange={(e) => patchDossier({ witnesses: e.target.value })}
              placeholder="- Nora Varnel&#10;- Aelwyn Avalon"
            />
          </label>
          <label className="field">
            <span>Informations du/des suspect(s)</span>
            <textarea
              rows={2}
              value={dossier.suspectInfo}
              onChange={(e) => patchDossier({ suspectInfo: e.target.value })}
              placeholder="Identité du prévenu : Ludeus KAN"
            />
          </label>
          <label className="field">
            <span>Date des fait(s)</span>
            <input
              type="text"
              value={dossier.factsDate}
              onChange={(e) => patchDossier({ factsDate: e.target.value })}
              placeholder="Ex. 11/11/1986"
            />
          </label>
          <label className="field">
            <span>Texte d'ouverture</span>
            <textarea
              rows={3}
              value={dossier.openingText}
              onChange={(e) => patchDossier({ openingText: e.target.value })}
            />
          </label>
        </section>

        <section className="side-block">
          <h3>Chefs d'accusation</h3>
          <label className="field">
            <span>Rechercher dans le Code pénal</span>
            <input
              type="text"
              value={chargeQuery}
              onChange={(e) => setChargeQuery(e.target.value)}
              placeholder="Code (ex. D01, P03) ou mot-clé…"
            />
          </label>
          <div className="proc-article-picker">
            {matchingArticles.map((a) => {
              const label = `${a.code} : ${a.titre}`
              const added = dossier.charges.includes(label)
              return (
                <button
                  key={a.code}
                  type="button"
                  className={`proc-article-item ${added ? 'on' : ''}`}
                  onClick={() => addCharge(label)}
                  disabled={added}
                  title={a.description}
                >
                  <strong>{a.code}</strong> — {a.titre}
                </button>
              )
            })}
          </div>
          <div className="row">
            <input
              type="text"
              className="proc-custom-input"
              value={customCharge}
              onChange={(e) => setCustomCharge(e.target.value)}
              placeholder="Ou ajouter un chef libre…"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && customCharge.trim()) {
                  e.preventDefault()
                  addCharge(customCharge)
                  setCustomCharge('')
                }
              }}
            />
            <button
              type="button"
              className="btn"
              onClick={() => {
                if (!customCharge.trim()) return
                addCharge(customCharge)
                setCustomCharge('')
              }}
            >
              +
            </button>
          </div>
          {dossier.charges.length > 0 ? (
            <ul className="proc-selected-charges">
              {dossier.charges.map((c, idx) => (
                <li key={idx}>
                  <span>{c}</span>
                  <button
                    type="button"
                    className="proc-remove-x"
                    onClick={() => removeCharge(idx)}
                    aria-label="Retirer"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <section className="side-block">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <h3>Pièces ({dossier.pieces.length})</h3>
            <button type="button" className="btn" onClick={addPiece}>
              + Ajouter une pièce
            </button>
          </div>
          <p className="subtle">
            Chaque pièce commence sur une nouvelle page et coule automatiquement
            sur plusieurs pages si nécessaire.
          </p>
          {dossier.pieces.map((p, idx) => (
            <div key={p.id} className="proc-piece-card">
              <div className="proc-piece-card-head">
                <strong>Pièce n°{idx + 1}</strong>
                <div className="row">
                  <button
                    type="button"
                    className="proc-mini-btn"
                    disabled={idx === 0}
                    onClick={() => movePiece(idx, -1)}
                    title="Monter"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="proc-mini-btn"
                    disabled={idx === dossier.pieces.length - 1}
                    onClick={() => movePiece(idx, 1)}
                    title="Descendre"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="proc-mini-btn danger"
                    onClick={() => removePiece(p.id)}
                    title="Supprimer cette pièce"
                  >
                    ×
                  </button>
                </div>
              </div>
              <label className="field">
                <span>Sous-titre (optionnel)</span>
                <input
                  type="text"
                  value={p.title}
                  onChange={(e) => patchPiece(p.id, { title: e.target.value })}
                  placeholder="Ex. RAPPORT D'ARRESTATION"
                />
              </label>
              <div className="field">
                <div className="field-head">
                  <span>{p.mode === 'image' ? 'Image importée' : 'Contenu texte'}</span>
                  <button
                    type="button"
                    className={`mode-switch-btn ${p.mode === 'image' ? 'on' : ''}`}
                    onClick={() =>
                      patchPiece(p.id, {
                        mode: p.mode === 'image' ? 'text' : 'image',
                      })
                    }
                    title={
                      p.mode === 'image'
                        ? 'Basculer cette pièce en texte'
                        : 'Basculer cette pièce en image importée'
                    }
                  >
                    {p.mode === 'image' ? 'Aa' : '🖼'}
                  </button>
                </div>
                {p.mode === 'image' ? (
                  <>
                    <label className="file-btn">
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(e) => onPieceImageFile(p.id, e)}
                      />
                      <span>{p.image ? "Changer l'image" : '+ Importer une image'}</span>
                    </label>
                    {p.image ? (
                      <>
                        <input
                          type="text"
                          value={p.imageCaption || ''}
                          onChange={(e) =>
                            patchPiece(p.id, { imageCaption: e.target.value })
                          }
                          placeholder="Légende de l'image (optionnel)"
                        />
                        <button
                          type="button"
                          className="link danger"
                          onClick={() =>
                            patchPiece(p.id, { image: '', imageCaption: '' })
                          }
                        >
                          Retirer l'image
                        </button>
                      </>
                    ) : null}
                  </>
                ) : (
                  <textarea
                    rows={5}
                    value={p.text}
                    onChange={(e) => patchPiece(p.id, { text: e.target.value })}
                    placeholder="Témoignage, rapport d'arrestation, procès-verbal…"
                  />
                )}
              </div>
            </div>
          ))}
        </section>

        <section className="side-block">
          <h3>Signature finale</h3>
          <label className="field">
            <span>Qualité / Nom</span>
            <input
              type="text"
              value={dossier.prosecutorTitle}
              onChange={(e) => patchDossier({ prosecutorTitle: e.target.value })}
              placeholder="Ex. Émissaire de la Justice Lenara Val'Ryn"
            />
          </label>
          <label className="field">
            <span>Signature manuscrite</span>
            <input
              type="text"
              value={dossier.signatureText}
              onChange={(e) => patchDossier({ signatureText: e.target.value })}
              placeholder="Ex. Lenara Val'Ryn"
            />
          </label>
          <SignatureFontPicker
            currentFont={dossier.signatureFont || 'allura'}
            onPick={(f) => patchDossier({ signatureFont: f })}
          />
        </section>

        <section className="side-block">
          <h3>Enregistrer / Exporter</h3>
          <div className="field">
            <span>Format d'export</span>
            <div className="toggles">
              {EXPORT_FORMATS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`chip ${exportFormat === f.id ? 'on' : ''}`}
                  style={{ flex: 1, width: 'auto', fontSize: 12 }}
                  onClick={() => setExportFormat(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
          <div className="col">
            <button type="button" className="btn primary" onClick={handleSaveDraft}>
              Enregistrer le brouillon
            </button>
            <button type="button" className="btn" onClick={handleDownload}>
              Télécharger en {currentFormat.label} ({pages.length} p.)
            </button>
          </div>
        </section>

        <section className="side-block">
          <h3>Envoyer dans un dossier</h3>
          <label className="field">
            <span>Dossier de destination</span>
            <select
              value={folderId}
              onChange={(e) => setFolderId(e.target.value)}
            >
              <option value="">— Choisir un dossier —</option>
              {folders.map((f) => {
                const path = pathTo(f.id, folders)
                  .map((p) => p.name)
                  .join(' › ')
                return (
                  <option key={f.id} value={f.id}>
                    {path}
                  </option>
                )
              })}
            </select>
          </label>
          <button
            type="button"
            className="btn"
            disabled={!folderId}
            onClick={handleSaveToFolder}
          >
            Enregistrer en {currentFormat.label} dans le dossier
          </button>
        </section>
      </aside>
    </div>
  )
}
