import { useMemo, useState } from 'react'
import { FONTS } from '../lib/constants.js'
import { SECTIONS } from '../../data/articles.js'
import { normalize } from '../../utils/normalize.js'
import {
  SIGNATURE_FONTS,
  EXTRA_SIGNATURE_FONTS,
  ALL_SIGNATURE_FONTS,
  valueText,
  valueFont,
  isImageValue,
  valueImage,
} from '../lib/presets.js'
import { FOLDER_STATUSES, pathTo } from '../../folders/lib/storage.js'
import { EXPORT_FORMATS, formatMeta, renderPdfToDataUrls } from '../../utils/convert.js'
import FolderImagePicker from './FolderImagePicker.jsx'

const ALL_ARTICLES = SECTIONS.flatMap((sec) =>
  sec.articles.map((a) => ({
    ...a,
    sectionTitle: sec.title,
    searchKey: normalize(`${a.code} ${a.titre} ${a.description || ''} ${sec.title}`),
  })),
)

const VERDICT_CHOICES = ['Coupable', 'Non coupable', 'Relaxé', 'Classé sans suite']

function ChargesPicker({ text, onAppend, verdictMode = false }) {
  const [open, setOpen] = useState(true)
  const [query, setQuery] = useState('')
  const [verdict, setVerdict] = useState(VERDICT_CHOICES[0])

  const filtered = useMemo(() => {
    const q = normalize(query.trim())
    if (!q) return ALL_ARTICLES
    return ALL_ARTICLES.filter((a) => a.searchKey.includes(q))
  }, [query])

  return (
    <div className="charges-picker-wrap">
      <button
        type="button"
        className="link"
        onClick={() => setOpen((v) => !v)}
      >
        {open
          ? 'Masquer le Code pénal'
          : `+ Piocher dans le Code pénal (${ALL_ARTICLES.length} articles)`}
      </button>
      {open ? (
        <div className="charges-picker-box">
          {verdictMode ? (
            <div className="dest-status-filters" role="group" aria-label="Verdict à insérer">
              {VERDICT_CHOICES.map((v) => (
                <button
                  key={v}
                  type="button"
                  className={`dest-filter-pill ${verdict === v ? 'on' : ''}`}
                  onClick={() => setVerdict(v)}
                >
                  {v}
                </button>
              ))}
            </div>
          ) : null}
          <input
            type="text"
            className="charges-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrer par code (ex. D01, J03) ou mot-clé…"
          />
          <div className="charges-list">
            {filtered.length === 0 ? (
              <div className="charges-empty">Aucun article trouvé.</div>
            ) : (
              filtered.map((a) => {
                const line = verdictMode
                  ? `${a.code} : ${verdict}`
                  : `- ${a.code} : ${a.titre}`
                const already = text.includes(a.code)
                return (
                  <button
                    key={a.code}
                    type="button"
                    className={`charges-item ${already ? 'on' : ''}`}
                    onClick={() => onAppend(line)}
                    title={`${a.sectionTitle} — ${a.description || ''}`}
                  >
                    <strong>{a.code}</strong> — {a.titre}
                    {verdictMode ? (
                      <span className="charges-verdict-hint"> ({verdict})</span>
                    ) : null}
                  </button>
                )
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}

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

export default function FillSidebar({
  doc,
  pageIndex = 0,
  pageCount = 1,
  values,
  onFill,
  onFillImages,
  onSaveInstance,
  onDownload,
  onSaveToFolder,
  folders = [],
  folderStatuses = {},
  instanceName,
  setInstanceName,
}) {
  const [folderId, setFolderId] = useState('')
  const [folderSearch, setFolderSearch] = useState('')
  const [folderStatusFilter, setFolderStatusFilter] = useState('all')
  const [exportFormat, setExportFormat] = useState('pdf')
  const [pickerTarget, setPickerTarget] = useState(null) // { onPick: (srcOrArr) => void }
  const [pdfBusyZone, setPdfBusyZone] = useState(null)
  const zones = doc.elements.filter((e) => e.kind === 'zone' || e.kind === 'image-zone')
  const currentFormat = formatMeta(exportFormat)

  const handleLocalImageOrPdf = async (zId, file, setSingle) => {
    if (!file) return
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '')
    if (isPdf) {
      setPdfBusyZone(zId)
      try {
        const urls = await renderPdfToDataUrls(file)
        if (urls.length > 1 && onFillImages) onFillImages(zId, urls)
        else if (urls.length > 0) setSingle(urls[0])
      } catch (err) {
        console.error('renderPdfToDataUrls', err)
      } finally {
        setPdfBusyZone(null)
      }
      return
    }
    const reader = new FileReader()
    reader.onload = () => setSingle(String(reader.result))
    reader.readAsDataURL(file)
  }

  const handlePickedFromFolder = (zId, picked, setSingle) => {
    if (Array.isArray(picked)) {
      if (picked.length > 1 && onFillImages) onFillImages(zId, picked)
      else if (picked.length > 0) setSingle(picked[0])
    } else if (picked) {
      setSingle(picked)
    }
  }

  const filteredFolders = useMemo(() => {
    const q = normalize(folderSearch.trim())
    return folders
      .map((f) => {
        const path = pathTo(f.id, folders)
          .map((p) => p.name)
          .join(' › ')
        const status = folderStatuses[f.id] || 'autre'
        const statusDef =
          FOLDER_STATUSES.find((s) => s.id === status) || FOLDER_STATUSES[0]
        return { ...f, path, status, statusDef }
      })
      .filter((f) => {
        if (folderStatusFilter !== 'all' && f.status !== folderStatusFilter) {
          return false
        }
        if (q && !normalize(f.path).includes(q)) return false
        return true
      })
      .sort((a, b) => a.path.localeCompare(b.path, 'fr'))
  }, [folders, folderStatuses, folderSearch, folderStatusFilter])

  return (
    <aside className="sidebar">
      <section className="side-block">
        <h3>Preset</h3>
        <p className="subtle">
          {doc.name || '(sans nom)'}
          {pageCount > 1 ? ` · Page ${pageIndex + 1}/${pageCount}` : ''}
        </p>
      </section>

      <section className="side-block">
        <h3>Champs{pageCount > 1 ? ` (Page ${pageIndex + 1})` : ''}</h3>
        {zones.length === 0 ? (
          <p className="subtle">Ce preset ne contient aucune zone à remplir.</p>
        ) : (
          zones.map((z) => {
            if (z.kind === 'image-zone') {
              return (
                <div key={z.id} className="field">
                  <span>{z.label || 'Image'}</span>
                  <div className="col">
                    <label className="file-btn">
                      <input
                        type="file"
                        accept="image/*,application/pdf,.pdf"
                        hidden
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          e.target.value = ''
                          handleLocalImageOrPdf(z.id, f, (src) => onFill(z.id, src))
                        }}
                      />
                      <span>
                        {pdfBusyZone === z.id
                          ? 'Conversion du PDF…'
                          : values[z.id]
                            ? 'Changer image / PDF (PC)'
                            : 'Importer image / PDF (PC)'}
                      </span>
                    </label>
                    <button
                      type="button"
                      className="btn"
                      onClick={() =>
                        setPickerTarget({
                          onPick: (picked) =>
                            handlePickedFromFolder(z.id, picked, (src) => onFill(z.id, src)),
                        })
                      }
                    >
                      📁 Choisir depuis un dossier
                    </button>
                  </div>
                  {values[z.id] ? (
                    <button
                      type="button"
                      className="link danger"
                      onClick={() => onFill(z.id, '')}
                    >
                      Retirer
                    </button>
                  ) : null}
                </div>
              )
            }

            const current = values[z.id]
            const asImage = isImageValue(current)
            const imgSrc = valueImage(current)
            const text = valueText(current)
            const currentFont = valueFont(current) || z.font
            const isSignature = ALL_SIGNATURE_FONTS.includes(z.font)
            const normLabel = normalize(z.label || '')
            const isVerdictZone = normLabel.includes('verdict')
            const isChargesZone =
              isVerdictZone ||
              normLabel.includes('accusation') ||
              normLabel.includes('chef') ||
              normLabel.includes('infraction') ||
              normLabel.includes('code') ||
              normLabel.includes('article')

            const setText = (newText) => {
              const font = valueFont(current)
              onFill(z.id, font ? { text: newText, font } : newText)
            }

            const appendChargeLine = (line) => {
              const trimmed = text.trimEnd()
              const next = trimmed ? `${trimmed}\n${line}` : line
              setText(next)
            }

            const setFont = (newFont) => {
              // If the picked font matches the designer's, drop the override
              // and go back to a plain string.
              if (newFont === z.font) onFill(z.id, text)
              else onFill(z.id, { text, font: newFont })
            }

            const toggleMode = () => {
              if (asImage) {
                const font = valueFont(current)
                onFill(z.id, font ? { text, font } : text)
              } else {
                const font = valueFont(current)
                onFill(z.id, { kind: 'image', src: imgSrc, text, ...(font ? { font } : {}) })
              }
            }

            const setImageSrc = (src) => {
              const font = valueFont(current)
              onFill(z.id, { kind: 'image', src, text, ...(font ? { font } : {}) })
            }

            return (
              <div key={z.id} className="field">
                <div className="field-head">
                  <span>{z.label || 'Zone'}</span>
                  <button
                    type="button"
                    className={`mode-switch-btn ${asImage ? 'on' : ''}`}
                    onClick={toggleMode}
                    title={
                      asImage
                        ? 'Basculer cette zone en texte'
                        : 'Basculer cette zone en image importée'
                    }
                  >
                    {asImage ? 'Aa' : '🖼'}
                  </button>
                </div>
                {asImage ? (
                  <>
                    <div className="col">
                      <label className="file-btn">
                        <input
                          type="file"
                          accept="image/*,application/pdf,.pdf"
                          hidden
                          onChange={(e) => {
                            const f = e.target.files?.[0]
                            e.target.value = ''
                            handleLocalImageOrPdf(z.id, f, setImageSrc)
                          }}
                        />
                        <span>
                          {pdfBusyZone === z.id
                            ? 'Conversion du PDF…'
                            : imgSrc
                              ? 'Changer image / PDF (PC)'
                              : 'Importer image / PDF (PC)'}
                        </span>
                      </label>
                      <button
                        type="button"
                        className="btn"
                        onClick={() =>
                          setPickerTarget({
                            onPick: (picked) =>
                              handlePickedFromFolder(z.id, picked, setImageSrc),
                          })
                        }
                      >
                        📁 Choisir depuis un dossier
                      </button>
                    </div>
                    {imgSrc ? (
                      <button
                        type="button"
                        className="link danger"
                        onClick={() => setImageSrc('')}
                      >
                        Retirer
                      </button>
                    ) : null}
                  </>
                ) : (
                  <>
                    <textarea
                      rows={isChargesZone ? 4 : 2}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                    />
                    {isChargesZone ? (
                      <ChargesPicker
                        text={text}
                        onAppend={appendChargeLine}
                        verdictMode={isVerdictZone}
                      />
                    ) : null}
                    {isSignature ? (
                      <SignatureFontPicker currentFont={currentFont} onPick={setFont} />
                    ) : null}
                  </>
                )}
              </div>
            )
          })
        )}
      </section>

      <section className="side-block">
        <h3>Enregistrer / Télécharger</h3>
        <label className="field">
          <span>Nom de l'instance</span>
          <input
            type="text"
            value={instanceName}
            onChange={(e) => setInstanceName(e.target.value)}
            placeholder="Ex. Convocation Alice"
          />
        </label>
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
          <button type="button" className="btn primary" onClick={onSaveInstance}>
            Enregistrer l'instance
          </button>
          <button type="button" className="btn" onClick={() => onDownload?.(exportFormat)}>
            Télécharger en {currentFormat.label}
            {pageCount > 1 ? ` (${pageCount} pages)` : ''}
          </button>
        </div>
      </section>

      <section className="side-block">
        <h3>Envoyer dans un dossier</h3>
        <div className="field">
          <span>Rechercher un dossier</span>
          <input
            type="text"
            value={folderSearch}
            onChange={(e) => setFolderSearch(e.target.value)}
            placeholder="Nom du dossier…"
          />
        </div>
        <div className="dest-status-filters" role="group" aria-label="Filtrer par statut">
          <button
            type="button"
            className={`dest-filter-pill ${folderStatusFilter === 'all' ? 'on' : ''}`}
            onClick={() => setFolderStatusFilter('all')}
          >
            Tous
          </button>
          {FOLDER_STATUSES.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`dest-filter-pill ${folderStatusFilter === s.id ? 'on' : ''}`}
              onClick={() => setFolderStatusFilter(s.id)}
            >
              <span className="dest-dot" style={{ background: s.color }} />
              {s.label}
            </button>
          ))}
        </div>
        <div className="dest-folder-list" role="listbox" aria-label="Dossier de destination">
          {folderStatusFilter === 'all' && !folderSearch.trim() ? (
            <button
              type="button"
              className={`dest-folder-item ${folderId === '__root__' ? 'on' : ''}`}
              onClick={() => setFolderId('__root__')}
            >
              <span className="dest-dot" style={{ background: '#c69748' }} />
              <span>Racine (Dossiers)</span>
            </button>
          ) : null}
          {filteredFolders.length === 0 ? (
            <div className="charges-empty">Aucun dossier trouvé.</div>
          ) : (
            filteredFolders.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`dest-folder-item ${folderId === f.id ? 'on' : ''}`}
                onClick={() => setFolderId(f.id)}
                title={`${f.path} (${f.statusDef.label})`}
              >
                <span className="dest-dot" style={{ background: f.statusDef.color }} />
                <span className="dest-folder-name">{f.path}</span>
              </button>
            ))
          )}
        </div>
        <button
          type="button"
          className="btn primary"
          disabled={!folderId}
          onClick={() => onSaveToFolder?.(folderId, exportFormat)}
        >
          Enregistrer en {currentFormat.label} dans le dossier
          {pageCount > 1 ? ` (${pageCount} p.)` : ''}
        </button>
      </section>
      {pickerTarget ? (
        <FolderImagePicker
          folders={folders}
          onSelect={(src) => pickerTarget.onPick(src)}
          onClose={() => setPickerTarget(null)}
        />
      ) : null}
    </aside>
  )
}
