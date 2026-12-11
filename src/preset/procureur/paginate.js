// Offscreen DOM measurement & auto-pagination for Procureur dossiers.
// Every piece starts on a fresh A4 parchment page; long text automatically
// overflows onto continuation pages, and the prosecutor's signature is placed
// at the bottom of the last page (or on an extra page if there isn't enough room).

export const PROC_PAGE_W = 794
export const PROC_PAGE_H = 1123
export const PROC_PAD_TOP = 152
export const PROC_PAD_BOTTOM = 110
export const PROC_PAD_X = 105
export const PROC_CONTENT_W = PROC_PAGE_W - PROC_PAD_X * 2
export const PROC_CONTENT_H = PROC_PAGE_H - PROC_PAD_TOP - PROC_PAD_BOTTOM

const BODY_FONT = '"EB Garamond", Georgia, serif'
const BODY_FONT_SIZE = 18
const BODY_LINE_HEIGHT = 1.42
const PIECE_HEADER_H = 44
const PIECE_SUBTITLE_LINE_H = 26
const IMAGE_BLOCK_MIN_H = 270
const SIGNATURE_BLOCK_H = 110

let measureBox = null
function getMeasureBox() {
  if (measureBox && document.body.contains(measureBox)) return measureBox
  const el = document.createElement('div')
  el.style.position = 'fixed'
  el.style.left = '-99999px'
  el.style.top = '0'
  el.style.visibility = 'hidden'
  el.style.pointerEvents = 'none'
  el.style.width = `${PROC_CONTENT_W}px`
  el.style.fontFamily = BODY_FONT
  el.style.fontSize = `${BODY_FONT_SIZE}px`
  el.style.lineHeight = String(BODY_LINE_HEIGHT)
  el.style.whiteSpace = 'pre-wrap'
  el.style.overflowWrap = 'break-word'
  el.style.boxSizing = 'border-box'
  document.body.appendChild(el)
  measureBox = el
  return el
}

function measureTextHeight(text, fontSize = BODY_FONT_SIZE) {
  if (!text) return 0
  const box = getMeasureBox()
  box.style.fontSize = `${fontSize}px`
  box.textContent = text
  return box.scrollHeight
}

function measureSubtitleHeight(title) {
  if (!title || !title.trim()) return 0
  const box = getMeasureBox()
  box.style.fontSize = '17px'
  box.style.fontWeight = '600'
  box.textContent = title.trim()
  const h = box.scrollHeight + 12
  box.style.fontWeight = '400'
  box.style.fontSize = `${BODY_FONT_SIZE}px`
  return Math.max(PIECE_SUBTITLE_LINE_H, h)
}

// Splits a single paragraph (no newlines) into a prefix that fits within
// `maxHeight` and the remaining tail. Uses binary search over words for speed.
function splitParagraphToFit(paragraph, maxHeight) {
  if (measureTextHeight(paragraph) <= maxHeight) {
    return { fit: paragraph, rest: '' }
  }
  const tokens = paragraph.split(/(\s+)/)
  let lo = 1
  let hi = tokens.length
  let best = 0

  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2)
    const candidate = tokens.slice(0, mid).join('').trimEnd()
    if (!candidate) {
      lo = mid + 1
      continue
    }
    if (measureTextHeight(candidate) <= maxHeight) {
      best = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }

  if (best === 0) {
    // Even the first word doesn't fit on the current line/height; force at least
    // one word so pagination always makes forward progress.
    const firstNonEmpty = tokens.findIndex((t) => t.trim().length > 0)
    const cut = firstNonEmpty >= 0 ? firstNonEmpty + 1 : 1
    return {
      fit: tokens.slice(0, cut).join('').trimEnd(),
      rest: tokens.slice(cut).join('').trimStart(),
    }
  }

  return {
    fit: tokens.slice(0, best).join('').trimEnd(),
    rest: tokens.slice(best).join('').trimStart(),
  }
}

// Paginates a single piece's text + optional image across 1..N pages.
// Every piece always starts on its own fresh page.
function paginatePiece(piece, pieceNumber) {
  const subtitle = (piece.title || '').trim()
  const headerCost = PIECE_HEADER_H + measureSubtitleHeight(subtitle)

  // If the piece is switched to Image mode, dedicate the page to the imported image.
  if (piece.mode === 'image') {
    return [
      {
        kind: 'piece',
        pieceId: piece.id,
        pieceNumber,
        isContinuation: false,
        title: subtitle,
        text: '',
        image: piece.image || '',
        imageCaption: piece.imageCaption || '',
        imageMaxH: Math.max(240, PROC_CONTENT_H - headerCost - 44),
        remainingH: 0,
        hasSignature: false,
      },
    ]
  }

  const pages = []
  const rawText = (piece.text || '').replace(/\r\n/g, '\n')
  const paragraphs = rawText.length > 0 ? rawText.split('\n') : []

  let isFirstPageOfPiece = true
  let currentChunks = []
  let maxH = PROC_CONTENT_H - headerCost

  const flushPage = () => {
    const text = currentChunks.join('\n')
    const usedTextH = text ? measureTextHeight(text) : 0
    const usedH = (isFirstPageOfPiece ? headerCost : 0) + usedTextH
    pages.push({
      kind: 'piece',
      pieceId: piece.id,
      pieceNumber,
      isContinuation: !isFirstPageOfPiece,
      title: isFirstPageOfPiece ? subtitle : '',
      text,
      image: '',
      imageCaption: '',
      remainingH: Math.max(0, PROC_CONTENT_H - usedH),
      hasSignature: false,
    })
    isFirstPageOfPiece = false
    currentChunks = []
    maxH = PROC_CONTENT_H
  }

  for (let i = 0; i < paragraphs.length; i++) {
    let para = paragraphs[i]
    while (true) {
      const candidate =
        currentChunks.length > 0 ? `${currentChunks.join('\n')}\n${para}` : para
      if (measureTextHeight(candidate) <= maxH) {
        currentChunks.push(para)
        break
      }

      // Compute remaining height on the current page.
      const currentText = currentChunks.join('\n')
      const usedH = currentText ? measureTextHeight(currentText) : 0
      const availH = maxH - usedH - (currentChunks.length > 0 ? 6 : 0)

      if (availH < BODY_FONT_SIZE * BODY_LINE_HEIGHT * 1.5 && currentChunks.length > 0) {
        flushPage()
        continue
      }

      const { fit, rest } = splitParagraphToFit(para, Math.max(BODY_FONT_SIZE * 2, availH))
      if (fit) currentChunks.push(fit)
      flushPage()
      if (!rest) break
      para = rest
    }
  }

  // Ensure at least one page exists for the piece (even if text is empty).
  if (currentChunks.length > 0 || pages.length === 0) {
    flushPage()
  }

  // Place optional proof image on the last page of this piece if enough vertical
  // room remains; otherwise add a continuation page for the image.
  if (piece.image) {
    const last = pages[pages.length - 1]
    if (last.remainingH >= IMAGE_BLOCK_MIN_H) {
      last.image = piece.image
      last.imageCaption = piece.imageCaption || ''
      last.imageMaxH = Math.max(180, last.remainingH - 36)
      last.remainingH = 0
    } else {
      pages.push({
        kind: 'piece',
        pieceId: piece.id,
        pieceNumber,
        isContinuation: true,
        title: '',
        text: '',
        image: piece.image,
        imageCaption: piece.imageCaption || '',
        imageMaxH: PROC_CONTENT_H - 60,
        remainingH: 0,
        hasSignature: false,
      })
    }
  }

  return pages
}

export function paginateDossier(dossier) {
  if (typeof document === 'undefined') {
    return [{ kind: 'cover', hasSignature: false }]
  }

  const pages = [{ kind: 'cover', hasSignature: false }]
  const pieces = Array.isArray(dossier.pieces) ? dossier.pieces : []

  pieces.forEach((piece, idx) => {
    pages.push(...paginatePiece(piece, idx + 1))
  })

  const hasSig = Boolean(
    (dossier.prosecutorTitle || '').trim() || (dossier.signatureText || '').trim(),
  )

  if (hasSig) {
    const last = pages[pages.length - 1]
    if (last.kind === 'cover') {
      last.hasSignature = true
    } else if (last.image && last.imageMaxH && last.imageMaxH > 280) {
      // Reserve space below the image for the signature on the same page.
      last.imageMaxH = Math.max(180, last.imageMaxH - SIGNATURE_BLOCK_H)
      last.hasSignature = true
    } else if (last.remainingH >= SIGNATURE_BLOCK_H) {
      last.hasSignature = true
    } else {
      pages.push({
        kind: 'signature',
        hasSignature: true,
      })
    }
  }

  return pages
}
