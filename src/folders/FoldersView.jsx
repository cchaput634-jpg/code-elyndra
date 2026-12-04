import { useEffect, useMemo, useState } from 'react'
import { Rnd } from 'react-rnd'
import {
  FOLDER_STATUSES,
  addDocument,
  createFolder,
  deleteDocument,
  deleteFolderRecursive,
  formatSize,
  listDocuments,
  listFolderStatuses,
  listFolders,
  moveDocument,
  moveFolder,
  pathTo,
  renameDocument,
  renameFolder,
  setFolderStatus,
} from './lib/storage.js'
import {
  availableTargetFormats,
  convertDocument,
  formatMeta,
  triggerBlobDownload,
} from '../utils/convert.js'
import './folders.css'

function ConvertModal({ doc, onClose, onSaved }) {
  const targets = availableTargetFormats(doc.mime)
  const [target, setTarget] = useState(targets[0] || 'jpeg')
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')

  const runConvert = async (mode) => {
    setWorking(true)
    setError('')
    try {
      const files = await convertDocument(doc, target)
      if (mode === 'download') {
        for (const f of files) {
          triggerBlobDownload(f.blob, f.name)
        }
        onClose()
      } else {
        for (const f of files) {
          await addDocument({
            folderId: doc.folderId ?? null,
            name: f.name,
            mime: f.mime,
            src: f.blob,
            size: f.size,
          })
        }
        await onSaved?.()
        onClose()
      }
    } catch (e) {
      console.error('convertDocument', e)
      setError(e?.message || 'Échec de la conversion.')
    } finally {
      setWorking(false)
    }
  }

  const label = formatMeta(target).label

  return (
    <div className="convert-backdrop" onClick={() => !working && onClose()}>
      <div className="convert-modal" onClick={(e) => e.stopPropagation()}>
        <header className="convert-head">
          <h3>Convertir le document</h3>
          <button
            type="button"
            className="tiny"
            disabled={working}
            onClick={onClose}
          >
            Fermer
          </button>
        </header>
        <div className="convert-body">
          <div className="convert-file" title={doc.name}>
            {doc.name}
          </div>
          <div className="convert-label">Format cible</div>
          <div className="convert-choices">
            {targets.map((id) => {
              const meta = formatMeta(id)
              return (
                <button
                  key={id}
                  type="button"
                  className={`convert-chip ${target === id ? 'on' : ''}`}
                  disabled={working}
                  onClick={() => setTarget(id)}
                >
                  {meta.label}
                </button>
              )
            })}
          </div>
          {error ? <div className="convert-error">{error}</div> : null}
          <div className="convert-actions">
            <button
              type="button"
              className="btn primary"
              disabled={working}
              onClick={() => runConvert('save')}
            >
              {working ? 'Conversion…' : `Enregistrer en ${label} dans le dossier`}
            </button>
            <button
              type="button"
              className="btn"
              disabled={working}
              onClick={() => runConvert('download')}
            >
              {working ? 'Conversion…' : `Télécharger en ${label}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function PreviewWindow({ preview, onClose, onDownload, onConvert }) {
  const defaultW = Math.min(1000, Math.max(320, (typeof window !== 'undefined' ? window.innerWidth : 800) - 40))
  const defaultH = Math.min(760, Math.max(360, (typeof window !== 'undefined' ? window.innerHeight : 600) - 80))
  const [maximized, setMaximized] = useState(false)
  const [rect, setRect] = useState({
    x: Math.max(20, Math.round(((typeof window !== 'undefined' ? window.innerWidth : 1000) - defaultW) / 2)),
    y: Math.max(20, Math.round(((typeof window !== 'undefined' ? window.innerHeight : 800) - defaultH) / 4)),
    w: defaultW,
    h: defaultH,
  })

  const toggleMax = () => setMaximized((m) => !m)

  const effective = maximized
    ? { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight }
    : rect

  return (
    <Rnd
      className={`preview-rnd ${maximized ? 'is-max' : ''}`}
      size={{ width: effective.w, height: effective.h }}
      position={{ x: effective.x, y: effective.y }}
      minWidth={320}
      minHeight={240}
      bounds="window"
      dragHandleClassName="overlay-head"
      disableDragging={maximized}
      enableResizing={!maximized}
      onDragStop={(_, d) => setRect((r) => ({ ...r, x: d.x, y: d.y }))}
      onResizeStop={(_, __, ref, ___, pos) =>
        setRect({
          w: parseFloat(ref.style.width),
          h: parseFloat(ref.style.height),
          x: pos.x,
          y: pos.y,
        })
      }
    >
      <div className="overlay-box" onClick={(e) => e.stopPropagation()}>
        <header className="overlay-head">
          <h3>{preview.name}</h3>
          <div className="row">
            {availableTargetFormats(preview.mime).length > 0 ? (
              <button type="button" className="tiny" onClick={onConvert}>
                Convertir
              </button>
            ) : null}
            <button type="button" className="tiny" onClick={onDownload}>
              Télécharger
            </button>
            <button type="button" className="tiny" onClick={toggleMax}>
              {maximized ? 'Réduire' : 'Agrandir'}
            </button>
            <button type="button" className="tiny" onClick={onClose}>
              Fermer
            </button>
          </div>
        </header>
        <div className="overlay-body">
          {preview.mime?.startsWith('image/') ? (
            <img src={preview.src} alt={preview.name} />
          ) : preview.mime === 'application/pdf' ? (
            <iframe title={preview.name} src={preview.src} />
          ) : preview.mime?.startsWith('text/') ? (
            <iframe title={preview.name} src={preview.src} />
          ) : (
            <div className="overlay-fallback">
              Aperçu indisponible pour ce format. Utilisez Télécharger.
            </div>
          )}
        </div>
      </div>
    </Rnd>
  )
}

function iconFor(mime) {
  if (!mime) return '📄'
  if (mime.startsWith('image/')) return '🖼'
  if (mime === 'application/pdf') return '📕'
  if (mime.startsWith('text/')) return '📝'
  if (mime.startsWith('audio/')) return '🎵'
  if (mime.startsWith('video/')) return '🎬'
  return '📄'
}

export default function FoldersView() {
  const [folders, setFolders] = useState([])
  const [docs, setDocs] = useState([])
  const [statuses, setStatuses] = useState({})
  const [loading, setLoading] = useState(true)
  const [currentId, setCurrentId] = useState(null)
  const [preview, setPreview] = useState(null)
  const [converting, setConverting] = useState(null)
  const [newFolderName, setNewFolderName] = useState('')
  const [busy, setBusy] = useState(false)

  const refresh = async () => {
    const [f, d, s] = await Promise.all([
      listFolders(),
      listDocuments(),
      listFolderStatuses(),
    ])
    setFolders(f)
    setDocs(d)
    setStatuses(s)
    setLoading(false)
  }

  const handleSetStatus = async (folderId, status) => {
    setStatuses((cur) => {
      const next = { ...cur }
      if (!status || status === 'autre') delete next[folderId]
      else next[folderId] = status
      return next
    })
    await setFolderStatus(folderId, status)
  }

  const statusOf = (folderId) => statuses[folderId] || 'autre'

  useEffect(() => {
    refresh()
  }, [])

  const breadcrumb = useMemo(() => pathTo(currentId, folders), [currentId, folders])

  const childFolders = useMemo(
    () => folders.filter((f) => (f.parentId || null) === currentId),
    [folders, currentId],
  )

  const childDocs = useMemo(
    () => docs.filter((d) => (d.folderId || null) === currentId),
    [docs, currentId],
  )

  const handleCreateFolder = async () => {
    const name = newFolderName.trim()
    if (!name) return
    setBusy(true)
    await createFolder({ name, parentId: currentId })
    setNewFolderName('')
    await refresh()
    setBusy(false)
  }

  const handleDeleteFolder = async (id) => {
    const target = folders.find((f) => f.id === id)
    if (!target) return
    if (
      !confirm(
        `Supprimer le dossier « ${target.name} » et tout son contenu ? Cette action est irréversible.`,
      )
    )
      return
    setBusy(true)
    await deleteFolderRecursive(id)
    if (currentId === id) setCurrentId(target.parentId)
    await refresh()
    setBusy(false)
  }

  const handleRenameFolder = async (id) => {
    const target = folders.find((f) => f.id === id)
    if (!target) return
    const name = prompt('Nouveau nom du dossier :', target.name)
    if (!name) return
    setBusy(true)
    await renameFolder(id, name)
    await refresh()
    setBusy(false)
  }

  const uploadFiles = async (fileList, folderId) => {
    const files = Array.from(fileList || [])
    if (files.length === 0) return
    setBusy(true)
    const prepared = await Promise.all(
      files.map(
        (f) =>
          new Promise((resolve) => {
            const reader = new FileReader()
            reader.onload = () =>
              resolve({
                name: f.name,
                mime: f.type || 'application/octet-stream',
                src: String(reader.result),
                size: f.size,
              })
            reader.readAsDataURL(f)
          }),
      ),
    )
    for (const p of prepared) {
      await addDocument({ folderId, ...p })
    }
    await refresh()
    setBusy(false)
  }

  const handleUpload = (fileList) => uploadFiles(fileList, currentId)

  const handleDeleteDoc = async (id) => {
    const target = docs.find((d) => d.id === id)
    if (!target) return
    if (!confirm(`Supprimer « ${target.name} » ?`)) return
    setBusy(true)
    await deleteDocument(id)
    await refresh()
    setBusy(false)
  }

  const handleRenameDoc = async (id) => {
    const target = docs.find((d) => d.id === id)
    if (!target) return
    const name = prompt('Nouveau nom :', target.name)
    if (!name) return
    setBusy(true)
    await renameDocument(id, name)
    await refresh()
    setBusy(false)
  }

  const handleDownload = (doc) => {
    const a = document.createElement('a')
    a.href = doc.src
    a.download = doc.name
    a.target = '_blank'
    a.click()
  }

  const handleDragStartFolder = (e, id) => {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('application/x-folder-id', id)
  }
  const handleDragStartDoc = (e, id) => {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('application/x-doc-id', id)
  }

  const handleDropOnFolder = async (e, folderId) => {
    e.preventDefault()
    e.stopPropagation()
    const docId = e.dataTransfer.getData('application/x-doc-id')
    const movedFolderId = e.dataTransfer.getData('application/x-folder-id')
    if (docId) {
      setBusy(true)
      await moveDocument(docId, folderId)
      await refresh()
      setBusy(false)
      return
    }
    if (movedFolderId && movedFolderId !== folderId) {
      setBusy(true)
      await moveFolder(movedFolderId, folderId)
      await refresh()
      setBusy(false)
      return
    }
    if (e.dataTransfer.files?.length) {
      await uploadFiles(e.dataTransfer.files, folderId)
    }
  }

  const handleDropOnCurrent = async (e) => {
    e.preventDefault()
    if (e.dataTransfer.files?.length) {
      await handleUpload(e.dataTransfer.files)
      return
    }
    const docId = e.dataTransfer.getData('application/x-doc-id')
    const movedFolderId = e.dataTransfer.getData('application/x-folder-id')
    if (docId) {
      setBusy(true)
      await moveDocument(docId, currentId)
      await refresh()
      setBusy(false)
    } else if (movedFolderId && movedFolderId !== currentId) {
      setBusy(true)
      await moveFolder(movedFolderId, currentId)
      await refresh()
      setBusy(false)
    }
  }

  const dragOver = (e) => e.preventDefault()

  return (
    <div className="folders-root">
      <nav className="breadcrumb">
        <button
          type="button"
          className={`crumb-btn ${currentId === null ? 'active' : ''}`}
          onClick={() => setCurrentId(null)}
          onDragOver={dragOver}
          onDrop={(e) => handleDropOnFolder(e, null)}
        >
          Racine
        </button>
        {breadcrumb.map((f) => (
          <span key={f.id} className="crumb-sep">
            <span>/</span>
            <button
              type="button"
              className={`crumb-btn ${currentId === f.id ? 'active' : ''}`}
              onClick={() => setCurrentId(f.id)}
              onDragOver={dragOver}
              onDrop={(e) => handleDropOnFolder(e, f.id)}
            >
              {f.name}
            </button>
          </span>
        ))}
        {busy ? <span className="busy">Enregistrement…</span> : null}
      </nav>

      <div className="folders-toolbar">
        <div className="new-folder">
          <input
            type="text"
            placeholder="Nom d'un nouveau dossier"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreateFolder()
            }}
          />
          <button type="button" className="btn" onClick={handleCreateFolder} disabled={busy}>
            + Dossier
          </button>
        </div>

        <label className="btn file-upload">
          <input
            type="file"
            multiple
            accept="*/*"
            hidden
            onChange={(e) => {
              handleUpload(e.target.files)
              e.target.value = ''
            }}
          />
          + Importer des documents
        </label>
      </div>

      <div
        className="folders-grid"
        onDragOver={dragOver}
        onDrop={handleDropOnCurrent}
      >
        {loading ? (
          <div className="empty">Chargement depuis Supabase…</div>
        ) : childFolders.length === 0 && childDocs.length === 0 ? (
          <div className="empty">
            Dossier vide. Créez un sous‑dossier ou importez des documents
            (glissez aussi des fichiers depuis votre bureau).
          </div>
        ) : null}

        {childFolders.map((f) => {
          const stat = statusOf(f.id)
          const statDef = FOLDER_STATUSES.find((s) => s.id === stat) || FOLDER_STATUSES[0]
          return (
            <div
              key={f.id}
              className={`tile folder-tile status-${stat}`}
              draggable
              onDragStart={(e) => handleDragStartFolder(e, f.id)}
              onDragOver={dragOver}
              onDrop={(e) => handleDropOnFolder(e, f.id)}
              onDoubleClick={() => setCurrentId(f.id)}
              style={{ '--status-color': statDef.color }}
            >
              <span
                className="status-dot"
                title={`Statut : ${statDef.label}`}
                style={{ background: statDef.color }}
              />
              <div className="tile-icon">📁</div>
              <div className="tile-name" title={f.name}>
                {f.name}
              </div>
              <div className="status-row">
                {FOLDER_STATUSES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`status-chip ${stat === s.id ? 'on' : ''}`}
                    title={s.label}
                    aria-label={s.label}
                    onClick={(e) => {
                      e.stopPropagation()
                      handleSetStatus(f.id, s.id)
                    }}
                    style={{ background: s.color }}
                  />
                ))}
              </div>
              <div className="tile-actions">
                <button type="button" className="tiny" onClick={() => setCurrentId(f.id)}>
                  Ouvrir
                </button>
                <button type="button" className="tiny" onClick={() => handleRenameFolder(f.id)}>
                  Renommer
                </button>
                <button type="button" className="tiny danger" onClick={() => handleDeleteFolder(f.id)}>
                  Supprimer
                </button>
              </div>
            </div>
          )
        })}

        {childDocs.map((d) => (
          <div
            key={d.id}
            className="tile doc-tile"
            draggable
            onDragStart={(e) => handleDragStartDoc(e, d.id)}
          >
            <div className="tile-icon">{iconFor(d.mime)}</div>
            <div className="tile-name" title={d.name}>
              {d.name}
            </div>
            <div className="tile-meta">{formatSize(d.size)}</div>
            <div className="tile-actions">
              <button type="button" className="tiny" onClick={() => setPreview(d)}>
                Voir
              </button>
              {availableTargetFormats(d.mime).length > 0 ? (
                <button type="button" className="tiny" onClick={() => setConverting(d)}>
                  Convertir
                </button>
              ) : null}
              <button type="button" className="tiny" onClick={() => handleDownload(d)}>
                Télécharger
              </button>
              <button type="button" className="tiny" onClick={() => handleRenameDoc(d.id)}>
                Renommer
              </button>
              <button type="button" className="tiny danger" onClick={() => handleDeleteDoc(d.id)}>
                Supprimer
              </button>
            </div>
          </div>
        ))}
      </div>

      {preview ? (
        <PreviewWindow
          preview={preview}
          onClose={() => setPreview(null)}
          onDownload={() => handleDownload(preview)}
          onConvert={() => setConverting(preview)}
        />
      ) : null}

      {converting ? (
        <ConvertModal
          doc={converting}
          onClose={() => setConverting(null)}
          onSaved={refresh}
        />
      ) : null}
    </div>
  )
}
