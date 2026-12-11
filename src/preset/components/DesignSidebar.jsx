import { useEffect, useState } from 'react'
import { BG_PRESETS, FONTS } from '../lib/constants.js'
import { uid } from '../lib/presets.js'
import {
  addUserAsset,
  deleteUserAsset,
  listAssets,
} from '../lib/assets.js'
import { useUi } from '../../components/ToastContext.jsx'

export default function DesignSidebar({
  doc,
  setDoc,
  selectedId,
  setSelectedId,
  onSavePreset,
  onExportPreset,
}) {
  const { confirm: askConfirm, toast } = useUi()
  const selected = doc.elements.find((e) => e.id === selectedId) || null
  const [assets, setAssets] = useState([])
  const refresh = async () => setAssets(await listAssets())
  useEffect(() => {
    refresh()
  }, [])

  const onBgFile = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    const reader = new FileReader()
    reader.onload = () => setDoc({ ...doc, background: String(reader.result) })
    reader.readAsDataURL(f)
    e.target.value = ''
  }

  const addText = () => {
    const el = {
      id: uid(),
      kind: 'text',
      text: 'Titre',
      x: 120,
      y: 120,
      w: 500,
      h: 80,
      font: 'cinzel',
      fontSize: 42,
      color: '#1a1206',
      align: 'center',
      bold: false,
      italic: false,
    }
    setDoc({ ...doc, elements: [...doc.elements, el] })
    setSelectedId(el.id)
  }

  const addZone = () => {
    const el = {
      id: uid(),
      kind: 'zone',
      label: 'Nom',
      x: 120,
      y: 250,
      w: 500,
      h: 60,
      font: 'eb-garamond',
      fontSize: 22,
      color: '#1a1206',
      align: 'left',
    }
    setDoc({ ...doc, elements: [...doc.elements, el] })
    setSelectedId(el.id)
  }

  const onReplaceImageFile = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    const reader = new FileReader()
    reader.onload = () => patchSelected({ src: String(reader.result) })
    reader.readAsDataURL(f)
    e.target.value = ''
  }

  const onAddAssetFile = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    const reader = new FileReader()
    reader.onload = async () => {
      const name = f.name.replace(/\.[^.]+$/, '')
      await addUserAsset({ name, src: String(reader.result) })
      await refresh()
    }
    reader.readAsDataURL(f)
    e.target.value = ''
  }

  const removeAsset = async (id) => {
    const ok = await askConfirm({
      title: "Retirer l'asset",
      message: 'Retirer cet asset de votre bibliothèque ?',
      confirmLabel: 'Retirer',
      danger: true,
    })
    if (!ok) return
    await deleteUserAsset(id)
    await refresh()
    toast.info('Asset retiré.')
  }

  const patchSelected = (patch) => {
    setDoc({
      ...doc,
      elements: doc.elements.map((e) => (e.id === selectedId ? { ...e, ...patch } : e)),
    })
  }

  const removeSelected = () => {
    setDoc({ ...doc, elements: doc.elements.filter((e) => e.id !== selectedId) })
    setSelectedId(null)
  }

  return (
    <aside className="sidebar">
      <section className="side-block">
        <h3>Document</h3>
        <label className="field">
          <span>Nom du preset</span>
          <input
            type="text"
            value={doc.name}
            onChange={(e) => setDoc({ ...doc, name: e.target.value })}
          />
        </label>
        <div className="row">
          <span style={{ fontSize: 12, color: 'var(--p-text-mute)', alignSelf: 'center' }}>
            Orientation :
          </span>
          <button
            type="button"
            className={`chip ${(doc.orientation || 'portrait') === 'portrait' ? 'on' : ''}`}
            onClick={() => setDoc({ ...doc, orientation: 'portrait' })}
          >
            Portrait
          </button>
          <button
            type="button"
            className={`chip ${doc.orientation === 'landscape' ? 'on' : ''}`}
            onClick={() => setDoc({ ...doc, orientation: 'landscape' })}
          >
            Paysage
          </button>
        </div>
        <div className="bg-presets">
          {BG_PRESETS.map((bg) => (
            <button
              key={bg.id}
              type="button"
              className={`bg-thumb ${doc.background === bg.url ? 'on' : ''}`}
              style={{ backgroundImage: `url(${bg.url})` }}
              onClick={() => setDoc({ ...doc, background: bg.url })}
              title={bg.label}
            >
              <span>{bg.label}</span>
            </button>
          ))}
        </div>
        <label className="file-btn">
          <input type="file" accept="image/*" onChange={onBgFile} hidden />
          <span>Importer un autre fond</span>
        </label>
        {doc.background ? (
          <button
            type="button"
            className="link"
            onClick={() => setDoc({ ...doc, background: null })}
          >
            Retirer le fond
          </button>
        ) : null}
      </section>

      <section className="side-block">
        <h3>Ajouter du texte</h3>
        <div className="row wrap">
          <button type="button" className="btn" onClick={addText}>
            + Texte fixe
          </button>
          <button type="button" className="btn" onClick={addZone}>
            + Zone à remplir
          </button>
        </div>
      </section>

      <section className="side-block">
        <h3>Assets (glisser-déposer)</h3>
        <p className="subtle">
          Faites glisser une vignette sur le document pour la placer.
        </p>
        <div className="asset-grid">
          {assets.map((a) => (
            <div
              key={a.id}
              className="asset-thumb"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'copy'
                e.dataTransfer.setData(
                  'application/x-preset-asset',
                  JSON.stringify({ src: a.src, name: a.name }),
                )
                e.dataTransfer.setData('text/plain', a.src)
              }}
              title={a.name}
            >
              <img src={a.src} alt={a.name} draggable={false} />
              <span className="asset-name">{a.name}</span>
              {!a.builtin ? (
                <button
                  type="button"
                  className="asset-delete"
                  onClick={() => removeAsset(a.id)}
                  aria-label="Retirer"
                >
                  ×
                </button>
              ) : null}
            </div>
          ))}
        </div>
        <label className="file-btn">
          <input type="file" accept="image/*" onChange={onAddAssetFile} hidden />
          <span>+ Importer un asset dans la bibliothèque</span>
        </label>
      </section>

      {selected ? (
        <section className="side-block">
          <h3>Élément sélectionné</h3>
          {selected.kind === 'text' ? (
            <label className="field">
              <span>Texte (ou double-clic sur le document)</span>
              <textarea
                rows={3}
                value={selected.text}
                onChange={(e) => patchSelected({ text: e.target.value })}
              />
            </label>
          ) : selected.kind === 'image' ? (
            <>
              <div className="image-preview">
                <img src={selected.src} alt="" />
              </div>
              <label className="file-btn">
                <input type="file" accept="image/*" onChange={onReplaceImageFile} hidden />
                <span>Remplacer l'image</span>
              </label>
              <label className="field">
                <span>Ajustement</span>
                <select
                  value={selected.fit || 'contain'}
                  onChange={(e) => patchSelected({ fit: e.target.value })}
                >
                  <option value="contain">Contain</option>
                  <option value="cover">Cover</option>
                  <option value="fill">Étirer</option>
                </select>
              </label>
              <label className="field">
                <span>Opacité ({Math.round((selected.opacity ?? 1) * 100)}%)</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={selected.opacity ?? 1}
                  onChange={(e) => patchSelected({ opacity: Number(e.target.value) })}
                />
              </label>
            </>
          ) : (
            <>
              <label className="field">
                <span>Libellé de la zone</span>
                <input
                  type="text"
                  value={selected.label}
                  onChange={(e) => patchSelected({ label: e.target.value })}
                />
              </label>
              {selected.kind === 'image-zone' ? (
                <label className="field">
                  <span>Ajustement image remplie</span>
                  <select
                    value={selected.fit || 'contain'}
                    onChange={(e) => patchSelected({ fit: e.target.value })}
                  >
                    <option value="contain">Contain</option>
                    <option value="cover">Cover</option>
                    <option value="fill">Étirer</option>
                  </select>
                </label>
              ) : null}
            </>
          )}

          {selected.kind === 'text' || selected.kind === 'zone' ? (
            <>
              <label className="field">
                <span>Police</span>
                <select
                  value={selected.font}
                  onChange={(e) => patchSelected({ font: e.target.value })}
                >
                  {FONTS.map((f) => (
                    <option key={f.id} value={f.id} style={{ fontFamily: f.stack }}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="row">
                <label className="field grow">
                  <span>Taille</span>
                  <input
                    type="number"
                    min={8}
                    max={200}
                    value={selected.fontSize}
                    onChange={(e) => patchSelected({ fontSize: Number(e.target.value) })}
                  />
                </label>
                <label className="field">
                  <span>Couleur</span>
                  <input
                    type="color"
                    value={selected.color}
                    onChange={(e) => patchSelected({ color: e.target.value })}
                  />
                </label>
              </div>

              <div className="row">
                <label className="field grow">
                  <span>Alignement</span>
                  <select
                    value={selected.align || 'left'}
                    onChange={(e) => patchSelected({ align: e.target.value })}
                  >
                    <option value="left">Gauche</option>
                    <option value="center">Centre</option>
                    <option value="right">Droite</option>
                  </select>
                </label>
                {selected.kind === 'text' ? (
                  <div className="toggles">
                    <button
                      type="button"
                      className={`chip ${selected.bold ? 'on' : ''}`}
                      onClick={() => patchSelected({ bold: !selected.bold })}
                    >
                      B
                    </button>
                    <button
                      type="button"
                      className={`chip ${selected.italic ? 'on' : ''}`}
                      onClick={() => patchSelected({ italic: !selected.italic })}
                    >
                      I
                    </button>
                  </div>
                ) : null}
              </div>
            </>
          ) : null}

          <button type="button" className="danger" onClick={removeSelected}>
            Supprimer
          </button>
        </section>
      ) : (
        <section className="side-block hint">
          Cliquez sur un élément pour l'éditer.
        </section>
      )}

      <section className="side-block">
        <h3>Preset</h3>
        <div className="col">
          <button type="button" className="btn primary" onClick={onSavePreset}>
            Enregistrer le preset
          </button>
          <button type="button" className="btn" onClick={onExportPreset}>
            Exporter JSON
          </button>
        </div>
      </section>
    </aside>
  )
}
