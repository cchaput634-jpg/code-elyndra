import { useEffect, useRef, useState } from 'react'
import html2canvas from 'html2canvas'
import Canvas from './components/Canvas.jsx'
import DesignSidebar from './components/DesignSidebar.jsx'
import FillSidebar from './components/FillSidebar.jsx'
import Library from './components/Library.jsx'
import ProcureurView from './procureur/ProcureurView.jsx'
import { pageSize, DEFAULT_BG } from './lib/constants.js'
import { canvasToExport, triggerBlobDownload } from '../utils/convert.js'
import './preset.css'
import {
  deleteInstance,
  deletePreset,
  exportJSON,
  getPreset,
  listInstances,
  listPresets,
  saveInstance,
  savePreset,
  uid,
} from './lib/presets.js'
import { addDocument, listFolders } from '../folders/lib/storage.js'

function emptyDoc() {
  return {
    id: uid(),
    name: 'Nouveau preset',
    background: DEFAULT_BG,
    elements: [],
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
  const [view, setView] = useState('library')
  const [doc, setDoc] = useState(emptyDoc())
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
  const [procureurEditing, setProcureurEditing] = useState(false)
  const canvasRef = useRef(null)
  const stageRef = useRef(null)

  const refreshLists = async () => {
    const [p, i] = await Promise.all([listPresets(), listInstances()])
    setPresets(p)
    setInstances(i)
  }

  useEffect(() => {
    if (view === 'library') refreshLists()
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

  const openNewPreset = () => {
    setDoc(emptyDoc())
    setSelectedId(null)
    setView('design')
  }

  const openPresetForEdit = async (id) => {
    setBusy(true)
    const p = await getPreset(id)
    setBusy(false)
    if (!p) return
    setDoc(structuredClone(p))
    setSelectedId(null)
    setView('design')
  }

  const openPresetForFill = async (id) => {
    setBusy(true)
    const p = await getPreset(id)
    setBusy(false)
    if (!p) return
    setDoc(p)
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
    setDoc(p)
    setValues(inst.values || {})
    setInstanceName(inst.name || '')
    setCurrentInstanceId(inst.id)
    setZoom(DEFAULT_ZOOM)
    setView('fill')
  }

  const handleSavePreset = async () => {
    setBusy(true)
    await savePreset({ ...doc, updatedAt: Date.now() })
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
    const inst = await saveInstance({
      id: currentInstanceId || uid(),
      presetId: doc.id,
      presetName: doc.name,
      name,
      values,
      updatedAt: Date.now(),
    })
    setCurrentInstanceId(inst.id)
    await refreshLists()
    setBusy(false)
    alert(`Instance "${name}" enregistrée.`)
  }

  // Renders the canvas in export mode and converts it to the requested format
  // ('pdf', 'jpeg', or 'png').
  const buildExport = async (formatId = 'pdf') => {
    const node = canvasRef.current
    const prevTransform = node.style.transform
    node.style.transform = 'scale(1)'
    if (document.fonts?.ready) {
      await document.fonts.ready
    }
    setExporting(true)
    // Let React paint the export-mode (div) version before html2canvas reads
    // the DOM, so textareas are not what gets snapshotted.
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    try {
      const [pageW, pageH] = pageSize(doc.orientation)
      const canvas = await html2canvas(node, {
        backgroundColor: null,
        scale: 2,
        useCORS: true,
        width: pageW,
        height: pageH,
        windowWidth: pageW,
        windowHeight: pageH,
      })
      return await canvasToExport(canvas, formatId, doc.orientation)
    } finally {
      setExporting(false)
      node.style.transform = prevTransform
    }
  }

  const handleDownload = async (formatId = 'pdf') => {
    if (!canvasRef.current) return
    const { blob, ext } = await buildExport(formatId)
    const fname = (instanceName || doc.name || 'document').replace(/\s+/g, '-')
    triggerBlobDownload(blob, `${fname}.${ext}`)
  }

  const handleSaveToFolder = async (folderId, formatId = 'pdf') => {
    if (!canvasRef.current || !folderId) return
    setBusy(true)
    try {
      const { blob, mime, ext } = await buildExport(formatId)
      const fname = (instanceName || doc.name || 'document').replace(/\s+/g, '-')
      await addDocument({
        folderId,
        name: `${fname}.${ext}`,
        mime,
        src: blob,
        size: blob.size,
      })
      alert(`Document enregistré dans le dossier (.${ext}).`)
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

  const patchElement = (id, patch) => {
    setDoc({
      ...doc,
      elements: doc.elements.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    })
  }

  const addElement = (partial) => {
    const el = { id: uid(), ...partial }
    setDoc({ ...doc, elements: [...doc.elements, el] })
    setSelectedId(el.id)
  }

  return (
    <div
      className="preset-root"
      style={{ '--p-page-h': `${pageSize(doc.orientation)[1]}px` }}
    >
      <div className="preset-subnav">
        <button
          className={`sub-tab ${view === 'library' ? 'active' : ''}`}
          onClick={() => setView('library')}
        >
          Bibliothèque
        </button>
        <button
          className={`sub-tab ${view === 'procureur' ? 'active' : ''}`}
          onClick={() => setView('procureur')}
        >
          Procureur
        </button>
        {view === 'design' || view === 'fill' ? (
          <span className="sub-crumb">
            {view === 'design' ? 'Édition' : 'Remplissage'} · {doc.name}
          </span>
        ) : null}
        {busy ? <span className="busy">Synchronisation…</span> : null}
        {view === 'fill' || (view === 'procureur' && procureurEditing) ? (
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
          presets={presets}
          instances={instances}
          onNew={openNewPreset}
          onOpenPreset={openPresetForEdit}
          onFillPreset={openPresetForFill}
          onDeletePreset={handleDeletePreset}
          onOpenInstance={openInstance}
          onDeleteInstance={handleDeleteInstance}
        />
      ) : view === 'procureur' ? (
        <ProcureurView
          zoom={zoom}
          setZoom={setZoom}
          clampZoom={clampZoom}
          onBusyChange={setBusy}
          onEditingChange={setProcureurEditing}
        />
      ) : (
        <div className="editor">
          <div className="stage-area" ref={stageRef}>
            <Canvas
              doc={doc}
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
              doc={doc}
              setDoc={setDoc}
              selectedId={selectedId}
              setSelectedId={setSelectedId}
              onSavePreset={handleSavePreset}
              onExportPreset={handleExportPreset}
            />
          ) : (
            <FillSidebar
              doc={doc}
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
      )}
    </div>
  )
}
