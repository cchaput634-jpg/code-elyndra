import { useMemo, useState } from 'react'
import {
  addDocument,
  createFolder,
  deleteDocument,
  deleteFolderRecursive,
  formatSize,
  listDocuments,
  listFolders,
  moveDocument,
  moveFolder,
  pathTo,
  renameDocument,
  renameFolder,
} from './lib/storage.js'
import './folders.css'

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
  const [folders, setFolders] = useState(() => listFolders())
  const [docs, setDocs] = useState(() => listDocuments())
  const [currentId, setCurrentId] = useState(null) // null = racine
  const [preview, setPreview] = useState(null) // document in preview
  const [newFolderName, setNewFolderName] = useState('')

  const refresh = () => {
    setFolders(listFolders())
    setDocs(listDocuments())
  }

  const breadcrumb = useMemo(() => pathTo(currentId, folders), [currentId, folders])

  const childFolders = useMemo(
    () => folders.filter((f) => (f.parentId || null) === currentId),
    [folders, currentId],
  )

  const childDocs = useMemo(
    () => docs.filter((d) => (d.folderId || null) === currentId),
    [docs, currentId],
  )

  const handleCreateFolder = () => {
    const name = newFolderName.trim()
    if (!name) return
    createFolder({ name, parentId: currentId })
    setNewFolderName('')
    refresh()
  }

  const handleDeleteFolder = (id) => {
    const target = folders.find((f) => f.id === id)
    if (!target) return
    if (
      !confirm(
        `Supprimer le dossier « ${target.name} » et tout son contenu ? Cette action est irréversible.`,
      )
    )
      return
    deleteFolderRecursive(id)
    if (currentId === id) setCurrentId(target.parentId)
    refresh()
  }

  const handleRenameFolder = (id) => {
    const target = folders.find((f) => f.id === id)
    if (!target) return
    const name = prompt('Nouveau nom du dossier :', target.name)
    if (!name) return
    renameFolder(id, name)
    refresh()
  }

  const handleUpload = (fileList) => {
    const files = Array.from(fileList || [])
    if (files.length === 0) return
    Promise.all(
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
    ).then((docs) => {
      docs.forEach((d) => addDocument({ folderId: currentId, ...d }))
      refresh()
    })
  }

  const handleDeleteDoc = (id) => {
    const target = docs.find((d) => d.id === id)
    if (!target) return
    if (!confirm(`Supprimer « ${target.name} » ?`)) return
    deleteDocument(id)
    refresh()
  }

  const handleRenameDoc = (id) => {
    const target = docs.find((d) => d.id === id)
    if (!target) return
    const name = prompt('Nouveau nom :', target.name)
    if (!name) return
    renameDocument(id, name)
    refresh()
  }

  const handleDownload = (doc) => {
    const a = document.createElement('a')
    a.href = doc.src
    a.download = doc.name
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

  const handleDropOnFolder = (e, folderId) => {
    e.preventDefault()
    e.stopPropagation()
    const docId = e.dataTransfer.getData('application/x-doc-id')
    const movedFolderId = e.dataTransfer.getData('application/x-folder-id')
    if (docId) {
      moveDocument(docId, folderId)
      refresh()
      return
    }
    if (movedFolderId && movedFolderId !== folderId) {
      moveFolder(movedFolderId, folderId)
      refresh()
      return
    }
    if (e.dataTransfer.files?.length) {
      // External files dropped on a specific folder
      const prevCur = currentId
      // temporarily point upload at the drop folder
      const files = Array.from(e.dataTransfer.files)
      Promise.all(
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
      ).then((documents) => {
        documents.forEach((d) => addDocument({ folderId, ...d }))
        refresh()
      })
      setCurrentId(prevCur)
    }
  }

  const handleDropOnCurrent = (e) => {
    e.preventDefault()
    if (e.dataTransfer.files?.length) {
      handleUpload(e.dataTransfer.files)
    } else {
      const docId = e.dataTransfer.getData('application/x-doc-id')
      const movedFolderId = e.dataTransfer.getData('application/x-folder-id')
      if (docId) {
        moveDocument(docId, currentId)
        refresh()
      } else if (movedFolderId && movedFolderId !== currentId) {
        moveFolder(movedFolderId, currentId)
        refresh()
      }
    }
  }

  const dragOver = (e) => {
    e.preventDefault()
  }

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
          <button type="button" className="btn" onClick={handleCreateFolder}>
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
        {childFolders.length === 0 && childDocs.length === 0 ? (
          <div className="empty">
            Dossier vide. Créez un sous‑dossier ou importez des documents
            (glissez aussi des fichiers depuis votre bureau).
          </div>
        ) : null}

        {childFolders.map((f) => (
          <div
            key={f.id}
            className="tile folder-tile"
            draggable
            onDragStart={(e) => handleDragStartFolder(e, f.id)}
            onDragOver={dragOver}
            onDrop={(e) => handleDropOnFolder(e, f.id)}
            onDoubleClick={() => setCurrentId(f.id)}
          >
            <div className="tile-icon">📁</div>
            <div className="tile-name" title={f.name}>
              {f.name}
            </div>
            <div className="tile-actions">
              <button
                type="button"
                className="tiny"
                onClick={() => setCurrentId(f.id)}
              >
                Ouvrir
              </button>
              <button
                type="button"
                className="tiny"
                onClick={() => handleRenameFolder(f.id)}
              >
                Renommer
              </button>
              <button
                type="button"
                className="tiny danger"
                onClick={() => handleDeleteFolder(f.id)}
              >
                Supprimer
              </button>
            </div>
          </div>
        ))}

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
              <button
                type="button"
                className="tiny"
                onClick={() => handleDownload(d)}
              >
                Télécharger
              </button>
              <button
                type="button"
                className="tiny"
                onClick={() => handleRenameDoc(d.id)}
              >
                Renommer
              </button>
              <button
                type="button"
                className="tiny danger"
                onClick={() => handleDeleteDoc(d.id)}
              >
                Supprimer
              </button>
            </div>
          </div>
        ))}
      </div>

      {preview ? (
        <div className="overlay" onClick={() => setPreview(null)}>
          <div className="overlay-box" onClick={(e) => e.stopPropagation()}>
            <header className="overlay-head">
              <h3>{preview.name}</h3>
              <div className="row">
                <button
                  type="button"
                  className="btn"
                  onClick={() => handleDownload(preview)}
                >
                  Télécharger
                </button>
                <button type="button" className="btn" onClick={() => setPreview(null)}>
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
        </div>
      ) : null}
    </div>
  )
}
