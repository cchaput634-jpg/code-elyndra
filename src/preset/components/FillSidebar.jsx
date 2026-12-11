import { useState } from 'react'
import { FONTS } from '../lib/constants.js'
import {
  SIGNATURE_FONTS,
  EXTRA_SIGNATURE_FONTS,
  ALL_SIGNATURE_FONTS,
  valueText,
  valueFont,
  isImageValue,
  valueImage,
} from '../lib/presets.js'
import { pathTo } from '../../folders/lib/storage.js'
import { EXPORT_FORMATS, formatMeta } from '../../utils/convert.js'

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
  onSaveInstance,
  onDownload,
  onSaveToFolder,
  folders = [],
  instanceName,
  setInstanceName,
}) {
  const [folderId, setFolderId] = useState('')
  const [exportFormat, setExportFormat] = useState('pdf')
  const zones = doc.elements.filter((e) => e.kind === 'zone' || e.kind === 'image-zone')
  const currentFormat = formatMeta(exportFormat)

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
                  <label className="file-btn">
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (!f) return
                        const reader = new FileReader()
                        reader.onload = () => onFill(z.id, String(reader.result))
                        reader.readAsDataURL(f)
                        e.target.value = ''
                      }}
                    />
                    <span>
                      {values[z.id] ? "Changer l'image" : "Importer une image"}
                    </span>
                  </label>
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

            const setText = (newText) => {
              const font = valueFont(current)
              onFill(z.id, font ? { text: newText, font } : newText)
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
                    <label className="file-btn">
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          if (!f) return
                          const reader = new FileReader()
                          reader.onload = () => setImageSrc(String(reader.result))
                          reader.readAsDataURL(f)
                          e.target.value = ''
                        }}
                      />
                      <span>
                        {imgSrc ? "Changer l'image" : 'Importer une image'}
                      </span>
                    </label>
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
                      rows={2}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                    />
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
          </button>
        </div>
      </section>

      <section className="side-block">
        <h3>Envoyer dans un dossier</h3>
        <label className="field">
          <span>Dossier de destination</span>
          <select value={folderId} onChange={(e) => setFolderId(e.target.value)}>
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
          onClick={() => onSaveToFolder?.(folderId, exportFormat)}
        >
          Enregistrer en {currentFormat.label} dans le dossier
        </button>
      </section>
    </aside>
  )
}
