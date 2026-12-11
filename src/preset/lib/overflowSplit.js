// Automatic page overflow for tall Pièce body zones.
// If text in a tall body zone (h >= 350) would have to shrink below
// MIN_READABLE_SIZE to fit, this helper splits the text cleanly at a readable
// font size, inserts continuation page(s) right after the current page, and
// moves any bottom footer zones (e.g. Qualité + Signature) to the bottom of
// the last continuation page.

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

/**
 * Checks whether filling `elId` with `rawValue` on `pages` causes an illegible
 * overflow on a tall body zone. If so, splits the text onto one or more new
 * continuation pages and moves footer elements (below the body zone, e.g.
 * Qualité + Signature) to the bottom of the final continuation page.
 *
 * Returns `null` when no split is needed, or `{ pages, values, lastPageIndex }`.
 */
export function reflowOverflowIfNeeded(pages, values, elId, rawValue) {
  if (typeof document === 'undefined' || isImageValue(rawValue)) return null

  const text = valueText(rawValue)
  if (!text || text.length < 40) return null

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

  const fontOverride = valueFont(rawValue)
  const effectiveFont = fontOverride || el.font
  const minSize = Math.min(MIN_READABLE_SIZE, el.fontSize || 16)

  // Only split when the text would have to shrink below MIN_READABLE_SIZE.
  if (measureHeight(text, el, minSize, effectiveFont) <= el.h) {
    return null
  }

  const sourcePage = pages[pageIdx]
  const bodyBottom = el.y + el.h

  // Elements below the body zone (typically Qualité + Signature) will move to
  // the bottom of the final continuation page.
  const footerEls = (sourcePage.elements || []).filter(
    (other) => other.id !== el.id && other.y >= bodyBottom - 12,
  )
  const footerIds = new Set(footerEls.map((f) => f.id))

  // Top emblem / logo (if any) is repeated cleanly at the top of continuation pages.
  const topLogos = (sourcePage.elements || []).filter(
    (other) => other.kind === 'image' && other.y < 100 && other.h <= 140,
  )

  // Once the footer moves off the source page, the source body zone can use
  // the freed vertical space down to the bottom margin.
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

  // If moving the footer freed enough space that everything now fits on the
  // first page at readable size, we still need the footer on a continuation
  // page only if `rest` is non-empty — otherwise keep it simple and don't split.
  if (!firstSplit.rest) {
    return null
  }

  const nextValues = {
    ...values,
    [el.id]: wrapValue(firstSplit.fit, fontOverride),
  }

  // Update the source page: remove footer elements and expand body zone height.
  const updatedSourcePage = {
    ...sourcePage,
    elements: sourcePage.elements
      .filter((other) => !footerIds.has(other.id))
      .map((other) =>
        other.id === el.id ? { ...other, h: expandedFirstH } : other,
      ),
  }

  // Build 1..N continuation pages for the remaining text.
  const contPages = []
  let remaining = firstSplit.rest
  const contTopY = topLogos.length > 0 ? 142 : 78
  const footerTopY =
    footerEls.length > 0
      ? Math.min(...footerEls.map((f) => f.y))
      : 1030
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
        ...el,
        id: contZoneId,
        label: `${el.label || 'Suite'} (suite)`,
        y: contTopY,
        h: contHWithFooter,
      }
      nextValues[contZoneId] = wrapValue(remaining, fontOverride)
      contPages.push({
        id: `p-cont-${uid()}`,
        background: sourcePage.background,
        elements: [...contLogos, contZone, ...footerEls.map((f) => structuredClone(f))],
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
        ...el,
        id: contZoneId,
        label: `${el.label || 'Suite'} (suite)`,
        y: contTopY,
        h: contHFull,
      }
      nextValues[contZoneId] = wrapValue(chunk.fit, fontOverride)
      contPages.push({
        id: `p-cont-${uid()}`,
        background: sourcePage.background,
        elements: [...contLogos, contZone],
      })
      remaining = chunk.rest
      if (!remaining && footerEls.length > 0) {
        // Text filled the full page with no room left for the footer -> add
        // a clean page carrying the moved footer at the bottom.
        contPages.push({
          id: `p-cont-${uid()}`,
          background: sourcePage.background,
          elements: [
            ...topLogos.map((logo) => ({
              ...structuredClone(logo),
              id: `i-cont-${uid()}`,
            })),
            ...footerEls.map((f) => structuredClone(f)),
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
