import { useEffect, useMemo, useState } from 'react'
import { listDocuments, pathTo } from '../../folders/lib/storage.js'
import { renderPdfToDataUrls } from '../../utils/convert.js'
import { normalize } from '../../utils/normalize.js'

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Lecture impossible'))
    reader.readAsDataURL(blob)
  })
}

export default function FolderImagePicker({ folders = [], onSelect, onClose }) {
  const [docs, setDocs] = useState([])
  const [loading, setLoading] = useState(true)
  const [pickingId, setPickingId] = useState(null)
  const [error, setError] = useState('')
  const [folderFilter, setFolderFilter] = useState('all')
  const [query, setQuery] = useState('')

  useEffect(() => {
    let cancelled = false
    listDocuments().then((list) => {
      if (!cancelled) {
        setDocs(list)
        setLoading(false)
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  const allowedFolderIds = useMemo(() => {
    if (folderFilter === 'all' || folderFilter === 'root') return null
    const set = new Set([folderFilter])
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
  }, [folderFilter, folders])

  const eligible = useMemo(() => {
    const q = normalize(query.trim())
    return docs.filter((d) => {
      const name = d.name || ''
      const isImg =
        d.mime?.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(name)
      const isPdf = d.mime === 'application/pdf' || /\.pdf$/i.test(name)
      if (!isImg && !isPdf) return false
      if (folderFilter === 'root' && d.folderId !== null) return false
      if (allowedFolderIds && !allowedFolderIds.has(d.folderId)) return false
      if (q && !normalize(name).includes(q)) return false
      return true
    })
  }, [docs, folderFilter, allowedFolderIds, query])

  const folderLabelOf = (folderId) => {
    if (!folderId) return 'Racine'
    const p = pathTo(folderId, folders)
    return p.length > 0 ? p.map((x) => x.name).join(' › ') : 'Dossier'
  }

  const handlePick = async (d) => {
    setPickingId(d.id)
    setError('')
    try {
      if (d.mime === 'application/pdf' || /\.pdf$/i.test(d.name || '')) {
        const urls = await renderPdfToDataUrls(d.src)
        if (!urls.length) throw new Error('PDF vide')
        onSelect(urls.length === 1 ? urls[0] : urls)
        onClose()
        return
      }
      // Convert remote image to data URL so html2canvas exports cleanly without CORS issues.
      try {
        const res = await fetch(d.src)
        if (!res.ok) throw new Error('fetch failed')
        const blob = await res.blob()
        const dataUrl = await blobToDataUrl(blob)
        onSelect(dataUrl)
      } catch {
        onSelect(d.src)
      }
      onClose()
    } catch (e) {
      console.error('FolderImagePicker', e)
      setError(e?.message || 'Impossible de charger ce document.')
    } finally {
      setPickingId(null)
    }
  }

  return (
    <div
      className="folder-picker-backdrop"
      onClick={() => !pickingId && onClose()}
      role="dialog"
      aria-modal="true"
    >
      <div className="folder-picker-modal" onClick={(e) => e.stopPropagation()}>
        <header className="folder-picker-head">
          <h3>Choisir un fichier depuis les Dossiers</h3>
          <button
            type="button"
            className="btn"
            disabled={Boolean(pickingId)}
            onClick={onClose}
          >
            Fermer
          </button>
        </header>

        <div className="folder-picker-filters">
          <select
            value={folderFilter}
            onChange={(e) => setFolderFilter(e.target.value)}
            aria-label="Filtrer par dossier"
          >
            <option value="all">Tous les dossiers</option>
            <option value="root">Racine</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {folderLabelOf(f.id)}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher par nom…"
          />
        </div>

        {error ? <div className="folder-picker-error">{error}</div> : null}

        <div className="folder-picker-body">
          {loading ? (
            <p className="subtle">Chargement des documents…</p>
          ) : eligible.length === 0 ? (
            <p className="subtle">
              Aucune image ou PDF trouvé dans ce dossier.
            </p>
          ) : (
            <div className="folder-picker-grid">
              {eligible.map((d) => {
                const isPdf = d.mime === 'application/pdf'
                const busy = pickingId === d.id
                return (
                  <button
                    key={d.id}
                    type="button"
                    className="folder-picker-card"
                    disabled={Boolean(pickingId)}
                    onClick={() => handlePick(d)}
                    title={`${d.name} (${folderLabelOf(d.folderId)})`}
                  >
                    <div className="folder-picker-thumb">
                      {isPdf ? (
                        <span className="folder-picker-pdf">📕 PDF</span>
                      ) : (
                        <img src={d.src} alt={d.name} loading="lazy" />
                      )}
                    </div>
                    <div className="folder-picker-name">
                      {busy ? 'Chargement…' : d.name}
                    </div>
                    <div className="folder-picker-path">
                      {folderLabelOf(d.folderId)}
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
