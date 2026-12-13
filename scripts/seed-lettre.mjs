// Seed script: inserts a reusable "Lettre officielle" preset into Supabase
// (Bibliothèque). Run with: node scripts/seed-lettre.mjs
// Re-runnable: upserts by id.

const SUPABASE_URL = 'https://cnvturhfhcjfxnblzdrw.supabase.co'
const SUPABASE_KEY = 'sb_publishable_oiZmmtVo_eHXTcwb1VsKQQ_Y0T6YaTg'

const INK = '#1a1206'
const INK_SOFT = '#2c2113'

const ASSETS_BASE =
  'https://cnvturhfhcjfxnblzdrw.supabase.co/storage/v1/object/public/elyndra/'
const SEPARATOR_SVG = `${ASSETS_BASE}assets/user-oxkjsdt6.svg+xml`
const BALANCE_PNG = '/asset-balance-justice.png'

let seq = 0
const id = (prefix) => `${prefix}-lettre-${(seq++).toString(36)}`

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
    fontSize: 16,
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

function sep({ y, w = 360 }) {
  const h = Math.round(w / 12.5)
  return image({
    src: SEPARATOR_SVG,
    x: Math.round((794 - w) / 2),
    y,
    w,
    h,
    opacity: 0.9,
  })
}

function buildDoc() {
  seq = 0
  const M = 70
  const INNER_W = 794 - 2 * M

  const elements = [
    // Balance centrée en tête
    image({
      src: BALANCE_PNG,
      x: 337, y: 30, w: 120, h: 102,
      opacity: 0.95,
    }),

    // Titre d'autorité, à gauche
    text({
      text: 'Bureau du',
      x: M, y: 55, w: 260, h: 38,
      font: 'cinzel', fontSize: 23, bold: true, align: 'center',
    }),
    text({
      text: "Juge d'Elyndra",
      x: M, y: 92, w: 260, h: 38,
      font: 'cinzel', fontSize: 23, bold: true, align: 'center',
    }),

    // Lieu et date, en haut à droite
    zone({
      label: 'Lieu et date',
      x: 470, y: 95, w: 254, h: 34,
      font: 'cormorant', fontSize: 17, color: INK_SOFT, align: 'right',
    }),

    // Objet / Titre de la lettre
    zone({
      label: 'Objet / Titre de la lettre',
      x: 40, y: 172, w: 714, h: 46,
      font: 'cinzel', fontSize: 24, align: 'center',
    }),

    sep({ y: 226 }),

    // Destinataire
    text({
      text: "À l'attention de :",
      x: M, y: 274, w: 175, h: 30,
      fontSize: 17, bold: true,
    }),
    zone({
      label: 'Destinataire',
      x: M + 175, y: 274, w: INNER_W - 175, h: 32,
      fontSize: 17,
    }),

    // Grand paragraphe libre (auto-pagination + déplacement signature si très long)
    zone({
      label: 'Corps de la lettre',
      x: M, y: 326, w: INNER_W, h: 564,
      font: 'eb-garamond', fontSize: 16,
    }),

    // Libellé "Signature"
    text({
      text: 'Signature',
      x: 420, y: 920, w: 260, h: 24,
      font: 'cinzel', fontSize: 14, bold: true, align: 'center',
    }),

    // Zone signature manuscrite
    zone({
      label: 'Signature (manuscrite)',
      x: 420, y: 946, w: 260, h: 56,
      font: 'belle-aurore', fontSize: 34, align: 'center',
    }),

    // Trait sous la signature
    text({
      text: '────────────────────────',
      x: 420, y: 1000, w: 260, h: 14,
      fontSize: 14, align: 'center', color: INK_SOFT,
    }),

    // Zone nom imprimé + titre
    zone({
      label: 'Nom imprimé et titre',
      x: 420, y: 1012, w: 260, h: 38,
      font: 'cinzel', fontSize: 11, align: 'center', bold: true,
    }),

    // Sceau à côté de la signature
    image({
      src: BALANCE_PNG,
      x: 692, y: 946, w: 80, h: 68,
      opacity: 0.9,
    }),

    // Devise en bas à gauche
    text({
      text: 'La balance ne penchera pas.',
      x: M, y: 990, w: 290, h: 22,
      font: 'cormorant', fontSize: 14, italic: true,
      color: INK_SOFT,
    }),
  ]

  return {
    scope: 'general',
    orientation: 'portrait',
    background: '/bg-parchemin.jpg',
    elements,
    pages: [{ id: 'p-0', background: '/bg-parchemin.jpg', elements }],
    createdAt: Date.now(),
  }
}

const preset = {
  id: 'preset-lettre-officielle',
  name: 'Lettre officielle',
  doc: buildDoc(),
}

async function upsertPreset(p) {
  const row = {
    id: p.id,
    name: p.name,
    doc: p.doc,
    updated_at: new Date().toISOString(),
  }
  const r = await fetch(`${SUPABASE_URL}/rest/v1/presets?on_conflict=id`, {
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
    process.exit(1)
  }
  console.log(`OK: ${p.name} (${p.id})`)
}

await upsertPreset(preset)
console.log('Done.')
