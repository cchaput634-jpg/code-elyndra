// Seed script: inserts a landscape "Certificat de mariage" preset into
// Supabase. Pretty certificate meant to be displayed by the couple, in
// addition to the simple portrait "Contrat de mariage".
// Run with: node scripts/seed-certificat-mariage.mjs
// Re-runnable: upserts by id.

const SUPABASE_URL = 'https://cnvturhfhcjfxnblzdrw.supabase.co'
const SUPABASE_KEY = 'sb_publishable_oiZmmtVo_eHXTcwb1VsKQQ_Y0T6YaTg'

const INK = '#2a1d08'
const INK_SOFT = '#4a3514'
const GOLD = '#a97b2b'

const ASSETS_BASE =
  'https://cnvturhfhcjfxnblzdrw.supabase.co/storage/v1/object/public/elyndra/'
const SEPARATOR_SVG = `${ASSETS_BASE}assets/user-oxkjsdt6.svg+xml`
const BALANCE_PNG = '/asset-balance-justice.png'
const ALLIANCES_PNG = '/asset-alliances.png'

// Landscape canvas (A4 landscape at 96 dpi).
const PAGE_W = 1123
const PAGE_H = 794

// A gold filigree corner ornament; mirrored by CSS-style transforms when
// placed in the other three corners.
function filigreeSvg(flipH = false, flipV = false) {
  const sx = flipH ? -1 : 1
  const sy = flipV ? -1 : 1
  const tx = flipH ? 180 : 0
  const ty = flipV ? 180 : 0
  const inner = `
    <g transform="translate(${tx} ${ty}) scale(${sx} ${sy})">
      <path d="M 14 14 L 170 14" stroke="url(#gg)" stroke-width="2.5" fill="none"/>
      <path d="M 14 14 L 14 170" stroke="url(#gg)" stroke-width="2.5" fill="none"/>
      <path d="M 24 24 Q 90 20 120 50 Q 150 80 160 150" stroke="url(#gg)" stroke-width="2" fill="none"/>
      <path d="M 24 24 Q 20 90 50 120 Q 80 150 150 160" stroke="url(#gg)" stroke-width="2" fill="none"/>
      <path d="M 44 44 Q 72 42 86 60 Q 100 80 110 110" stroke="url(#gg)" stroke-width="1.5" fill="none" opacity="0.8"/>
      <path d="M 44 44 Q 42 72 60 86 Q 80 100 110 110" stroke="url(#gg)" stroke-width="1.5" fill="none" opacity="0.8"/>
      <circle cx="120" cy="50" r="3.5" fill="url(#gg)"/>
      <circle cx="50" cy="120" r="3.5" fill="url(#gg)"/>
      <circle cx="86" cy="60" r="2.5" fill="url(#gg)"/>
      <circle cx="60" cy="86" r="2.5" fill="url(#gg)"/>
      <path d="M 14 14 Q 30 30 48 32 Q 66 34 74 26" stroke="url(#gg)" stroke-width="1.5" fill="none"/>
      <path d="M 14 14 Q 30 30 32 48 Q 34 66 26 74" stroke="url(#gg)" stroke-width="1.5" fill="none"/>
    </g>`
  return encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">
      <defs>
        <linearGradient id="gg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#e0b55a"/>
          <stop offset="0.6" stop-color="#a97b2b"/>
          <stop offset="1" stop-color="#6b4a16"/>
        </linearGradient>
      </defs>
      ${inner}
    </svg>`,
  )
}

const CORNER_TL = `data:image/svg+xml,${filigreeSvg(false, false)}`
const CORNER_TR = `data:image/svg+xml,${filigreeSvg(true, false)}`
const CORNER_BL = `data:image/svg+xml,${filigreeSvg(false, true)}`
const CORNER_BR = `data:image/svg+xml,${filigreeSvg(true, true)}`

let seq = 0
const id = (prefix) => `${prefix}-${(seq++).toString(36)}`

function text(opts) {
  return {
    id: id('t'),
    kind: 'text',
    font: 'eb-garamond',
    fontSize: 15,
    color: INK,
    align: 'left',
    bold: false,
    italic: false,
    ...opts,
  }
}

function zone(opts) {
  return {
    id: id('z'),
    kind: 'zone',
    font: 'eb-garamond',
    fontSize: 15,
    color: INK,
    align: 'left',
    ...opts,
  }
}

function image(opts) {
  return {
    id: id('i'),
    kind: 'image',
    opacity: 1,
    fit: 'contain',
    ...opts,
  }
}

function sep({ y, w = 300 }) {
  const h = Math.round(w / 12.5)
  return image({
    src: SEPARATOR_SVG,
    x: Math.round((PAGE_W - w) / 2),
    y,
    w,
    h,
    opacity: 0.9,
  })
}

// Thin double gold border as a data URL so it tiles over the sheet.
function borderSvg() {
  return encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PAGE_W} ${PAGE_H}" preserveAspectRatio="none">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#e0b55a"/>
          <stop offset="0.5" stop-color="#a97b2b"/>
          <stop offset="1" stop-color="#6b4a16"/>
        </linearGradient>
      </defs>
      <rect x="24" y="24" width="${PAGE_W - 48}" height="${PAGE_H - 48}"
            fill="none" stroke="url(#bg)" stroke-width="3"/>
      <rect x="32" y="32" width="${PAGE_W - 64}" height="${PAGE_H - 64}"
            fill="none" stroke="url(#bg)" stroke-width="1" opacity="0.6"/>
    </svg>`,
  )
}
const BORDER_URL = `data:image/svg+xml,${borderSvg()}`

function buildDoc() {
  seq = 0
  const CORNER = 170

  const elements = [
    // Decorative double gold border all around the sheet
    image({ src: BORDER_URL, x: 0, y: 0, w: PAGE_W, h: PAGE_H, opacity: 0.85 }),

    // Four gold corner filigrees
    image({ src: CORNER_TL, x: 24, y: 24, w: CORNER, h: CORNER, opacity: 0.9 }),
    image({ src: CORNER_TR, x: PAGE_W - CORNER - 24, y: 24, w: CORNER, h: CORNER, opacity: 0.9 }),
    image({ src: CORNER_BL, x: 24, y: PAGE_H - CORNER - 24, w: CORNER, h: CORNER, opacity: 0.9 }),
    image({ src: CORNER_BR, x: PAGE_W - CORNER - 24, y: PAGE_H - CORNER - 24, w: CORNER, h: CORNER, opacity: 0.9 }),

    // Mid-edge flourishes (small separators, decorative)
    image({ src: SEPARATOR_SVG, x: PAGE_W / 2 - 110, y: 36, w: 220, h: 18, opacity: 0.75 }),
    image({ src: SEPARATOR_SVG, x: PAGE_W / 2 - 110, y: PAGE_H - 54, w: 220, h: 18, opacity: 0.75 }),
    // Mid left/right small flourishes (rotated separators)
    image({ src: SEPARATOR_SVG, x: 40, y: PAGE_H / 2 - 8, w: 90, h: 16, opacity: 0.55 }),
    image({ src: SEPARATOR_SVG, x: PAGE_W - 130, y: PAGE_H / 2 - 8, w: 90, h: 16, opacity: 0.55 }),

    // Decorative balance at the top centre (small, above the title)
    image({ src: BALANCE_PNG, x: PAGE_W / 2 - 22, y: 32, w: 44, h: 38, opacity: 0.55 }),

    // Small Elyndra cartouche just under that balance (static)
    text({
      text: '— Elyndra —',
      x: 0, y: 74, w: PAGE_W, h: 22,
      font: 'cinzel', fontSize: 13, bold: true, align: 'center',
      color: GOLD,
    }),

    // Main title
    text({
      text: 'Certificat de Mariage',
      x: 60, y: 90, w: PAGE_W - 120, h: 110,
      font: 'great-vibes', fontSize: 86, align: 'center',
      color: INK,
    }),

    sep({ y: 200 }),

    // Attestation intro
    text({
      text: "Par la présente, il est attesté qu’en ce jour,",
      x: 100, y: 240, w: PAGE_W - 200, h: 26,
      fontSize: 17, align: 'center', italic: true,
    }),

    // Date zone
    zone({
      label: 'Date du mariage (ex. le 20 octobre 1996)',
      x: 200, y: 268, w: PAGE_W - 400, h: 32,
      font: 'cormorant', fontSize: 20, italic: true, align: 'center',
    }),

    // Spouse 1 name
    zone({
      label: 'Nom complet — Époux 1',
      x: 90, y: 330, w: 340, h: 66,
      font: 'great-vibes', fontSize: 52, align: 'center',
      color: INK,
    }),

    // Wedding rings (user-supplied PNG, gold with highlights)
    image({
      src: ALLIANCES_PNG,
      x: 436, y: 300, w: 250, h: 170,
      opacity: 1,
    }),

    // Spouse 2 name
    zone({
      label: 'Nom complet — Époux 2',
      x: PAGE_W - 90 - 340, y: 330, w: 340, h: 66,
      font: 'great-vibes', fontSize: 52, align: 'center',
      color: INK,
    }),

    // Union declaration
    text({
      text:
        "se sont unis par les liens du mariage devant le tribunal d’Elyndra, s’engageant l’un envers l’autre à partager leur vie, à se soutenir, et à construire ensemble leur avenir au sein d’Elyndra.",
      x: 140, y: 450, w: PAGE_W - 280, h: 70,
      fontSize: 16, align: 'center',
    }),

    sep({ y: 540, w: 220 }),

    // Three signature slots at the bottom
    //   Signature Époux 1   |   Juge d'Elyndra   |   Signature Époux 2
    text({
      text: 'Époux 1',
      x: 120, y: 700, w: 240, h: 20,
      font: 'cinzel', fontSize: 12, bold: true, align: 'center',
      color: GOLD,
    }),
    zone({
      label: 'Signature Époux 1 (manuscrite)',
      x: 120, y: 630, w: 240, h: 64,
      font: 'belle-aurore', fontSize: 34, align: 'center',
    }),
    text({
      text: '───────────────────',
      x: 120, y: 694, w: 240, h: 8,
      fontSize: 11, align: 'center', color: INK_SOFT,
    }),

    text({
      text: "Juge d’Elyndra",
      x: (PAGE_W - 240) / 2, y: 700, w: 240, h: 20,
      font: 'cinzel', fontSize: 12, bold: true, align: 'center',
      color: GOLD,
    }),
    zone({
      label: 'Signature du juge (manuscrite)',
      x: (PAGE_W - 240) / 2, y: 630, w: 240, h: 64,
      font: 'belle-aurore', fontSize: 34, align: 'center',
    }),
    text({
      text: '───────────────────',
      x: (PAGE_W - 240) / 2, y: 694, w: 240, h: 8,
      fontSize: 11, align: 'center', color: INK_SOFT,
    }),

    text({
      text: 'Époux 2',
      x: PAGE_W - 120 - 240, y: 700, w: 240, h: 20,
      font: 'cinzel', fontSize: 12, bold: true, align: 'center',
      color: GOLD,
    }),
    zone({
      label: 'Signature Époux 2 (manuscrite)',
      x: PAGE_W - 120 - 240, y: 630, w: 240, h: 64,
      font: 'belle-aurore', fontSize: 34, align: 'center',
    }),
    text({
      text: '───────────────────',
      x: PAGE_W - 120 - 240, y: 694, w: 240, h: 8,
      fontSize: 11, align: 'center', color: INK_SOFT,
    }),

    // Discreet balance seal between the juge signature and the right spouse
    image({
      src: BALANCE_PNG,
      x: (PAGE_W / 2) + 180, y: 570, w: 56, h: 48,
      opacity: 0.55,
    }),
  ]

  return {
    background: '/bg-parchemin.jpg',
    orientation: 'landscape',
    elements,
    createdAt: Date.now(),
  }
}

const preset = {
  id: 'preset-certificat-mariage',
  name: 'Certificat de mariage',
  doc: buildDoc(),
}

async function upsertPreset(p) {
  const row = {
    id: p.id,
    name: p.name,
    doc: p.doc,
    updated_at: new Date().toISOString(),
  }
  const r = await fetch(`${SUPABASE_URL}/rest/v1/presets`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify(row),
  })
  if (!r.ok) {
    console.error(`Failed to upsert ${p.id}:`, r.status, await r.text())
  } else {
    console.log(`OK: ${p.name}`)
  }
}

await upsertPreset(preset)
console.log('Done.')
