import { useEffect, useMemo, useRef, useState } from 'react'
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'
import Canvas from './components/Canvas.jsx'
import DesignSidebar from './components/DesignSidebar.jsx'
import FillSidebar from './components/FillSidebar.jsx'
import Library from './components/Library.jsx'
import { pageSize, DEFAULT_BG } from './lib/constants.js'
import { applyMultiPageImages, reflowOverflowIfNeeded } from './lib/overflowSplit.js'
import { canvasToExport, triggerBlobDownload } from '../utils/convert.js'
import './preset.css'
import {
  clonePageWithFreshIds,
  deleteInstance,
  deletePreset,
  exportJSON,
  getPreset,
  listInstances,
  listPresets,
  normalizePages,
  saveInstance,
  savePreset,
  uid,
  valueFont,
  valueText,
} from './lib/presets.js'
import { addDocument, listFolderStatuses, listFolders } from '../folders/lib/storage.js'
import { useUi } from '../components/ToastContext.jsx'

function emptyPage(background = DEFAULT_BG) {
  return {
    id: `p-${uid()}`,
    background,
    elements: [],
  }
}

function emptyDoc(scope = 'general') {
  const first = emptyPage(DEFAULT_BG)
  return {
    id: uid(),
    name: scope === 'procureur' ? 'Nouveau dossier procureur' : 'Nouveau preset',
    scope,
    background: first.background,
    elements: first.elements,
    pages: [first],
    createdAt: Date.now(),
  }
}

const DEFAULT_ZOOM = 0.65
const MIN_ZOOM = 0.4
const MAX_ZOOM = 2
const ZOOM_STEP = 0.15

function clampZoom(z) {
  return Math.round(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z)) * 100) / 100
}

export default function PresetView() {
  const { toast, confirm: askConfirm } = useUi()
  // 'library' | 'procureur' | 'design' | 'fill'
  const [view, setView] = useState('library')
  const [section, setSection] = useState('general') // 'general' | 'procureur'
  const [doc, setDoc] = useState(() => emptyDoc('general'))
  const [pageIndex, setPageIndex] = useState(0)
  const [selectedId, setSelectedId] = useState(null)
  const [values, setValues] = useState({})
  const [dirty, setDirty] = useState(false)
  const [presets, setPresets] = useState([])
  const [instances, setInstances] = useState([])
  const [instanceName, setInstanceName] = useState('')
  const [currentInstanceId, setCurrentInstanceId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [folders, setFolders] = useState([])
  const [folderStatuses, setFolderStatuses] = useState({})
  const [zoom, setZoom] = useState(DEFAULT_ZOOM)
  const [censorMode, setCensorMode] = useState(false)
  const canvasRefs = useRef([])
  const pageWrapRefs = useRef([])
  const stageRef = useRef(null)

  const refreshLists = async () => {
    const [p, i] = await Promise.all([listPresets(), listInstances()])
    setPresets(p)
    setInstances(i)
  }

  useEffect(() => {
    if (view === 'library' || view === 'procureur') refreshLists()
  }, [view])

  useEffect(() => {
    if (view === 'fill') {
      Promise.all([listFolders(), listFolderStatuses()]).then(([f, s]) => {
        setFolders(f)
        setFolderStatuses(s)
      })
    }
  }, [view])

  // Allow Ctrl/Cmd + mouse wheel to zoom the document in fill mode.
  useEffect(() => {
    if (view !== 'fill') return
    const stage = stageRef.current
    if (!stage) return
    const onWheel = (e) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      const delta = e.deltaY < 0 ? 0.1 : -0.1
      setZoom((z) => clampZoom(z + delta))
    }
    stage.addEventListener('wheel', onWheel, { passive: false })
    return () => stage.removeEventListener('wheel', onWheel)
  }, [view])

  const pages = useMemo(() => normalizePages(doc, DEFAULT_BG), [doc])
  const safePageIndex = Math.min(pageIndex, Math.max(0, pages.length - 1))
  const currentPage = pages[safePageIndex] || pages[0]

  // Single-page view object passed to Canvas / DesignSidebar / FillSidebar
  const currentPageDoc = useMemo(
    () => ({
      ...doc,
      background: currentPage.background,
      elements: currentPage.elements,
    }),
    [doc, currentPage],
  )

  // Updates doc from DesignSidebar (which edits background / elements / name / orientation)
  const setCurrentPageDoc = (nextPageDoc) => {
    const nextPages = pages.map((p, idx) =>
      idx === safePageIndex
        ? {
            ...p,
            background: nextPageDoc.background,
            elements: nextPageDoc.elements,
          }
        : p,
    )
    setDoc({
      ...nextPageDoc,
      pages: nextPages,
      background: nextPages[0]?.background ?? null,
      elements: nextPages[0]?.elements || [],
    })
    setDirty(true)
  }

  const patchElementOnPage = (targetPageIdx, id, patch) => {
    const nextPages = pages.map((p, idx) =>
      idx === targetPageIdx
        ? {
            ...p,
            elements: p.elements.map((e) => (e.id === id ? { ...e, ...patch } : e)),
          }
        : p,
    )
    setDoc({
      ...doc,
      pages: nextPages,
      background: nextPages[0]?.background ?? null,
      elements: nextPages[0]?.elements || [],
    })
    setDirty(true)
  }

  const addElementOnPage = (targetPageIdx, partial) => {
    const el = { id: uid(), ...partial }
    const nextPages = pages.map((p, idx) =>
      idx === targetPageIdx ? { ...p, elements: [...p.elements, el] } : p,
    )
    setDoc({
      ...doc,
      pages: nextPages,
      background: nextPages[0]?.background ?? null,
      elements: nextPages[0]?.elements || [],
    })
    setPageIndex(targetPageIdx)
    setSelectedId(el.id)
    setDirty(true)
  }

  const jumpToPage = (idx) => {
    setPageIndex(idx)
    setSelectedId(null)
    pageWrapRefs.current[idx]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const isPieceTemplatePage = (p) =>
    !p?.continuationOf &&
    (p?.elements || []).some((el) => /num[ée]ro\s+de\s+pi[èe]ce/i.test(el.label || ''))

  const isPieceTitleZone = (el) =>
    el?.kind === 'zone' && /titre\s*\/\s*sous-titre/i.test(el.label || '')

  const isChargesSourceZone = (el) =>
    el?.kind === 'zone' && /chefs?\s+d['’]accusation/i.test(el.label || '')

  const findJustificationZone = (targetPages) => {
    for (const p of targetPages) {
      const hit = (p?.elements || []).find(
        (el) => el.kind === 'zone' && /justification/i.test(el.label || ''),
      )
      if (hit) return hit
    }
    return null
  }

  const extractChargeCodes = (text) => {
    const seen = new Set()
    const codes = []
    for (const rawLine of String(text || '').split(/\r?\n/)) {
      const m = rawLine.match(/^\s*[-•*]?\s*([A-Z]{1,3}\d{2,3})\b/i)
      if (m) {
        const code = m[1].toUpperCase()
        if (!seen.has(code)) {
          seen.add(code)
          codes.push(code)
        }
      }
    }
    return codes
  }

  const syncChargeJustificationsValues = (targetPages, targetValues, chargesText) => {
    const justZone = findJustificationZone(targetPages)
    if (!justZone) return targetValues

    const existingText = valueText(targetValues[justZone.id])
    const existingByCode = new Map()
    const extraLines = []
    for (const rawLine of String(existingText || '').split(/\r?\n/)) {
      if (!rawLine.trim()) continue
      const m = rawLine.match(/^\s*[-•*]?\s*([A-Z]{1,3}\d{2,3})\s*[:\-–]?(.*)$/i)
      if (m) {
        const code = m[1].toUpperCase()
        if (!existingByCode.has(code)) existingByCode.set(code, rawLine)
      } else {
        extraLines.push(rawLine)
      }
    }

    const codes = extractChargeCodes(chargesText)
    const nextLines = codes.map((code) => existingByCode.get(code) ?? `- ${code} : `)
    const joined = [...nextLines, ...extraLines].join('\n')
    const existingFont = valueFont(targetValues[justZone.id])
    return {
      ...targetValues,
      [justZone.id]: existingFont ? { text: joined, font: existingFont } : joined,
    }
  }

  const findPiecesListZone = (targetPages) => {
    for (const p of targetPages) {
      const hit = (p?.elements || []).find(
        (el) =>
          el.kind === 'zone' &&
          /liste\s+r[ée]capitulative\s+des\s+pi[èe]ces/i.test(el.label || ''),
      )
      if (hit) return hit
    }
    return null
  }

  const syncPiecesListValues = (targetPages, targetValues) => {
    const listZone = findPiecesListZone(targetPages)
    if (!listZone) return targetValues
    const titles = []
    for (const p of targetPages) {
      if (!isPieceTemplatePage(p)) continue
      const tz = (p.elements || []).find(isPieceTitleZone)
      if (!tz) continue
      const t = valueText(targetValues[tz.id]).trim()
      if (t) titles.push(t.startsWith('-') ? t : `- ${t}`)
    }
    const joined = titles.join('\n')
    const existingFont = valueFont(targetValues[listZone.id])
    return {
      ...targetValues,
      [listZone.id]: existingFont ? { text: joined, font: existingFont } : joined,
    }
  }

  const handleFillValue = (elId, newVal) => {
    setDirty(true)
    const editedIsPieceTitle = pages.some(
      (p) =>
        isPieceTemplatePage(p) &&
        (p.elements || []).some((el) => el.id === elId && isPieceTitleZone(el)),
    )
    const editedIsCharges = pages.some((p) =>
      (p.elements || []).some((el) => el.id === elId && isChargesSourceZone(el)),
    )
    const applyAutoSync = (targetPages, targetVals) => {
      let nextVals = targetVals
      if (editedIsPieceTitle) nextVals = syncPiecesListValues(targetPages, nextVals)
      if (editedIsCharges) {
        nextVals = syncChargeJustificationsValues(targetPages, nextVals, valueText(newVal))
      }
      return nextVals
    }
    const reflow = reflowOverflowIfNeeded(pages, values, elId, newVal)
    if (reflow) {
      setDoc({
        ...doc,
        pages: reflow.pages,
        background: reflow.pages[0]?.background ?? null,
        elements: reflow.pages[0]?.elements || [],
      })
      setValues(applyAutoSync(reflow.pages, reflow.values))
      setPageIndex(reflow.lastPageIndex)
      return
    }
    const updated = { ...values, [elId]: newVal }
    setValues(applyAutoSync(pages, updated))
  }

  const handleFillImages = (elId, imageDataUrls) => {
    const res = applyMultiPageImages(pages, values, elId, imageDataUrls)
    if (!res) return
    setDoc({
      ...doc,
      pages: res.pages,
      background: res.pages[0]?.background ?? null,
      elements: res.pages[0]?.elements || [],
    })
    setValues(res.values)
    setDirty(true)
    if (imageDataUrls.length > 1) {
      toast.success(`PDF importé et divisé sur ${imageDataUrls.length} pages.`)
    }
  }

  const handleAddPage = () => {
    // In Fill mode on a Procureur multi-page preset, "+ Nouvelle pièce" clones
    // the Pièce template page with fresh IDs and auto-numbers it.
    if (view === 'fill' && doc.scope === 'procureur' && pages.length >= 2) {
      const pieceTemplate = pages.find(isPieceTemplatePage)
      const templatePage =
        pieceTemplate ||
        pages.find((p, i) => i >= 1 && !p.continuationOf) ||
        pages[pages.length - 1]
      const cloned = clonePageWithFreshIds(templatePage)
      delete cloned.continuationOf
      delete cloned.contZoneId
      cloned.elements = cloned.elements.map((el) => {
        const { _origH: _h, _movedFromPage: _m, ...clean } = el
        return clean
      })

      // Count existing piece pages to auto-number cleanly (even when cover spans 2 pages).
      const existingPieces = pieceTemplate
        ? pages.filter(isPieceTemplatePage).length
        : pages.filter((p, i) => i >= 1 && !p.continuationOf).length
      const nextNum = existingPieces + 1
      const numZone = cloned.elements.find(
        (el) =>
          el.kind === 'zone' &&
          /num[ée]ro\s+de\s+pi[èe]ce/i.test(el.label || ''),
      )

      const nextPages = [...pages, cloned]
      const nextIdx = nextPages.length - 1
      setDoc({ ...doc, pages: nextPages })
      if (numZone) {
        setValues((cur) => ({ ...cur, [numZone.id]: `Pièce n°${nextNum}` }))
      }
      setPageIndex(nextIdx)
      setSelectedId(null)
      setTimeout(() => {
        pageWrapRefs.current[nextIdx]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 50)
      return
    }

    const np = emptyPage(currentPage.background ?? DEFAULT_BG)
    const nextPages = [...pages, np]
    const nextIdx = nextPages.length - 1
    setDoc({ ...doc, pages: nextPages })
    setPageIndex(nextIdx)
    setSelectedId(null)
    setTimeout(() => {
      pageWrapRefs.current[nextIdx]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
  }

  const handleDuplicatePageAt = (targetIdx) => {
    const source = pages[targetIdx]
    if (!source) return
    const cloned = clonePageWithFreshIds(source)
    delete cloned.continuationOf
    delete cloned.contZoneId
    const nextIdx = targetIdx + 1
    const nextPages = [
      ...pages.slice(0, nextIdx),
      cloned,
      ...pages.slice(nextIdx),
    ]
    setDoc({ ...doc, pages: nextPages })
    setPageIndex(nextIdx)
    setSelectedId(null)
    setTimeout(() => {
      pageWrapRefs.current[nextIdx]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
  }

  const handleDeletePageAt = async (targetIdx) => {
    if (pages.length <= 1) return
    const ok = await askConfirm({
      title: 'Supprimer la page',
      message: `Supprimer la page ${targetIdx + 1} ?`,
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (!ok) return
    const removedWasPiece = isPieceTemplatePage(pages[targetIdx])
    const nextPages = pages.filter((_, idx) => idx !== targetIdx)
    setDoc({
      ...doc,
      pages: nextPages,
      background: nextPages[0]?.background ?? null,
      elements: nextPages[0]?.elements || [],
    })
    if (removedWasPiece) {
      setValues((cur) => syncPiecesListValues(nextPages, cur))
    }
    setPageIndex((cur) => {
      if (cur > targetIdx) return cur - 1
      return Math.min(cur, nextPages.length - 1)
    })
    setSelectedId(null)
    setDirty(true)
  }

  const leaveEditorTo = async (targetView, targetSection) => {
    if ((view === 'design' || view === 'fill') && dirty) {
      const ok = await askConfirm({
        title: 'Modifications non enregistrées',
        message: 'Vous avez des modifications non enregistrées. Quitter sans enregistrer ?',
        confirmLabel: 'Quitter',
        danger: true,
      })
      if (!ok) return
    }
    setDirty(false)
    setCensorMode(false)
    if (targetSection) setSection(targetSection)
    setView(targetView)
  }

  const openNewPreset = (scope) => {
    setSection(scope)
    setDoc(emptyDoc(scope))
    setPageIndex(0)
    setSelectedId(null)
    setDirty(false)
    setView('design')
  }

  const openPresetForEdit = async (id) => {
    setBusy(true)
    const p = await getPreset(id)
    setBusy(false)
    if (!p) return
    const cloned = structuredClone(p)
    cloned.pages = normalizePages(cloned, DEFAULT_BG)
    setSection(cloned.scope === 'procureur' ? 'procureur' : 'general')
    setDoc(cloned)
    setPageIndex(0)
    setSelectedId(null)
    setDirty(false)
    setView('design')
  }

  const openPresetForFill = async (id) => {
    setBusy(true)
    const p = await getPreset(id)
    setBusy(false)
    if (!p) return
    const cloned = structuredClone(p)
    cloned.pages = normalizePages(cloned, DEFAULT_BG)
    setSection(cloned.scope === 'procureur' ? 'procureur' : 'general')
    setDoc(cloned)
    setPageIndex(0)
    setValues({})
    setInstanceName('')
    setCurrentInstanceId(null)
    setZoom(DEFAULT_ZOOM)
    setCensorMode(false)
    setDirty(false)
    setView('fill')
  }

  const openInstance = async (id) => {
    const inst = instances.find((i) => i.id === id)
    if (!inst) return
    setBusy(true)
    const p = await getPreset(inst.presetId)
    setBusy(false)
    if (!p) {
      toast.error('Preset parent introuvable.')
      return
    }
    const rawValues = { ...(inst.values || {}) }
    const savedPages = Array.isArray(rawValues.__pages__) ? rawValues.__pages__ : null
    delete rawValues.__pages__

    const cloned = structuredClone(p)
    cloned.pages = savedPages && savedPages.length > 0
      ? normalizePages({ pages: savedPages, background: cloned.background }, DEFAULT_BG)
      : normalizePages(cloned, DEFAULT_BG)

    setSection(cloned.scope === 'procureur' ? 'procureur' : 'general')
    setDoc(cloned)
    setPageIndex(0)
    setValues(rawValues)
    setInstanceName(inst.name || '')
    setCurrentInstanceId(inst.id)
    setZoom(DEFAULT_ZOOM)
    setCensorMode(false)
    setDirty(false)
    setView('fill')
  }

  const handleSavePreset = async () => {
    setBusy(true)
    await savePreset({ ...doc, scope: doc.scope || section, updatedAt: Date.now() })
    await refreshLists()
    setBusy(false)
    setDirty(false)
    toast.success(`Preset « ${doc.name} » enregistré.`)
  }

  const handleExportPreset = () => {
    exportJSON(doc, `${(doc.name || 'preset').replace(/\s+/g, '-')}.json`)
    toast.info('Preset exporté en JSON.')
  }

  const handleSaveInstance = async () => {
    const name = instanceName.trim() || `${doc.name} — ${new Date().toLocaleString('fr-FR')}`
    setBusy(true)
    // Persist multi-page layout inside values.__pages__ when the document has >1 page
    // or customized pages, requiring no Supabase schema change.
    const payloadValues =
      pages.length > 1 ? { ...values, __pages__: pages } : { ...values }
    const inst = await saveInstance({
      id: currentInstanceId || uid(),
      presetId: doc.id,
      presetName: doc.name,
      name,
      values: payloadValues,
      updatedAt: Date.now(),
    })
    setCurrentInstanceId(inst.id)
    await refreshLists()
    setBusy(false)
    setDirty(false)
    toast.success(`Instance « ${name} » enregistrée.`)
  }

  // Ctrl+S / Cmd+S shortcut to save current preset or instance, Escape exits Censure mode.
  useEffect(() => {
    if (view !== 'design' && view !== 'fill') return
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        if (view === 'design') handleSavePreset()
        else handleSaveInstance()
      } else if (e.key === 'Escape' && view === 'fill' && censorMode) {
        setCensorMode(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const redactionsByPage = values?.__redactions__ || {}
  const totalRedactions = Object.values(redactionsByPage).reduce(
    (sum, list) => sum + (Array.isArray(list) ? list.length : 0),
    0,
  )

  const handleAddRedaction = (pageId, rect) => {
    if (!pageId) return
    setValues((prev) => {
      const prevMap = prev.__redactions__ || {}
      const list = Array.isArray(prevMap[pageId]) ? prevMap[pageId] : []
      return {
        ...prev,
        __redactions__: {
          ...prevMap,
          [pageId]: [...list, { id: `c-${uid()}`, ...rect, createdAt: Date.now() }],
        },
      }
    })
    setDirty(true)
  }

  const handleRemoveRedaction = (pageId, redId) => {
    if (!pageId) return
    setValues((prev) => {
      const prevMap = prev.__redactions__ || {}
      const list = Array.isArray(prevMap[pageId]) ? prevMap[pageId] : []
      const nextList = list.filter((r) => r.id !== redId)
      const nextMap = { ...prevMap }
      if (nextList.length > 0) nextMap[pageId] = nextList
      else delete nextMap[pageId]
      const next = { ...prev }
      if (Object.keys(nextMap).length > 0) next.__redactions__ = nextMap
      else delete next.__redactions__
      return next
    })
    setDirty(true)
  }

  const handleUndoRedaction = () => {
    let targetPage = null
    let targetId = null
    let latestTs = -1
    for (const [pid, list] of Object.entries(redactionsByPage)) {
      if (!Array.isArray(list) || list.length === 0) continue
      const last = list[list.length - 1]
      const ts = last.createdAt ?? 0
      if (ts >= latestTs) {
        latestTs = ts
        targetPage = pid
        targetId = last.id
      }
    }
    if (targetPage && targetId) handleRemoveRedaction(targetPage, targetId)
  }

  const handleClearRedactions = async () => {
    if (totalRedactions === 0) return
    if (totalRedactions > 1) {
      const ok = await askConfirm({
        title: 'Effacer les censures',
        message: `Retirer les ${totalRedactions} zones censurées de ce document ?`,
        confirmLabel: 'Effacer',
        danger: true,
      })
      if (!ok) return
    }
    setValues((prev) => {
      const next = { ...prev }
      delete next.__redactions__
      return next
    })
    setDirty(true)
  }

  const waitForPaint = () =>
    new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))

  // Renders EVERY page of the preset in export mode at scale(1) and builds
  // one complete multi-page PDF (or one JPEG/PNG file per page).
  const buildExportFiles = async (formatId = 'pdf') => {
    if (document.fonts?.ready) {
      await document.fonts.ready
    }
    setExporting(true)
    await waitForPaint()
    try {
      const [pageW, pageH] = pageSize(doc.orientation)
      const canvases = []

      for (let i = 0; i < pages.length; i++) {
        const node = canvasRefs.current[i]
        if (!node) continue
        const prevTransform = node.style.transform
        node.style.transform = 'scale(1)'
        try {
          const canvas = await html2canvas(node, {
            backgroundColor: null,
            scale: 2,
            useCORS: true,
            width: pageW,
            height: pageH,
            windowWidth: pageW,
            windowHeight: pageH,
          })
          canvases.push(canvas)
        } finally {
          node.style.transform = prevTransform
        }
      }

      const base = (instanceName || doc.name || 'document').replace(/\s+/g, '-')

      if (formatId === 'pdf') {
        const pdf = new jsPDF({
          orientation: doc.orientation === 'landscape' ? 'landscape' : 'portrait',
          unit: 'pt',
          format: 'a4',
        })
        const pageWpt = pdf.internal.pageSize.getWidth()
        const pageHpt = pdf.internal.pageSize.getHeight()
        canvases.forEach((canvas, idx) => {
          if (idx > 0) pdf.addPage()
          // Embed as high-quality JPEG (flattened on white) so multi-page
          // parchment PDFs stay light (~350 KB/page instead of ~7 MB/page).
          const flat = document.createElement('canvas')
          flat.width = canvas.width
          flat.height = canvas.height
          const ctx = flat.getContext('2d')
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(0, 0, flat.width, flat.height)
          ctx.drawImage(canvas, 0, 0)
          pdf.addImage(
            flat.toDataURL('image/jpeg', 0.92),
            'JPEG',
            0,
            0,
            pageWpt,
            pageHpt,
          )
        })
        const blob = pdf.output('blob')
        return [{ blob, name: `${base}.pdf`, mime: 'application/pdf', size: blob.size }]
      }

      const files = []
      for (let i = 0; i < canvases.length; i++) {
        const { blob, mime, ext } = await canvasToExport(
          canvases[i],
          formatId,
          doc.orientation,
        )
        const name =
          canvases.length > 1 ? `${base}-p${i + 1}.${ext}` : `${base}.${ext}`
        files.push({ blob, name, mime, size: blob.size })
      }
      return files
    } finally {
      setExporting(false)
    }
  }

  const handleDownload = async (formatId = 'pdf') => {
    if (!canvasRefs.current[0]) return
    setBusy(true)
    try {
      const files = await buildExportFiles(formatId)
      for (let i = 0; i < files.length; i++) {
        triggerBlobDownload(files[i].blob, files[i].name)
        if (i < files.length - 1) {
          await new Promise((r) => setTimeout(r, 250))
        }
      }
    } finally {
      setBusy(false)
    }
  }

  const handleSaveToFolder = async (folderId, formatId = 'pdf') => {
    if (!canvasRefs.current[0] || !folderId) return
    const targetFolderId = folderId === '__root__' ? null : folderId
    setBusy(true)
    try {
      const files = await buildExportFiles(formatId)
      if (!files.length) {
        toast.error('Aucune page à enregistrer.')
        return
      }
      for (const f of files) {
        const saved = await addDocument({
          folderId: targetFolderId,
          name: f.name,
          mime: f.mime,
          src: f.blob,
          size: f.size,
        })
        if (!saved) {
          throw new Error(
            "Échec de l'envoi du fichier vers le stockage (vérifie la taille ou la connexion).",
          )
        }
      }
      toast.success(
        files.length > 1
          ? `${files.length} pages enregistrées dans le dossier.`
          : 'Document enregistré dans le dossier.',
      )
    } catch (e) {
      console.error('handleSaveToFolder', e)
      toast.error(e?.message || "Échec de l'enregistrement dans le dossier.")
    } finally {
      setBusy(false)
    }
  }

  const handleDeletePreset = async (id) => {
    const ok = await askConfirm({
      title: 'Supprimer le preset',
      message: 'Supprimer définitivement ce preset ?',
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (!ok) return
    setBusy(true)
    await deletePreset(id)
    await refreshLists()
    setBusy(false)
    toast.info('Preset supprimé.')
  }

  const handleDeleteInstance = async (id) => {
    const ok = await askConfirm({
      title: "Supprimer l'instance",
      message: 'Supprimer cette instance enregistrée ?',
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (!ok) return
    setBusy(true)
    await deleteInstance(id)
    await refreshLists()
    setBusy(false)
    toast.info('Instance supprimée.')
  }

  const procureurPresetIds = useMemo(
    () => new Set(presets.filter((p) => p.scope === 'procureur').map((p) => p.id)),
    [presets],
  )

  const generalPresets = useMemo(
    () => presets.filter((p) => p.scope !== 'procureur'),
    [presets],
  )
  const procureurPresets = useMemo(
    () => presets.filter((p) => p.scope === 'procureur'),
    [presets],
  )
  const generalInstances = useMemo(
    () => instances.filter((i) => !procureurPresetIds.has(i.presetId)),
    [instances, procureurPresetIds],
  )
  const procureurInstances = useMemo(
    () => instances.filter((i) => procureurPresetIds.has(i.presetId)),
    [instances, procureurPresetIds],
  )

  const isEditingOrFilling = view === 'design' || view === 'fill'

  return (
    <div
      className="preset-root"
      style={{ '--p-page-h': `${pageSize(doc.orientation)[1]}px` }}
    >
      <div className="preset-subnav">
        {isEditingOrFilling ? (
          <button
            type="button"
            className="sub-tab"
            onClick={() =>
              leaveEditorTo(
                section === 'procureur' ? 'procureur' : 'library',
                section,
              )
            }
          >
            ← Retour
          </button>
        ) : null}
        <button
          className={`sub-tab ${view === 'library' ? 'active' : ''}`}
          onClick={() => leaveEditorTo('library', 'general')}
        >
          Bibliothèque
        </button>
        <button
          className={`sub-tab ${view === 'procureur' ? 'active' : ''}`}
          onClick={() => leaveEditorTo('procureur', 'procureur')}
        >
          Procureur
        </button>
        {isEditingOrFilling ? (
          <span className="sub-crumb">
            {view === 'design' ? 'Édition' : 'Remplissage'} · {doc.name}
          </span>
        ) : null}
        {isEditingOrFilling && dirty ? (
          <span className="dirty-badge" title="Appuyez sur Ctrl+S pour enregistrer">
            • Non enregistré
          </span>
        ) : null}
        {busy ? <span className="busy">Synchronisation…</span> : null}
        {view === 'fill' ? (
          <div className="zoom-controls" title="Zoom (Ctrl + molette sur le document)">
            <button
              type="button"
              className="zoom-btn"
              onClick={() => setZoom((z) => clampZoom(z - ZOOM_STEP))}
              disabled={zoom <= MIN_ZOOM}
              aria-label="Dézoomer"
            >
              −
            </button>
            <input
              type="range"
              className="zoom-slider"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(clampZoom(Number(e.target.value)))}
              aria-label="Niveau de zoom"
            />
            <button
              type="button"
              className="zoom-btn"
              onClick={() => setZoom((z) => clampZoom(z + ZOOM_STEP))}
              disabled={zoom >= MAX_ZOOM}
              aria-label="Zoomer"
            >
              +
            </button>
            <button
              type="button"
              className="zoom-reset"
              onClick={() => setZoom(DEFAULT_ZOOM)}
              title={`Réinitialiser le zoom (${Math.round(DEFAULT_ZOOM * 100)}%)`}
            >
              {Math.round(zoom * 100)}%
            </button>
          </div>
        ) : null}
      </div>

      {view === 'library' ? (
        <Library
          title="Vos presets"
          newLabel="+ Nouveau preset"
          presets={generalPresets}
          instances={generalInstances}
          onNew={() => openNewPreset('general')}
          onOpenPreset={openPresetForEdit}
          onFillPreset={openPresetForFill}
          onDeletePreset={handleDeletePreset}
          onOpenInstance={openInstance}
          onDeleteInstance={handleDeleteInstance}
        />
      ) : view === 'procureur' ? (
        <Library
          title="Presets Procureur"
          newLabel="+ Nouveau preset Procureur"
          presets={procureurPresets}
          instances={procureurInstances}
          onNew={() => openNewPreset('procureur')}
          onOpenPreset={openPresetForEdit}
          onFillPreset={openPresetForFill}
          onDeletePreset={handleDeletePreset}
          onOpenInstance={openInstance}
          onDeleteInstance={handleDeleteInstance}
        />
      ) : (
        <>
          <div className="page-bar">
            <div className="page-tabs">
              {pages.map((p, idx) => (
                <div
                  key={p.id || idx}
                  className={`page-tab-group ${idx === safePageIndex ? 'active' : ''}`}
                >
                  <button
                    type="button"
                    className={`page-tab ${idx === safePageIndex ? 'active' : ''}`}
                    onClick={() => jumpToPage(idx)}
                  >
                    Page {idx + 1}
                  </button>
                  {pages.length > 1 ? (
                    <button
                      type="button"
                      className="page-tab-del"
                      title={`Supprimer la page ${idx + 1}`}
                      aria-label={`Supprimer la page ${idx + 1}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDeletePageAt(idx)
                      }}
                    >
                      ×
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
            <div className="page-actions">
              <button type="button" className="page-btn primary" onClick={handleAddPage}>
                {view === 'fill' && doc.scope === 'procureur' && pages.length >= 2
                  ? pages.some(isPieceTemplatePage)
                    ? '+ Nouvelle pièce'
                    : '+ Nouvelle page (modèle)'
                  : '+ Page vierge'}
              </button>
            </div>
          </div>

          <div className="editor">
            <div className="stage-shell">
              {view === 'fill' && !exporting ? (
                <div className="censor-toolbar">
                  <button
                    type="button"
                    className={`censor-btn ${censorMode ? 'is-on' : ''}`}
                    onClick={() => setCensorMode((v) => !v)}
                    title={
                      censorMode
                        ? 'Désactiver le mode censure (Échap)'
                        : 'Activer le feutre noir pour censurer une zone'
                    }
                  >
                    <svg
                      className="censor-icon"
                      viewBox="0 0 24 24"
                      width="15"
                      height="15"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                    <span>Censure</span>
                  </button>
                  {totalRedactions > 0 ? (
                    <div className="censor-sub-actions">
                      <button
                        type="button"
                        className="censor-mini-btn"
                        onClick={handleUndoRedaction}
                        title="Annuler la dernière censure"
                      >
                        ↩
                      </button>
                      <button
                        type="button"
                        className="censor-mini-btn danger"
                        onClick={handleClearRedactions}
                        title="Effacer toutes les censures"
                      >
                        Effacer ({totalRedactions})
                      </button>
                    </div>
                  ) : null}
                  {censorMode ? (
                    <div className="censor-hint">
                      Glissez sur une zone · Clic droit ou × pour retirer
                    </div>
                  ) : null}
                </div>
              ) : null}
              <div className="stage-area" ref={stageRef}>
              <div className="pages-stack">
                {pages.map((p, idx) => {
                  const pageDoc = {
                    ...doc,
                    background: p.background,
                    elements: p.elements,
                  }
                  const isActive = idx === safePageIndex
                  return (
                    <div
                      key={p.id || idx}
                      ref={(el) => {
                        pageWrapRefs.current[idx] = el
                      }}
                      className={`page-slot ${isActive ? 'is-active' : ''}`}
                      onMouseDown={() => {
                        if (pageIndex !== idx) {
                          setPageIndex(idx)
                          setSelectedId(null)
                        }
                      }}
                    >
                      <div className="page-slot-head">
                        <span className="page-slot-label">
                          Page {idx + 1} / {pages.length}
                          {p.continuationOf ? ' (suite)' : ''}
                        </span>
                        <div className="page-slot-actions">
                          <button
                            type="button"
                            className="page-mini-btn"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDuplicatePageAt(idx)
                            }}
                            title="Dupliquer cette page"
                          >
                            Dupliquer
                          </button>
                          {pages.length > 1 ? (
                            <button
                              type="button"
                              className="page-mini-btn danger"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleDeletePageAt(idx)
                              }}
                              title="Supprimer cette page"
                            >
                              Supprimer
                            </button>
                          ) : null}
                        </div>
                      </div>
                      <Canvas
                        doc={pageDoc}
                        mode={exporting ? 'export' : view === 'design' ? 'design' : 'fill'}
                        values={values}
                        selectedId={isActive ? selectedId : null}
                        onSelect={(elId) => {
                          setPageIndex(idx)
                          setSelectedId(elId)
                        }}
                        onChange={(elId, patch) => patchElementOnPage(idx, elId, patch)}
                        onFillChange={handleFillValue}
                        onFillImages={handleFillImages}
                        onAddElement={(partial) => addElementOnPage(idx, partial)}
                        canvasRef={(el) => {
                          canvasRefs.current[idx] = el
                        }}
                        scale={exporting ? 1 : view === 'fill' ? zoom : DEFAULT_ZOOM}
                        redactions={redactionsByPage[p.id] || []}
                        censorMode={view === 'fill' && censorMode}
                        onAddRedaction={(rect) => handleAddRedaction(p.id, rect)}
                        onRemoveRedaction={(redId) => handleRemoveRedaction(p.id, redId)}
                      />
                    </div>
                  )
                })}
              </div>
              </div>
            </div>
            {view === 'design' ? (
              <DesignSidebar
                doc={currentPageDoc}
                setDoc={setCurrentPageDoc}
                selectedId={selectedId}
                setSelectedId={setSelectedId}
                onSavePreset={handleSavePreset}
                onExportPreset={handleExportPreset}
              />
            ) : (
              <FillSidebar
                doc={currentPageDoc}
                pageIndex={safePageIndex}
                pageCount={pages.length}
                values={values}
                onFill={handleFillValue}
                onFillImages={handleFillImages}
                onSaveInstance={handleSaveInstance}
                onDownload={handleDownload}
                onSaveToFolder={handleSaveToFolder}
                folders={folders}
                folderStatuses={folderStatuses}
                instanceName={instanceName}
                setInstanceName={setInstanceName}
              />
            )}
          </div>
        </>
      )}
    </div>
  )
}
