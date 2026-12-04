import { useEffect, useRef, useState } from 'react'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import Canvas from './components/Canvas.jsx'
import DesignSidebar from './components/DesignSidebar.jsx'
import FillSidebar from './components/FillSidebar.jsx'
import Library from './components/Library.jsx'
import { pageSize, DEFAULT_BG } from './lib/constants.js'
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
  const canvasRef = useRef(null)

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

  // Builds the PDF from the canvas and returns a jsPDF instance.
  const buildPdf = async () => {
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
      const img = canvas.toDataURL('image/png')
      const pdf = new jsPDF({
        orientation: doc.orientation === 'landscape' ? 'landscape' : 'portrait',
        unit: 'pt',
        format: 'a4',
      })
      const pageWpt = pdf.internal.pageSize.getWidth()
      const pageHpt = pdf.internal.pageSize.getHeight()
      pdf.addImage(img, 'PNG', 0, 0, pageWpt, pageHpt)
      return pdf
    } finally {
      setExporting(false)
      node.style.transform = prevTransform
    }
  }

  const handleDownloadPdf = async () => {
    if (!canvasRef.current) return
    const pdf = await buildPdf()
    const fname = (instanceName || doc.name || 'document').replace(/\s+/g, '-')
    pdf.save(`${fname}.pdf`)
  }

  const handleSaveToFolder = async (folderId) => {
    if (!canvasRef.current || !folderId) return
    setBusy(true)
    try {
      const pdf = await buildPdf()
      const blob = pdf.output('blob')
      const fname = (instanceName || doc.name || 'document').replace(/\s+/g, '-')
      await addDocument({
        folderId,
        name: `${fname}.pdf`,
        mime: 'application/pdf',
        src: blob,
        size: blob.size,
      })
      alert('Document enregistré dans le dossier.')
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
        {view !== 'library' ? (
          <span className="sub-crumb">
            {view === 'design' ? 'Édition' : 'Remplissage'} · {doc.name}
          </span>
        ) : null}
        {busy ? <span className="busy">Synchronisation…</span> : null}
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
      ) : (
        <div className="editor">
          <div className="stage-area">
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
              onDownloadPdf={handleDownloadPdf}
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
