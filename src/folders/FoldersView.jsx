import { useEffect, useMemo, useRef, useState } from 'react'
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
import { normalize } from '../utils/normalize.js'
import { useUi } from '../components/ToastContext.jsx'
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

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

function isDocxFile(doc) {
  if (!doc) return false
  return doc.mime === DOCX_MIME || /\.docx$/i.test(doc.name || '')
}

function DocxPreview({ src }) {
  const hostRef = useRef(null)
  const [status, setStatus] = useState('loading') // 'loading' | 'ready' | 'error'
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    setErrorMsg('')

    async function render() {
      try {
        const [docx, res] = await Promise.all([
          import('docx-preview'),
          fetch(src),
        ])
        if (!res.ok) throw new Error(`Chargement impossible (${res.status})`)
        const buf = await res.arrayBuffer()
        if (cancelled || !hostRef.current) return
        hostRef.current.innerHTML = ''
        await docx.renderAsync(buf, hostRef.current, null, {
          inWrapper: true,
          ignoreWidth: false,
          ignoreHeight: false,
          breakPages: true,
          useBase64URL: true,
        })
        if (!cancelled) setStatus('ready')
      } catch (e) {
        console.error('DocxPreview', e)
        if (!cancelled) {
          setErrorMsg(e?.message || "Impossible d'afficher ce fichier .docx.")
          setStatus('error')
        }
      }
    }

    render()
    return () => {
      cancelled = true
    }
  }, [src])

  return (
    <div className="docx-preview-wrap">
      {status === 'loading' ? (
        <div className="overlay-fallback">Chargement du document Word…</div>
      ) : null}
      {status === 'error' ? (
        <div className="overlay-fallback">{errorMsg}</div>
      ) : null}
      <div
        ref={hostRef}
        className="docx-preview-host"
        style={{ display: status === 'ready' ? 'block' : 'none' }}
      />
    </div>
  )
}

function PreviewWindow({ preview, onClose, onDownload, onConvert, onMove }) {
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
            {onMove ? (
              <button type="button" className="tiny" onClick={onMove}>
                Déplacer
              </button>
            ) : null}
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
          ) : isDocxFile(preview) ? (
            <DocxPreview src={preview.src} />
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

function iconFor(mime, name = '') {
  if (mime === DOCX_MIME || /\.docx$/i.test(name)) return '📘'
  if (!mime) return '📄'
  if (mime.startsWith('image/')) return '🖼'
  if (mime === 'application/pdf') return '📕'
  if (mime.startsWith('text/')) return '📝'
  if (mime.startsWith('audio/')) return '🎵'
  if (mime.startsWith('video/')) return '🎬'
  return '📄'
}

function MoveModal({ item, folders, statuses, onMove, onClose }) {
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [moving, setMoving] = useState(false)

  // If moving a folder, exclude itself and all its descendants to avoid cycles.
  const excludedIds = useMemo(() => {
    const set = new Set()
    if (item.kind !== 'folder') return set
    set.add(item.id)
    let added = true
    while (added) {
      added = false
      for (const f of folders) {
        if (f.parentId && set.has(f.parentId) && !set.has(f.id)) {
          set.add(f.id)
          added = true
        }
      }
    }
    return set
  }, [item, folders])

  const currentParentId =
    item.kind === 'doc' ? item.folderId || null : item.parentId || null

  const filteredFolders = useMemo(() => {
    const q = normalize(query.trim())
    return folders
      .filter((f) => !excludedIds.has(f.id))
      .map((f) => {
        const path = pathTo(f.id, folders)
          .map((p) => p.name)
          .join(' › ')
        const stat = statuses[f.id] || 'autre'
        const statDef =
          FOLDER_STATUSES.find((s) => s.id === stat) || FOLDER_STATUSES[0]
        return { ...f, path, stat, statDef }
      })
      .filter((f) => {
        if (statusFilter !== 'all' && f.stat !== statusFilter) return false
        if (q && !normalize(f.path).includes(q)) return false
        return true
      })
      .sort((a, b) => a.path.localeCompare(b.path, 'fr'))
  }, [folders, excludedIds, statuses, query, statusFilter])

  const pickDest = async (destFolderId) => {
    if (moving || destFolderId === currentParentId) return
    setMoving(true)
    await onMove(destFolderId)
    setMoving(false)
    onClose()
  }

  return (
    <div
      className="convert-backdrop"
      onClick={() => !moving && onClose()}
      role="dialog"
      aria-modal="true"
    >
      <div className="convert-box move-modal" onClick={(e) => e.stopPropagation()}>
        <header className="convert-head">
          <h3>Déplacer « {item.name} »</h3>
          <button
            type="button"
            className="tiny"
            disabled={moving}
            onClick={onClose}
          >
            Fermer
          </button>
        </header>

        <div className="move-filters">
          <input
            type="text"
            className="folders-search"
            placeholder="Rechercher un dossier de destination…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          <div className="status-filter-row" role="group" aria-label="Filtrer par statut">
            <button
              type="button"
              className={`filter-pill ${statusFilter === 'all' ? 'on' : ''}`}
              onClick={() => setStatusFilter('all')}
            >
              Tous
            </button>
            {FOLDER_STATUSES.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`filter-pill ${statusFilter === s.id ? 'on' : ''}`}
                onClick={() => setStatusFilter(s.id)}
              >
                <span className="filter-dot" style={{ background: s.color }} />
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="move-folder-list">
          {!query.trim() && statusFilter === 'all' ? (
            <button
              type="button"
              className={`move-folder-item ${currentParentId === null ? 'is-current' : ''}`}
              disabled={moving || currentParentId === null}
              onClick={() => pickDest(null)}
            >
              <span>📁 Racine (Dossiers)</span>
              {currentParentId === null ? (
                <span className="move-badge">Actuel</span>
              ) : null}
            </button>
          ) : null}
          {filteredFolders.length === 0 ? (
            <div className="move-empty">Aucun dossier ne correspond.</div>
          ) : (
            filteredFolders.map((f) => {
              const isCurrent = currentParentId === f.id
              return (
                <button
                  key={f.id}
                  type="button"
                  className={`move-folder-item ${isCurrent ? 'is-current' : ''}`}
                  disabled={moving || isCurrent}
                  onClick={() => pickDest(f.id)}
                  title={f.path}
                >
                  <span className="move-folder-label">
                    <span
                      className="filter-dot"
                      style={{ background: f.statDef.color }}
                    />
                    <span className="move-folder-path">{f.path}</span>
                  </span>
                  {isCurrent ? <span className="move-badge">Actuel</span> : null}
                </button>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}

export default function FoldersView() {
  const { toast, confirm: askConfirm } = useUi()
  const [folders, setFolders] = useState([])
  const [docs, setDocs] = useState([])
  const [statuses, setStatuses] = useState({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [currentId, setCurrentId] = useState(null)
  const [preview, setPreview] = useState(null)
  const [converting, setConverting] = useState(null)
  const [movingItem, setMovingItem] = useState(null) // { kind: 'doc'|'folder', ... }
  const [newFolderName, setNewFolderName] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [renaming, setRenaming] = useState(null) // { kind: 'folder'|'doc', id, value }
  const [dragging, setDragging] = useState(null) // { kind: 'folder'|'doc', id }
  const [dropTarget, setDropTarget] = useState(null) // null | 'grid' | 'root' | folderId
  const [busy, setBusy] = useState(false)

  const navigateTo = (folderId) => {
    setCurrentId(folderId)
    setSearchQuery('')
    setStatusFilter('all')
    setRenaming(null)
  }

  const refresh = async () => {
    setLoadError('')
    try {
      const [f, d, s] = await Promise.all([
        listFolders(),
        listDocuments(),
        listFolderStatuses(),
      ])
      setFolders(f)
      setDocs(d)
      setStatuses(s)
    } catch (e) {
      console.error('FoldersView refresh', e)
      setLoadError(
        e?.message || 'Impossible de joindre Supabase (vérifie ta connexion ou un bloqueur).',
      )
    } finally {
      setLoading(false)
    }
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

  const folderCounts = useMemo(() => {
    const map = new Map()
    for (const f of folders) {
      if (f.parentId) {
        const cur = map.get(f.parentId) || { folders: 0, docs: 0 }
        cur.folders += 1
        map.set(f.parentId, cur)
      }
    }
    for (const d of docs) {
      if (d.folderId) {
        const cur = map.get(d.folderId) || { folders: 0, docs: 0 }
        cur.docs += 1
        map.set(d.folderId, cur)
      }
    }
    return map
  }, [folders, docs])

  const childFolders = useMemo(() => {
    const q = normalize(searchQuery.trim())
    return folders.filter((f) => {
      if ((f.parentId || null) !== currentId) return false
      if (statusFilter !== 'all' && statusOf(f.id) !== statusFilter) return false
      if (q && !normalize(f.name).includes(q)) return false
      return true
    })
  }, [folders, currentId, statusFilter, searchQuery, statuses])

  const childDocs = useMemo(() => {
    if (statusFilter !== 'all') return []
    const q = normalize(searchQuery.trim())
    return docs.filter((d) => {
      if ((d.folderId || null) !== currentId) return false
      if (q && !normalize(d.name).includes(q)) return false
      return true
    })
  }, [docs, currentId, statusFilter, searchQuery])

  const handleCreateFolder = async () => {
    const name = newFolderName.trim()
    if (!name) return
    setBusy(true)
    await createFolder({ name, parentId: currentId })
    setNewFolderName('')
    await refresh()
    setBusy(false)
    toast.success(`Dossier « ${name} » créé.`)
  }

  const handleDeleteFolder = async (id) => {
    const target = folders.find((f) => f.id === id)
    if (!target) return
    const ok = await askConfirm({
      title: 'Supprimer le dossier',
      message: `Supprimer « ${target.name} » et tout son contenu ? Cette action est irréversible.`,
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (!ok) return
    setBusy(true)
    await deleteFolderRecursive(id)
    if (currentId === id) setCurrentId(target.parentId)
    await refresh()
    setBusy(false)
    toast.info(`Dossier « ${target.name} » supprimé.`)
  }

  const startRename = (kind, id, currentName) => {
    setRenaming({ kind, id, value: currentName || '' })
  }

  const commitRename = async () => {
    if (!renaming) return
    const { kind, id, value } = renaming
    const trimmed = value.trim()
    setRenaming(null)
    if (!trimmed) return
    setBusy(true)
    if (kind === 'folder') await renameFolder(id, trimmed)
    else await renameDocument(id, trimmed)
    await refresh()
    setBusy(false)
    toast.success(`Renommé en « ${trimmed} ».`)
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
    let okCount = 0
    for (const p of prepared) {
      const saved = await addDocument({ folderId, ...p })
      if (saved) okCount += 1
    }
    await refresh()
    setBusy(false)
    if (okCount > 0) {
      const destName = folderId
        ? folders.find((f) => f.id === folderId)?.name || 'le dossier'
        : 'Racine'
      toast.success(
        `${okCount} document${okCount > 1 ? 's' : ''} importé${okCount > 1 ? 's' : ''} dans « ${destName} ».`,
      )
    }
  }

  const handleUpload = (fileList) => uploadFiles(fileList, currentId)

  const handleDeleteDoc = async (id) => {
    const target = docs.find((d) => d.id === id)
    if (!target) return
    const ok = await askConfirm({
      title: 'Supprimer le document',
      message: `Supprimer « ${target.name} » ?`,
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (!ok) return
    setBusy(true)
    await deleteDocument(id)
    await refresh()
    setBusy(false)
    toast.info(`Document « ${target.name} » supprimé.`)
  }

  const handleDownload = (doc) => {
    const a = document.createElement('a')
    a.href = doc.src
    a.download = doc.name
    a.target = '_blank'
    a.click()
  }

  const handleMoveItemTo = async (item, destFolderId) => {
    const destName = destFolderId
      ? folders.find((f) => f.id === destFolderId)?.name || 'le dossier'
      : 'Racine'
    setBusy(true)
    if (item.kind === 'doc') {
      await moveDocument(item.id, destFolderId)
      await refresh()
      setBusy(false)
      if (preview?.id === item.id) {
        setPreview((p) => (p ? { ...p, folderId: destFolderId } : null))
      }
      toast.success(`« ${item.name} » déplacé dans « ${destName} ».`)
    } else {
      const ok = await moveFolder(item.id, destFolderId)
      await refresh()
      setBusy(false)
      if (ok) {
        toast.success(`Dossier « ${item.name} » déplacé dans « ${destName} ».`)
      } else {
        toast.error('Impossible de déplacer un dossier dans lui-même.')
      }
    }
  }

  const clearDragState = () => {
    setDragging(null)
    setDropTarget(null)
  }

  const handleDragStartFolder = (e, id) => {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('application/x-folder-id', id)
    e.dataTransfer.setData('text/plain', id)
    setDragging({ kind: 'folder', id })
  }
  const handleDragStartDoc = (e, id) => {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('application/x-doc-id', id)
    e.dataTransfer.setData('text/plain', id)
    setDragging({ kind: 'doc', id })
  }

  const handleDragOverTarget = (e, targetKey) => {
    e.preventDefault()
    e.stopPropagation()
    e.dataTransfer.dropEffect = e.dataTransfer.types?.includes('Files') ? 'copy' : 'move'
    if (dropTarget !== targetKey) setDropTarget(targetKey)
  }

  const handleDragLeaveTarget = (e, targetKey) => {
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setDropTarget((cur) => (cur === targetKey ? null : cur))
    }
  }

  const handleDropOnFolder = async (e, folderId) => {
    e.preventDefault()
    e.stopPropagation()
    const docId =
      e.dataTransfer.getData('application/x-doc-id') ||
      (dragging?.kind === 'doc' ? dragging.id : '')
    const movedFolderId =
      e.dataTransfer.getData('application/x-folder-id') ||
      (dragging?.kind === 'folder' ? dragging.id : '')
    const droppedFiles = e.dataTransfer.files
    clearDragState()

    const destName = folderId
      ? folders.find((f) => f.id === folderId)?.name || 'le dossier'
      : 'Racine'

    if (docId) {
      const targetDoc = docs.find((d) => d.id === docId)
      if ((targetDoc?.folderId || null) === (folderId || null)) return
      setBusy(true)
      await moveDocument(docId, folderId)
      await refresh()
      setBusy(false)
      toast.success(`« ${targetDoc?.name || 'Document'} » déplacé dans « ${destName} ».`)
      return
    }
    if (movedFolderId && movedFolderId !== folderId) {
      const targetFolder = folders.find((f) => f.id === movedFolderId)
      if ((targetFolder?.parentId || null) === (folderId || null)) return
      setBusy(true)
      const moved = await moveFolder(movedFolderId, folderId)
      await refresh()
      setBusy(false)
      if (moved) {
        toast.success(`Dossier « ${targetFolder?.name || 'Dossier'} » déplacé dans « ${destName} ».`)
      } else {
        toast.error('Impossible de déplacer un dossier dans lui-même.')
      }
      return
    }
    if (droppedFiles?.length) {
      await uploadFiles(droppedFiles, folderId)
    }
  }

  const handleDropOnCurrent = async (e) => {
    e.preventDefault()
    const droppedFiles = e.dataTransfer.files
    const docId =
      e.dataTransfer.getData('application/x-doc-id') ||
      (dragging?.kind === 'doc' ? dragging.id : '')
    const movedFolderId =
      e.dataTransfer.getData('application/x-folder-id') ||
      (dragging?.kind === 'folder' ? dragging.id : '')
    clearDragState()

    if (droppedFiles?.length) {
      await handleUpload(droppedFiles)
      return
    }
    if (docId) {
      const targetDoc = docs.find((d) => d.id === docId)
      if ((targetDoc?.folderId || null) === (currentId || null)) return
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

  return (
    <div className="folders-root">
      <nav className="breadcrumb">
        <button
          type="button"
          className={`crumb-btn ${currentId === null ? 'active' : ''} ${dropTarget === 'root' ? 'is-drop-target' : ''}`}
          onClick={() => navigateTo(null)}
          onDragOver={(e) => handleDragOverTarget(e, 'root')}
          onDragLeave={(e) => handleDragLeaveTarget(e, 'root')}
          onDrop={(e) => handleDropOnFolder(e, null)}
        >
          Racine
        </button>
        {breadcrumb.map((f) => (
          <span key={f.id} className="crumb-sep">
            <span>/</span>
            <button
              type="button"
              className={`crumb-btn ${currentId === f.id ? 'active' : ''} ${dropTarget === f.id ? 'is-drop-target' : ''}`}
              onClick={() => navigateTo(f.id)}
              onDragOver={(e) => handleDragOverTarget(e, f.id)}
              onDragLeave={(e) => handleDragLeaveTarget(e, f.id)}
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

        <div className="folders-filters">
          <input
            type="text"
            className="folders-search"
            placeholder="Rechercher ici…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <div className="status-filter-row" role="group" aria-label="Filtrer par statut">
            <button
              type="button"
              className={`filter-pill ${statusFilter === 'all' ? 'on' : ''}`}
              onClick={() => setStatusFilter('all')}
            >
              Tous
            </button>
            {FOLDER_STATUSES.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`filter-pill ${statusFilter === s.id ? 'on' : ''}`}
                onClick={() => setStatusFilter(s.id)}
              >
                <span className="filter-dot" style={{ background: s.color }} />
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div
        className={`folders-grid ${dropTarget === 'grid' ? 'is-drop-target' : ''}`}
        onDragOver={(e) => handleDragOverTarget(e, 'grid')}
        onDragLeave={(e) => handleDragLeaveTarget(e, 'grid')}
        onDrop={handleDropOnCurrent}
      >
        {loading ? (
          <div className="empty">Chargement depuis Supabase…</div>
        ) : loadError ? (
          <div className="empty">
            <span>{loadError}</span>
            <button
              type="button"
              className="btn"
              style={{ marginLeft: 12 }}
              onClick={() => {
                setLoading(true)
                refresh()
              }}
            >
              Réessayer
            </button>
          </div>
        ) : childFolders.length === 0 && childDocs.length === 0 ? (
          searchQuery.trim() || statusFilter !== 'all' ? (
            <div className="empty">
              <span>Aucun dossier ni document ne correspond aux filtres actifs.</span>
              <button
                type="button"
                className="btn"
                style={{ marginLeft: 12 }}
                onClick={() => {
                  setSearchQuery('')
                  setStatusFilter('all')
                }}
              >
                Réinitialiser les filtres
              </button>
            </div>
          ) : (
            <div className="empty">
              Dossier vide. Créez un sous‑dossier ou importez des documents
              (glissez aussi des fichiers depuis votre bureau).
            </div>
          )
        ) : null}

        {childFolders.map((f) => {
          const stat = statusOf(f.id)
          const statDef = FOLDER_STATUSES.find((s) => s.id === stat) || FOLDER_STATUSES[0]
          const counts = folderCounts.get(f.id) || { folders: 0, docs: 0 }
          const countParts = []
          if (counts.folders > 0)
            countParts.push(`${counts.folders} dossier${counts.folders > 1 ? 's' : ''}`)
          if (counts.docs > 0)
            countParts.push(`${counts.docs} fichier${counts.docs > 1 ? 's' : ''}`)
          const isRenaming = renaming?.kind === 'folder' && renaming.id === f.id
          const isBeingDragged = dragging?.kind === 'folder' && dragging.id === f.id
          const isDropHere = dropTarget === f.id && !isBeingDragged
          return (
            <div
              key={f.id}
              className={`tile folder-tile status-${stat} ${isBeingDragged ? 'is-dragging' : ''} ${isDropHere ? 'is-drop-target' : ''}`}
              draggable={!isRenaming}
              onDragStart={(e) => handleDragStartFolder(e, f.id)}
              onDragEnd={clearDragState}
              onDragOver={(e) => handleDragOverTarget(e, f.id)}
              onDragLeave={(e) => handleDragLeaveTarget(e, f.id)}
              onDrop={(e) => handleDropOnFolder(e, f.id)}
              onClick={() => {
                if (!isRenaming) navigateTo(f.id)
              }}
              style={{ '--status-color': statDef.color }}
            >
              <span
                className="status-dot"
                title={`Statut : ${statDef.label}`}
                style={{ background: statDef.color }}
              />
              <div className="tile-icon">📁</div>
              {isRenaming ? (
                <input
                  type="text"
                  className="inline-rename"
                  value={renaming.value}
                  autoFocus
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) =>
                    setRenaming((cur) => (cur ? { ...cur, value: e.target.value } : null))
                  }
                  onBlur={commitRename}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitRename()
                    if (e.key === 'Escape') setRenaming(null)
                  }}
                />
              ) : (
                <div className="tile-name" title={f.name}>
                  {f.name}
                </div>
              )}
              <div className="tile-meta">
                {countParts.length > 0 ? countParts.join(' · ') : 'Vide'}
              </div>
              <div className="status-row" onClick={(e) => e.stopPropagation()}>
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
              <div className="tile-actions" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className="tiny"
                  onClick={() => setMovingItem({ kind: 'folder', ...f })}
                >
                  Déplacer
                </button>
                <button
                  type="button"
                  className="tiny"
                  onClick={() => startRename('folder', f.id, f.name)}
                >
                  Renommer
                </button>
                <button type="button" className="tiny danger" onClick={() => handleDeleteFolder(f.id)}>
                  Supprimer
                </button>
              </div>
            </div>
          )
        })}

        {childDocs.map((d) => {
          const isRenaming = renaming?.kind === 'doc' && renaming.id === d.id
          const isBeingDragged = dragging?.kind === 'doc' && dragging.id === d.id
          return (
            <div
              key={d.id}
              className={`tile doc-tile ${isBeingDragged ? 'is-dragging' : ''}`}
              draggable={!isRenaming}
              onDragStart={(e) => handleDragStartDoc(e, d.id)}
              onDragEnd={clearDragState}
              onClick={() => {
                if (!isRenaming) setPreview(d)
              }}
            >
              <div className="tile-icon">{iconFor(d.mime, d.name)}</div>
              {isRenaming ? (
                <input
                  type="text"
                  className="inline-rename"
                  value={renaming.value}
                  autoFocus
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) =>
                    setRenaming((cur) => (cur ? { ...cur, value: e.target.value } : null))
                  }
                  onBlur={commitRename}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitRename()
                    if (e.key === 'Escape') setRenaming(null)
                  }}
                />
              ) : (
                <div className="tile-name" title={d.name}>
                  {d.name}
                </div>
              )}
              <div className="tile-meta">{formatSize(d.size)}</div>
              <div className="tile-actions" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className="tiny"
                  onClick={() => setMovingItem({ kind: 'doc', ...d })}
                >
                  Déplacer
                </button>
                {availableTargetFormats(d.mime).length > 0 ? (
                  <button type="button" className="tiny" onClick={() => setConverting(d)}>
                    Convertir
                  </button>
                ) : null}
                <button type="button" className="tiny" onClick={() => handleDownload(d)}>
                  Télécharger
                </button>
                <button
                  type="button"
                  className="tiny"
                  onClick={() => startRename('doc', d.id, d.name)}
                >
                  Renommer
                </button>
                <button type="button" className="tiny danger" onClick={() => handleDeleteDoc(d.id)}>
                  Supprimer
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {preview ? (
        <PreviewWindow
          preview={preview}
          onClose={() => setPreview(null)}
          onDownload={() => handleDownload(preview)}
          onConvert={() => setConverting(preview)}
          onMove={() => setMovingItem({ kind: 'doc', ...preview })}
        />
      ) : null}

      {converting ? (
        <ConvertModal
          doc={converting}
          onClose={() => setConverting(null)}
          onSaved={refresh}
        />
      ) : null}

      {movingItem ? (
        <MoveModal
          item={movingItem}
          folders={folders}
          statuses={statuses}
          onMove={(destId) => handleMoveItemTo(movingItem, destId)}
          onClose={() => setMovingItem(null)}
        />
      ) : null}
    </div>
  )
}
