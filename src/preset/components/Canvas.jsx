import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Rnd } from 'react-rnd'
import { pageSize, fontStackOf } from '../lib/constants.js'
import { valueText, valueFont, isImageValue, valueImage } from '../lib/presets.js'
import { renderPdfToDataUrls } from '../../utils/convert.js'
import MarkerRedaction from './MarkerRedaction.jsx'

const MIN_FONT_SIZE = 6

// Shrinks a text container's font-size (up to maxSize, down to minSize)
// until its content fits inside its box without vertical or horizontal overflow.
function fitFontSize(node, maxSize, minSize = MIN_FONT_SIZE) {
  if (!node || !maxSize || node.clientHeight <= 0 || node.clientWidth <= 0) return

  const prevOverflow = node.style.overflow
  node.style.overflow = 'hidden'

  const fits = () =>
    node.scrollHeight <= node.clientHeight && node.scrollWidth <= node.clientWidth

  node.style.fontSize = `${maxSize}px`
  if (fits()) {
    node.style.overflow = prevOverflow
    return
  }

  let lo = Math.min(minSize, maxSize)
  let hi = maxSize
  let best = lo

  node.style.fontSize = `${lo}px`
  if (fits()) {
    while (hi - lo > 0.5) {
      const mid = (lo + hi) / 2
      node.style.fontSize = `${mid}px`
      if (fits()) {
        best = mid
        lo = mid
      } else {
        hi = mid
      }
    }
    node.style.fontSize = `${Math.floor(best * 2) / 2}px`
  }

  node.style.overflow = prevOverflow
}

export default function Canvas({
  doc,
  mode,
  values,
  selectedId,
  onSelect,
  onChange,
  onFillChange,
  onFillImages,
  onAddElement,
  canvasRef,
  scale = 0.65,
  redactions = [],
  censorMode = false,
  onAddRedaction,
  onRemoveRedaction,
}) {
  const bg = doc.background
  const [pageW, pageH] = pageSize(doc.orientation)
  const localPageRef = useRef(null)
  const [draftRect, setDraftRect] = useState(null)

  const setMergedRef = (el) => {
    localPageRef.current = el
    if (typeof canvasRef === 'function') canvasRef(el)
    else if (canvasRef) canvasRef.current = el
  }

  const stageStyle = {
    width: pageW * scale,
    height: pageH * scale,
  }

  // Drag-to-redact in Censure mode (fill view only)
  const startCensorDrag = (e) => {
    if (mode !== 'fill' || !censorMode || e.button !== 0) return
    const pageEl = localPageRef.current
    if (!pageEl) return
    e.preventDefault()
    e.stopPropagation()

    const rect = pageEl.getBoundingClientRect()
    const toPage = (clientX, clientY) => ({
      x: Math.max(0, Math.min(pageW, (clientX - rect.left) / scale)),
      y: Math.max(0, Math.min(pageH, (clientY - rect.top) / scale)),
    })

    const origin = toPage(e.clientX, e.clientY)
    const draftSeed = Math.floor(Math.random() * 1e9)
    let latest = { x: origin.x, y: origin.y, w: 0, h: 0, seed: draftSeed }
    setDraftRect(latest)

    const onMove = (ev) => {
      const cur = toPage(ev.clientX, ev.clientY)
      latest = {
        x: Math.min(origin.x, cur.x),
        y: Math.min(origin.y, cur.y),
        w: Math.abs(cur.x - origin.x),
        h: Math.abs(cur.y - origin.y),
        seed: draftSeed,
      }
      setDraftRect(latest)
    }

    const onUp = () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
      setDraftRect(null)
      if (latest.w >= 6 && latest.h >= 4) {
        onAddRedaction?.({
          x: Math.round(latest.x),
          y: Math.round(latest.y),
          w: Math.round(latest.w),
          h: Math.round(latest.h),
          seed: draftSeed,
        })
      }
    }

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  const handleDragOver = (e) => {
    if (mode !== 'design') return
    const types = e.dataTransfer.types
    if (
      types.includes('application/x-preset-asset') ||
      types.includes('Files') ||
      types.includes('text/plain')
    ) {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'copy'
    }
  }

  const placeAssetFromSrc = (src, name, dropX, dropY) => {
    const img = new Image()
    img.onload = () => {
      const maxW = 400
      const ratio = img.height / img.width
      const w = Math.min(img.width, maxW)
      const h = w * ratio
      onAddElement?.({
        kind: 'image',
        name: name || 'Image',
        src,
        x: Math.max(0, Math.min(pageW - w, dropX - w / 2)),
        y: Math.max(0, Math.min(pageH - h, dropY - h / 2)),
        w,
        h,
        opacity: 1,
        fit: 'contain',
      })
    }
    img.src = src
  }

  const handleDrop = (e) => {
    if (mode !== 'design') return
    e.preventDefault()
    const rect = e.currentTarget.getBoundingClientRect()
    // Canvas is scaled; convert client coords to canvas coords.
    const dropX = (e.clientX - rect.left) / scale
    const dropY = (e.clientY - rect.top) / scale

    const payload = e.dataTransfer.getData('application/x-preset-asset')
    if (payload) {
      try {
        const { src, name } = JSON.parse(payload)
        placeAssetFromSrc(src, name, dropX, dropY)
        return
      } catch {
        /* fall through */
      }
    }
    const files = Array.from(e.dataTransfer.files || []).filter((f) =>
      f.type.startsWith('image/'),
    )
    if (files.length > 0) {
      const f = files[0]
      const reader = new FileReader()
      reader.onload = () => placeAssetFromSrc(String(reader.result), f.name, dropX, dropY)
      reader.readAsDataURL(f)
      return
    }
    const textSrc = e.dataTransfer.getData('text/plain')
    if (textSrc && (textSrc.startsWith('http') || textSrc.startsWith('data:'))) {
      placeAssetFromSrc(textSrc, 'Image', dropX, dropY)
    }
  }

  return (
    <div className="canvas-shell" style={stageStyle}>
      <div
        ref={setMergedRef}
        className={`canvas-page ${mode === 'fill' && censorMode ? 'is-censor-mode' : ''}`}
        style={{
          width: pageW,
          height: pageH,
          transform: `scale(${scale})`,
        }}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget && mode === 'design') onSelect(null)
        }}
      >
        {bg ? (
          <img className="canvas-bg" src={bg} alt="" draggable={false} />
        ) : (
          <div className="canvas-bg canvas-bg-placeholder">
            Importez un fond (image) pour commencer
          </div>
        )}

        {doc.elements.map((el) => (
          <ElementView
            key={el.id}
            el={el}
            mode={mode}
            selected={selectedId === el.id}
            value={values?.[el.id] ?? ''}
            scale={scale}
            onSelect={() => onSelect(el.id)}
            onChange={(patch) => onChange(el.id, patch)}
            onFill={(v) => onFillChange(el.id, v)}
            onFillImages={onFillImages ? (urls) => onFillImages(el.id, urls) : undefined}
          />
        ))}

        {/* Censure (feutre noir) layer: rendered in fill & export modes */}
        {(mode === 'fill' || mode === 'export') &&
        (redactions.length > 0 || (censorMode && mode === 'fill')) ? (
          <div
            className={`censor-layer ${mode === 'fill' && censorMode ? 'is-active' : ''}`}
            onMouseDown={startCensorDrag}
          >
            {redactions.map((r) => (
              <MarkerRedaction
                key={r.id}
                redaction={r}
                censorMode={censorMode}
                isExport={mode === 'export'}
                onRemove={onRemoveRedaction}
              />
            ))}
            {draftRect && draftRect.w >= 3 && draftRect.h >= 3 ? (
              <MarkerRedaction
                redaction={{ id: 'draft', ...draftRect }}
                isPreview
              />
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}

function ElementView({ el, mode, selected, value, onSelect, onChange, onFill, onFillImages, scale = 1 }) {
  const isZone = el.kind === 'zone'
  const isImageZone = el.kind === 'image-zone'
  const isImage = el.kind === 'image'
  const isText = el.kind === 'text'
  const [editing, setEditing] = useState(false)
  const textRef = useRef(null)
  const fitRef = useRef(null)
  const imageZoneInputRef = useRef(null)

  const handlePickedFile = async (f, applySingle) => {
    if (!f) return
    const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '')
    if (isPdf) {
      try {
        const urls = await renderPdfToDataUrls(f)
        if (urls.length > 1 && onFillImages) onFillImages(urls)
        else if (urls.length > 0) applySingle(urls[0])
      } catch (err) {
        console.error('Canvas renderPdfToDataUrls', err)
      }
      return
    }
    const reader = new FileReader()
    reader.onload = () => applySingle(String(reader.result))
    reader.readAsDataURL(f)
  }

  useEffect(() => {
    if (editing && textRef.current) {
      textRef.current.focus()
      textRef.current.select()
    }
  }, [editing])

  // Exit edit mode when the element is deselected.
  useEffect(() => {
    if (!selected) setEditing(false)
  }, [selected])

  // In fill and export modes, the filler may override the designer's font
  // (used for the handwritten signature zones).
  const effectiveFont =
    (mode === 'fill' || mode === 'export') && isZone
      ? valueFont(value) || el.font
      : el.font

  const zoneAsImage = isZone && isImageValue(value)
  const displayedText = isZone && !zoneAsImage ? valueText(value) || '' : isText ? el.text || '' : ''
  const shouldAutoFit =
    (isZone && !zoneAsImage && (mode === 'fill' || mode === 'export')) || (isText && !editing)

  useLayoutEffect(() => {
    if (shouldAutoFit && fitRef.current) {
      fitFontSize(fitRef.current, el.fontSize)
    }
  }, [
    shouldAutoFit,
    displayedText,
    el.fontSize,
    el.w,
    el.h,
    effectiveFont,
    el.bold,
    el.italic,
    el.align,
    mode,
  ])

  useEffect(() => {
    if (!shouldAutoFit || !document.fonts?.ready) return
    let cancelled = false
    document.fonts.ready.then(() => {
      if (!cancelled && fitRef.current) {
        fitFontSize(fitRef.current, el.fontSize)
      }
    })
    return () => {
      cancelled = true
    }
  }, [shouldAutoFit, el.fontSize, effectiveFont, mode])

  const bodyStyle = {
    fontFamily: fontStackOf(effectiveFont),
    ...(shouldAutoFit ? {} : { fontSize: el.fontSize }),
    color: el.color,
    textAlign: el.align || 'left',
    fontWeight: el.bold ? 700 : 400,
    fontStyle: el.italic ? 'italic' : 'normal',
    lineHeight: 1.25,
  }

  const content = (() => {
    if (zoneAsImage && (mode === 'export' || mode === 'fill')) {
      const imgSrc = valueImage(value)
      const filled = imgSrc.length > 0
      const updateImg = (src) => {
        const prevText = valueText(value)
        const prevFont = valueFont(value)
        onFill({
          kind: 'image',
          src,
          text: prevText,
          ...(prevFont ? { font: prevFont } : {}),
        })
      }
      if (mode === 'export') {
        return filled ? (
          <img
            src={imgSrc}
            alt=""
            draggable={false}
            style={{ width: '100%', height: '100%', objectFit: 'contain' }}
          />
        ) : null
      }
      return (
        <div className="image-zone-fill">
          {filled ? (
            <img
              src={imgSrc}
              alt=""
              draggable={false}
              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
            />
          ) : (
            <span className="zone-label">{el.label || 'Image à importer'}</span>
          )}
          <input
            ref={imageZoneInputRef}
            type="file"
            accept="image/*,application/pdf,.pdf"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              handlePickedFile(f, updateImg)
            }}
          />
          <button
            type="button"
            className="image-zone-btn"
            onClick={(e) => {
              e.stopPropagation()
              imageZoneInputRef.current?.click()
            }}
          >
            {filled ? 'Changer' : 'Importer'}
          </button>
          {filled ? (
            <button
              type="button"
              className="image-zone-btn secondary"
              onClick={(e) => {
                e.stopPropagation()
                updateImg('')
              }}
            >
              Retirer
            </button>
          ) : null}
        </div>
      )
    }
    if (mode === 'export' && isZone) {
      // During PDF export, render zones as plain divs so html2canvas gets
      // the same text layout as the rest of the document instead of the
      // textarea's own padding/line-height quirks.
      return (
        <div ref={fitRef} className="zone-export" style={bodyStyle}>
          {valueText(value) || ''}
        </div>
      )
    }
    if (mode === 'fill' && isZone) {
      const text = valueText(value)
      const font = valueFont(value)
      return (
        <textarea
          ref={fitRef}
          className="zone-input"
          style={bodyStyle}
          value={text}
          placeholder={el.label || 'Remplir…'}
          onChange={(e) => {
            const newText = e.target.value
            onFill(font ? { text: newText, font } : newText)
          }}
        />
      )
    }
    if (isImage) {
      return (
        <img
          className="el-image"
          src={el.src}
          alt=""
          draggable={false}
          style={{
            width: '100%',
            height: '100%',
            objectFit: el.fit || 'contain',
            opacity: el.opacity ?? 1,
            pointerEvents: 'none',
          }}
        />
      )
    }
    if (isImageZone) {
      const filled = typeof value === 'string' && value.length > 0
      if (mode === 'export') {
        return filled ? (
          <img
            src={value}
            alt=""
            draggable={false}
            style={{ width: '100%', height: '100%', objectFit: el.fit || 'contain' }}
          />
        ) : null
      }
      if (mode === 'fill') {
        return (
          <div className="image-zone-fill">
            {filled ? (
              <img
                src={value}
                alt=""
                draggable={false}
                style={{ width: '100%', height: '100%', objectFit: el.fit || 'contain' }}
              />
            ) : (
              <span className="zone-label">{el.label || 'Image à importer'}</span>
            )}
            <input
              ref={imageZoneInputRef}
              type="file"
              accept="image/*,application/pdf,.pdf"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                handlePickedFile(f, (src) => onFill(src))
              }}
            />
            <button
              type="button"
              className="image-zone-btn"
              onClick={(e) => {
                e.stopPropagation()
                imageZoneInputRef.current?.click()
              }}
            >
              {filled ? 'Changer' : 'Importer'}
            </button>
            {filled ? (
              <button
                type="button"
                className="image-zone-btn secondary"
                onClick={(e) => {
                  e.stopPropagation()
                  onFill('')
                }}
              >
                Retirer
              </button>
            ) : null}
          </div>
        )
      }
      return (
        <div className="zone-chrome image-zone-chrome">
          <span className="zone-label">{el.label || 'Zone image'}</span>
        </div>
      )
    }
    if (isText) {
      if (editing) {
        return (
          <textarea
            ref={textRef}
            className="text-edit"
            style={bodyStyle}
            value={el.text}
            onChange={(e) => onChange({ text: e.target.value })}
            onBlur={() => setEditing(false)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setEditing(false)
              }
            }}
            onMouseDown={(e) => e.stopPropagation()}
          />
        )
      }
      return (
        <div
          ref={fitRef}
          className="text-body"
          style={bodyStyle}
          onDoubleClick={(e) => {
            e.stopPropagation()
            if (mode === 'design') setEditing(true)
          }}
        >
          {el.text || ' '}
        </div>
      )
    }
    // Zone in design mode: show label
    return (
      <div className="zone-chrome" style={bodyStyle}>
        <span className="zone-label">{el.label || 'Zone à remplir'}</span>
      </div>
    )
  })()

  const disabled = mode === 'fill' || mode === 'export'
  const dragLocked = disabled || editing

  return (
    <Rnd
      className={[
        'rnd-el',
        selected ? 'is-selected' : '',
        isZone ? 'is-zone' : '',
        isImageZone ? 'is-image-zone' : '',
        isImage ? 'is-image' : '',
        isText ? 'is-text' : '',
        editing ? 'is-editing' : '',
        disabled ? 'is-disabled' : '',
      ].join(' ')}
      scale={scale}
      size={{ width: el.w, height: el.h }}
      position={{ x: el.x, y: el.y }}
      bounds="parent"
      disableDragging={dragLocked}
      enableResizing={!dragLocked}
      onDragStop={(_, d) => onChange({ x: d.x, y: d.y })}
      onResizeStop={(_, __, ref, ___, pos) =>
        onChange({
          w: parseFloat(ref.style.width),
          h: parseFloat(ref.style.height),
          x: pos.x,
          y: pos.y,
        })
      }
      onMouseDown={(e) => {
        if (mode === 'design') {
          e.stopPropagation()
          onSelect()
        }
      }}
    >
      {content}
    </Rnd>
  )
}
