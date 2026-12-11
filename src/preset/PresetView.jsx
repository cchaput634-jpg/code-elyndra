import { useEffect, useMemo, useRef, useState } from 'react'
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'
import Canvas from './components/Canvas.jsx'
import DesignSidebar from './components/DesignSidebar.jsx'
import FillSidebar from './components/FillSidebar.jsx'
import Library from './components/Library.jsx'
import { pageSize, DEFAULT_BG } from './lib/constants.js'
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
} from './lib/presets.js'
import { addDocument, listFolders } from '../folders/lib/storage.js'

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
  // 'library' | 'procureur' | 'design' | 'fill'
  const [view, setView] = useState('library')
  const [section, setSection] = useState('general') // 'general' | 'procureur'
  const [doc, setDoc] = useState(() => emptyDoc('general'))
  const [pageIndex, setPageIndex] = useState(0)
  const [selectedId, setSelectedId] = useState(null)
  const [values, setValues] = useState({})
  const [presets, setPresets] = useState([])
  const [instances, setInstances] = useState([])
  const [instanceName, setInstanceName] = useState('')
  const [currentInstanceId, setCurrentInstanceId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [folders, setFolders] = useState([])
  const [zoom, setZoom] = useState(DEFAULT_ZOOM)
  const canvasRef = useRef(null)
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
      listFolders().then(setFolders)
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
  }

  const patchElement = (id, patch) => {
    const nextElements = currentPage.elements.map((e) =>
      e.id === id ? { ...e, ...patch } : e,
    )
    setCurrentPageDoc({ ...currentPageDoc, elements: nextElements })
  }

  const addElement = (partial) => {
    const el = { id: uid(), ...partial }
    setCurrentPageDoc({
      ...currentPageDoc,
      elements: [...currentPage.elements, el],
    })
    setSelectedId(el.id)
  }

  const handleAddPage = () => {
    const np = emptyPage(currentPage.background ?? DEFAULT_BG)
    const nextPages = [...pages, np]
    setDoc({ ...doc, pages: nextPages })
    setPageIndex(nextPages.length - 1)
    setSelectedId(null)
  }

  const handleDuplicatePage = () => {
    const cloned = clonePageWithFreshIds(currentPage)
    const nextPages = [
      ...pages.slice(0, safePageIndex + 1),
      cloned,
      ...pages.slice(safePageIndex + 1),
    ]
    setDoc({ ...doc, pages: nextPages })
    setPageIndex(safePageIndex + 1)
    setSelectedId(null)
  }

  const handleDeletePage = () => {
    if (pages.length <= 1) return
    if (!confirm(`Supprimer la page ${safePageIndex + 1} ?`)) return
    const nextPages = pages.filter((_, idx) => idx !== safePageIndex)
    setDoc({
      ...doc,
      pages: nextPages,
      background: nextPages[0]?.background ?? null,
      elements: nextPages[0]?.elements || [],
    })
    setPageIndex(Math.max(0, safePageIndex - 1))
    setSelectedId(null)
  }

  const openNewPreset = (scope) => {
    setSection(scope)
    setDoc(emptyDoc(scope))
    setPageIndex(0)
    setSelectedId(null)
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
    setView('fill')
  }

  const openInstance = async (id) => {
    const inst = instances.find((i) => i.id === id)
    if (!inst) return
    setBusy(true)
    const p = await getPreset(inst.presetId)
    setBusy(false)
    if (!p) {
      alert('Preset parent introuvable.')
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
    setView('fill')
  }

  const handleSavePreset = async () => {
    setBusy(true)
    await savePreset({ ...doc, scope: doc.scope || section, updatedAt: Date.now() })
    await refreshLists()
    setBusy(false)
    alert(`Preset "${doc.name}" enregistré.`)
  }

  const handleExportPreset = () => {
    exportJSON(doc, `${(doc.name || 'preset').replace(/\s+/g, '-')}.json`)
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
    alert(`Instance "${name}" enregistrée.`)
  }

  const waitForPaint = () =>
    new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))

  // Renders every page of the document in export mode at scale(1) and builds
  // either one multi-page PDF or one JPEG/PNG file per page.
  const buildExportFiles = async (formatId = 'pdf') => {
    const prevPageIndex = safePageIndex
    if (document.fonts?.ready) {
      await document.fonts.ready
    }
    setExporting(true)
    try {
      const [pageW, pageH] = pageSize(doc.orientation)
      const canvases = []

      for (let i = 0; i < pages.length; i++) {
        setPageIndex(i)
        await waitForPaint()
        const node = canvasRef.current
        if (!node) continue
        const prevTransform = node.style.transform
        node.style.transform = 'scale(1)'
        await waitForPaint()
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
          pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, pageWpt, pageHpt)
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
      setPageIndex(prevPageIndex)
      setExporting(false)
    }
  }

  const handleDownload = async (formatId = 'pdf') => {
    if (!canvasRef.current) return
    setBusy(true)
    try {
      const files = await buildExportFiles(formatId)
      for (const f of files) {
        triggerBlobDownload(f.blob, f.name)
      }
    } finally {
      setBusy(false)
    }
  }

  const handleSaveToFolder = async (folderId, formatId = 'pdf') => {
    if (!canvasRef.current || !folderId) return
    setBusy(true)
    try {
      const files = await buildExportFiles(formatId)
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
      console.error(e)
      alert("Échec de l'enregistrement dans le dossier.")
    } finally {
      setBusy(false)
    }
  }

  const handleDeletePreset = async (id) => {
    if (!confirm('Supprimer ce preset ?')) return
    setBusy(true)
    await deletePreset(id)
    await refreshLists()
    setBusy(false)
  }

  const handleDeleteInstance = async (id) => {
    if (!confirm('Supprimer cette instance ?')) return
    setBusy(true)
    await deleteInstance(id)
    await refreshLists()
    setBusy(false)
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
        <button
          className={`sub-tab ${view === 'library' ? 'active' : ''}`}
          onClick={() => {
            setSection('general')
            setView('library')
          }}
        >
          Bibliothèque
        </button>
        <button
          className={`sub-tab ${view === 'procureur' ? 'active' : ''}`}
          onClick={() => {
            setSection('procureur')
            setView('procureur')
          }}
        >
          Procureur
        </button>
        {isEditingOrFilling ? (
          <span className="sub-crumb">
            {view === 'design' ? 'Édition' : 'Remplissage'} · {doc.name}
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
                <button
                  key={p.id || idx}
                  type="button"
                  className={`page-tab ${idx === safePageIndex ? 'active' : ''}`}
                  onClick={() => {
                    setPageIndex(idx)
                    setSelectedId(null)
                  }}
                >
                  Page {idx + 1}
                </button>
              ))}
            </div>
            <div className="page-actions">
              <button type="button" className="page-btn" onClick={handleAddPage}>
                + Page vierge
              </button>
              <button
                type="button"
                className="page-btn"
                onClick={handleDuplicatePage}
                title="Dupliquer cette page (pratique pour ajouter une nouvelle Pièce)"
              >
                Dupliquer la page
              </button>
              {pages.length > 1 ? (
                <button
                  type="button"
                  className="page-btn danger"
                  onClick={handleDeletePage}
                >
                  Supprimer la page
                </button>
              ) : null}
            </div>
          </div>

          <div className="editor">
            <div className="stage-area" ref={stageRef}>
              <Canvas
                doc={currentPageDoc}
                mode={exporting ? 'export' : view === 'design' ? 'design' : 'fill'}
                values={values}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onChange={patchElement}
                onFillChange={(id, v) => setValues({ ...values, [id]: v })}
                onAddElement={addElement}
                canvasRef={canvasRef}
                scale={exporting ? 1 : view === 'fill' ? zoom : DEFAULT_ZOOM}
              />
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
                onFill={(id, v) => setValues({ ...values, [id]: v })}
                onSaveInstance={handleSaveInstance}
                onDownload={handleDownload}
                onSaveToFolder={handleSaveToFolder}
                folders={folders}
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
