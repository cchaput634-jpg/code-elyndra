// Automatic page overflow & collapse for tall Pièce body zones.
// - If text in a tall body zone (h >= 350) would have to shrink below
//   MIN_READABLE_SIZE to fit, this helper splits the text cleanly at a readable
//   font size, inserts continuation page(s) right after the current page, and
//   moves any bottom footer zones (e.g. Qualité + Signature) to the bottom of
//   the last continuation page.
// - When text is later deleted so it fits back on the original page (or a
//   continuation page becomes empty), continuation page(s) are automatically
//   removed and the footer zones are moved back to the bottom of the page.

import { fontStackOf } from './constants.js'
import { isImageValue, uid, valueFont, valueText } from './presets.js'

const MIN_READABLE_SIZE = 12.5
const BODY_MIN_HEIGHT = 350

let measureNode = null
function getMeasureNode() {
  if (measureNode && document.body.contains(measureNode)) return measureNode
  const div = document.createElement('div')
  div.style.position = 'fixed'
  div.style.left = '-99999px'
  div.style.top = '0'
  div.style.visibility = 'hidden'
  div.style.pointerEvents = 'none'
  div.style.padding = '4px'
  div.style.boxSizing = 'border-box'
  div.style.lineHeight = '1.25'
  div.style.whiteSpace = 'pre-wrap'
  div.style.overflowWrap = 'break-word'
  document.body.appendChild(div)
  measureNode = div
  return div
}

function measureHeight(text, el, fontSize, fontId) {
  if (!text) return 0
  const node = getMeasureNode()
  node.style.width = `${el.w}px`
  node.style.fontFamily = fontStackOf(fontId || el.font)
  node.style.fontSize = `${fontSize}px`
  node.style.fontWeight = el.bold ? '700' : '400'
  node.style.fontStyle = el.italic ? 'italic' : 'normal'
  node.textContent = text
  return node.scrollHeight
}

function splitTextToFit(text, el, maxH, fontSize, fontId) {
  if (measureHeight(text, el, fontSize, fontId) <= maxH) {
    return { fit: text, rest: '' }
  }

  // Tokenize preserving whitespace and newlines so formatting stays intact.
  const tokens = text.split(/(\s+)/)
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
    if (measureHeight(candidate, el, fontSize, fontId) <= maxH) {
      best = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }

  if (best === 0) {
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

function wrapValue(text, font) {
  return font ? { text, font } : text
}

// Finds the overflow chain (root page + all immediately following continuation
// pages) containing `pageIdx`, if any.
function findChain(pages, pageIdx) {
  const page = pages[pageIdx]
  if (!page) return null
  const rootId = page.continuationOf || page.id
  const rootIdx = pages.findIndex((p) => p.id === rootId)
  if (rootIdx < 0) return null

  const contIndices = []
  for (let i = rootIdx + 1; i < pages.length; i++) {
    if (pages[i].continuationOf === rootId) contIndices.push(i)
    else break
  }
  if (contIndices.length === 0) return null
  return { rootId, rootIdx, contIndices }
}

function stripMovedMeta(el) {
  const { _movedFromPage: _m, ...rest } = el
  return rest
}

function stripOrigHeight(el) {
  const { _origH: _h, ...rest } = el
  return rest
}

/**
 * Checks whether editing `elId` with `rawValue` on `pages` should:
 * 1. Collapse an existing overflow chain back into 1 page (or drop an empty
 *    continuation page) when text was deleted, OR
 * 2. Expand onto continuation page(s) and move footer elements (e.g. Qualité +
 *    Signature) to the bottom of the final continuation page when text overflows
 *    past MIN_READABLE_SIZE.
 *
 * Returns `null` when no structural page change is needed, or
 * `{ pages, values, lastPageIndex }`.
 */
export function reflowOverflowIfNeeded(pages, values, elId, rawValue) {
  if (typeof document === 'undefined' || isImageValue(rawValue)) return null

  // Find the page and element being edited.
  let pageIdx = -1
  let el = null
  for (let i = 0; i < pages.length; i++) {
    const found = (pages[i].elements || []).find((e) => e.id === elId)
    if (found) {
      pageIdx = i
      el = found
      break
    }
  }
  if (pageIdx < 0 || !el || el.kind !== 'zone' || (el.h || 0) < BODY_MIN_HEIGHT) {
    return null
  }

  const text = valueText(rawValue)
  const fontOverride = valueFont(rawValue)
  const effectiveFont = fontOverride || el.font
  const minSize = Math.min(MIN_READABLE_SIZE, el.fontSize || 16)

  // --- 1. Check if this page belongs to an existing overflow chain and can collapse ---
  const chain = findChain(pages, pageIdx)
  if (chain) {
    const { rootId, rootIdx, contIndices } = chain
    const rootPage = pages[rootIdx]
    const rootBodyZone = (rootPage.elements || []).find(
      (e) => e.kind === 'zone' && (e._origH || e.h >= BODY_MIN_HEIGHT),
    )

    if (rootBodyZone) {
      const updatedValues = { ...values, [elId]: rawValue }
      const chainZones = [rootBodyZone]
      const movedFooterEls = []

      for (const ci of contIndices) {
        const cp = pages[ci]
        for (const item of cp.elements || []) {
          if (item._movedFromPage === rootId) {
            movedFooterEls.push(item)
          } else if (item.kind === 'zone' && item.id === cp.contZoneId) {
            chainZones.push(item)
          }
        }
      }

      const parts = chainZones
        .map((z) => valueText(updatedValues[z.id]).trim())
        .filter(Boolean)
      const combinedText = parts.join(' ')
      const origH = rootBodyZone._origH || rootBodyZone.h

      // Case A: Everything fits back on the original single page at readable size!
      if (
        measureHeight(combinedText, rootBodyZone, minSize, effectiveFont) <= origH
      ) {
        const restoredBody = {
          ...stripOrigHeight(rootBodyZone),
          h: origH,
        }
        const restoredRoot = {
          ...rootPage,
          elements: [
            ...rootPage.elements.map((item) =>
              item.id === rootBodyZone.id ? restoredBody : item,
            ),
            ...movedFooterEls.map(stripMovedMeta),
          ],
        }
        const nextValues = { ...updatedValues }
        for (const z of chainZones.slice(1)) {
          delete nextValues[z.id]
        }
        nextValues[rootBodyZone.id] = wrapValue(
          combinedText,
          valueFont(updatedValues[rootBodyZone.id]) || fontOverride,
        )

        const contSet = new Set(contIndices)
        const nextPages = pages
          .map((p, idx) => (idx === rootIdx ? restoredRoot : p))
          .filter((_, idx) => !contSet.has(idx))

        return {
          pages: nextPages,
          values: nextValues,
          lastPageIndex: rootIdx,
        }
      }

      // Case B: The user cleared all text on a continuation page -> drop that empty page
      // and move any footer elements on it back to the previous page in the chain.
      if (pages[pageIdx].continuationOf === rootId && !text.trim()) {
        const curPage = pages[pageIdx]
        const curFooter = (curPage.elements || []).filter(
          (item) => item._movedFromPage === rootId,
        )
        const prevIdx = pageIdx - 1
        const prevPage = pages[prevIdx]
        const prevBody = (prevPage.elements || []).find(
          (item) =>
            item.kind === 'zone' &&
            (item.id === prevPage.contZoneId || item.id === rootBodyZone.id),
        )

        const footerTopY =
          curFooter.length > 0
            ? Math.min(...curFooter.map((f) => f.y))
            : 1030

        const updatedPrevPage =
          curFooter.length > 0
            ? {
                ...prevPage,
                elements: [
                  ...prevPage.elements.map((item) =>
                    prevBody && item.id === prevBody.id
                      ? {
                          ...item,
                          h: Math.min(
                            item.h,
                            Math.max(BODY_MIN_HEIGHT, footerTopY - item.y - 18),
                          ),
                        }
                      : item,
                  ),
                  ...curFooter.map((f) =>
                    prevIdx === rootIdx ? stripMovedMeta(f) : structuredClone(f),
                  ),
                ],
              }
            : prevPage

        const nextValues = { ...updatedValues }
        delete nextValues[el.id]

        const nextPages = pages
          .map((p, idx) => (idx === prevIdx ? updatedPrevPage : p))
          .filter((_, idx) => idx !== pageIdx)

        return {
          pages: nextPages,
          values: nextValues,
          lastPageIndex: prevIdx,
        }
      }
    }
  }

  // --- 2. Expand onto continuation page(s) when text overflows legibility ---
  if (!text || text.length < 40) return null
  if (measureHeight(text, el, minSize, effectiveFont) <= el.h) {
    return null
  }

  const sourcePage = pages[pageIdx]
  const rootId = sourcePage.continuationOf || sourcePage.id
  const bodyBottom = el.y + el.h

  // Elements below the body zone (typically Qualité + Signature) move to the
  // bottom of the final continuation page.
  const footerEls = (sourcePage.elements || []).filter(
    (other) => other.id !== el.id && other.y >= bodyBottom - 12,
  )
  const footerIds = new Set(footerEls.map((f) => f.id))
  const taggedFooterEls = footerEls.map((f) => ({
    ...structuredClone(f),
    _movedFromPage: f._movedFromPage || rootId,
  }))

  // Top emblem / logo (if any) is repeated cleanly at the top of continuation pages.
  const topLogos = (sourcePage.elements || []).filter(
    (other) => other.kind === 'image' && other.y < 100 && other.h <= 140,
  )

  const maxFooterY =
    footerEls.length > 0
      ? Math.max(...footerEls.map((f) => f.y + f.h))
      : bodyBottom
  const expandedFirstH =
    footerEls.length > 0 ? Math.max(el.h, maxFooterY - el.y) : el.h

  const splitFontSize = Math.max(minSize, Math.min(el.fontSize || 16, 15))
  const firstSplit = splitTextToFit(
    text,
    el,
    expandedFirstH,
    splitFontSize,
    effectiveFont,
  )

  if (!firstSplit.rest) {
    return null
  }

  const nextValues = {
    ...values,
    [el.id]: wrapValue(firstSplit.fit, fontOverride),
  }

  const updatedSourcePage = {
    ...sourcePage,
    elements: sourcePage.elements
      .filter((other) => !footerIds.has(other.id))
      .map((other) =>
        other.id === el.id
          ? { ...other, _origH: other._origH || other.h, h: expandedFirstH }
          : other,
      ),
  }

  const contPages = []
  let remaining = firstSplit.rest
  const contTopY = topLogos.length > 0 ? 142 : 78
  const footerTopY =
    footerEls.length > 0 ? Math.min(...footerEls.map((f) => f.y)) : 1030
  const contHWithFooter = Math.max(400, footerTopY - contTopY - 18)
  const contHFull = Math.max(contHWithFooter, maxFooterY - contTopY)

  let safety = 0
  while (remaining && safety < 15) {
    safety++
    const fitsWithFooter =
      measureHeight(remaining, el, minSize, effectiveFont) <= contHWithFooter

    const contZoneId = `z-cont-${uid()}`
    const contLogos = topLogos.map((logo) => ({
      ...structuredClone(logo),
      id: `i-cont-${uid()}`,
    }))

    if (fitsWithFooter) {
      const contZone = {
        ...stripOrigHeight(el),
        id: contZoneId,
        label: `${(el.label || 'Suite').replace(/\s*\(suite\)$/i, '')} (suite)`,
        y: contTopY,
        h: contHWithFooter,
      }
      nextValues[contZoneId] = wrapValue(remaining, fontOverride)
      contPages.push({
        id: `p-cont-${uid()}`,
        continuationOf: rootId,
        contZoneId,
        background: sourcePage.background,
        elements: [...contLogos, contZone, ...taggedFooterEls.map((f) => structuredClone(f))],
      })
      remaining = ''
    } else {
      const chunk = splitTextToFit(
        remaining,
        el,
        contHFull,
        splitFontSize,
        effectiveFont,
      )
      const contZone = {
        ...stripOrigHeight(el),
        id: contZoneId,
        label: `${(el.label || 'Suite').replace(/\s*\(suite\)$/i, '')} (suite)`,
        y: contTopY,
        h: contHFull,
      }
      nextValues[contZoneId] = wrapValue(chunk.fit, fontOverride)
      contPages.push({
        id: `p-cont-${uid()}`,
        continuationOf: rootId,
        contZoneId,
        background: sourcePage.background,
        elements: [...contLogos, contZone],
      })
      remaining = chunk.rest
      if (!remaining && taggedFooterEls.length > 0) {
        contPages.push({
          id: `p-cont-${uid()}`,
          continuationOf: rootId,
          background: sourcePage.background,
          elements: [
            ...topLogos.map((logo) => ({
              ...structuredClone(logo),
              id: `i-cont-${uid()}`,
            })),
            ...taggedFooterEls.map((f) => structuredClone(f)),
          ],
        })
      }
    }
  }

  const nextPages = [
    ...pages.slice(0, pageIdx),
    updatedSourcePage,
    ...contPages,
    ...pages.slice(pageIdx + 1),
  ]

  return {
    pages: nextPages,
    values: nextValues,
    lastPageIndex: pageIdx + contPages.length,
  }
}

/**
 * Places 1..N images (e.g. rendered pages of a multi-page PDF) into `elId`.
 * - Page 1 goes into `elId` on its page.
 * - Pages 2..N automatically create continuation pages right after, reusing top
 *   logos and moving any bottom footer elements (e.g. Qualité + Signature) to
 *   the bottom of the last continuation page.
 * Returns `{ pages, values, lastPageIndex }` or `null` if element not found.
 */
export function applyMultiPageImages(pages, values, elId, imageDataUrls) {
  const urls = Array.isArray(imageDataUrls) ? imageDataUrls.filter(Boolean) : []
  if (urls.length === 0) return null

  let pageIdx = -1
  let el = null
  for (let i = 0; i < pages.length; i++) {
    const found = (pages[i].elements || []).find((e) => e.id === elId)
    if (found) {
      pageIdx = i
      el = found
      break
    }
  }
  if (pageIdx < 0 || !el || (el.kind !== 'zone' && el.kind !== 'image-zone')) {
    return null
  }

  const makeVal = (src, prevVal) => {
    if (el.kind === 'image-zone') return src
    const prevText = valueText(prevVal)
    const prevFont = valueFont(prevVal)
    return { kind: 'image', src, text: prevText, ...(prevFont ? { font: prevFont } : {}) }
  }

  // If this page is the root of an existing continuation chain, clean up old
  // continuation pages and restore any moved footer elements first.
  const basePage = pages[pageIdx]
  const rootId = basePage.continuationOf || basePage.id
  let workingPages = pages
  let workingValues = { ...values }

  const existingChain = findChain(pages, pageIdx)
  if (existingChain && existingChain.rootIdx === pageIdx) {
    const { contIndices } = existingChain
    const restoredFooters = []
    for (const ci of contIndices) {
      const cp = pages[ci]
      if (cp.contZoneId) delete workingValues[cp.contZoneId]
      for (const item of cp.elements || []) {
        if (item._movedFromPage === rootId) restoredFooters.push(stripMovedMeta(item))
      }
    }
    const cleanedRoot = {
      ...basePage,
      elements: [
        ...(basePage.elements || []).map((item) =>
          item.id === el.id && item._origH
            ? stripOrigHeight({ ...item, h: item._origH })
            : item,
        ),
        ...restoredFooters,
      ],
    }
    const contSet = new Set(contIndices)
    workingPages = pages
      .map((p, idx) => (idx === pageIdx ? cleanedRoot : p))
      .filter((_, idx) => !contSet.has(idx))
  }

  const sourcePage = workingPages[pageIdx]
  const sourceEl = (sourcePage.elements || []).find((e) => e.id === el.id) || el

  // Single image: just fill the target zone without adding continuation pages.
  if (urls.length === 1) {
    workingValues[sourceEl.id] = makeVal(urls[0], workingValues[sourceEl.id])
    return {
      pages: workingPages,
      values: workingValues,
      lastPageIndex: pageIdx,
    }
  }

  // Multi-page PDF: place page 1 on sourcePage and pages 2..N on continuation pages.
  const bodyBottom = sourceEl.y + sourceEl.h
  const footerEls = (sourcePage.elements || []).filter(
    (other) => other.id !== sourceEl.id && other.y >= bodyBottom - 10,
  )
  const footerIds = new Set(footerEls.map((f) => f.id))
  const taggedFooterEls = footerEls.map((f) => ({
    ...structuredClone(f),
    _movedFromPage: rootId,
  }))

  const topLogos = (sourcePage.elements || []).filter(
    (other) => other.kind === 'image' && other.y < 140,
  )

  const maxFooterY =
    footerEls.length > 0
      ? Math.max(...footerEls.map((f) => f.y + f.h))
      : bodyBottom
  const expandedFirstH =
    footerEls.length > 0 ? Math.max(sourceEl.h, maxFooterY - sourceEl.y) : sourceEl.h

  const updatedSourcePage = {
    ...sourcePage,
    elements: (sourcePage.elements || [])
      .filter((other) => !footerIds.has(other.id))
      .map((other) =>
        other.id === sourceEl.id
          ? { ...other, _origH: other._origH || other.h, h: expandedFirstH }
          : other,
      ),
  }

  workingValues[sourceEl.id] = makeVal(urls[0], workingValues[sourceEl.id])

  const contTopY = topLogos.length > 0 ? 142 : 78
  const footerTopY =
    footerEls.length > 0 ? Math.min(...footerEls.map((f) => f.y)) : 1030
  const contHWithFooter = Math.max(400, footerTopY - contTopY - 18)
  const contHFull = Math.max(contHWithFooter, maxFooterY - contTopY)

  const contPages = []
  for (let i = 1; i < urls.length; i++) {
    const isLast = i === urls.length - 1
    const contZoneId = `${sourceEl.kind === 'image-zone' ? 'iz' : 'z'}-cont-${uid()}`
    const contLogos = topLogos.map((logo) => ({
      ...structuredClone(logo),
      id: `i-cont-${uid()}`,
    }))
    const baseLabel = (sourceEl.label || 'Suite').replace(/\s*\(suite.*?\)$/i, '')
    const contZone = {
      ...stripOrigHeight(sourceEl),
      id: contZoneId,
      label: `${baseLabel} (suite ${i + 1}/${urls.length})`,
      y: contTopY,
      h: isLast && taggedFooterEls.length > 0 ? contHWithFooter : contHFull,
    }
    workingValues[contZoneId] = makeVal(urls[i], '')
    contPages.push({
      id: `p-cont-${uid()}`,
      continuationOf: rootId,
      contZoneId,
      background: sourcePage.background,
      elements: isLast
        ? [...contLogos, contZone, ...taggedFooterEls.map((f) => structuredClone(f))]
        : [...contLogos, contZone],
    })
  }

  const nextPages = [
    ...workingPages.slice(0, pageIdx),
    updatedSourcePage,
    ...contPages,
    ...workingPages.slice(pageIdx + 1),
  ]

  return {
    pages: nextPages,
    values: workingValues,
    lastPageIndex: pageIdx + contPages.length,
  }
}
