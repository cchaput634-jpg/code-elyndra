// Seed script: inserts a simplified "Contrat de mariage" preset into
// Supabase. Run with: node scripts/seed-contrat-mariage.mjs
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

// Builds a single "party" block (Nom, Nation, Bipeur) at a given x/y
// with a fixed width.
function partyBlock({ title, x, y, w }) {
  const rowH = 28
  const labelW = 110
  const inputW = w - labelW
  return [
    text({
      text: title,
      x, y, w, h: 28,
      font: 'cinzel', fontSize: 15, bold: true, align: 'center',
    }),
    text({
      text: 'Nom et prénom :',
      x, y: y + 42, w: labelW, h: rowH,
      fontSize: 14, bold: true,
    }),
    zone({
      label: `Nom et prénom — ${title}`,
      x: x + labelW, y: y + 42, w: inputW, h: rowH,
      fontSize: 14,
    }),
    text({
      text: 'Nation :',
      x, y: y + 78, w: labelW, h: rowH,
      fontSize: 14, bold: true,
    }),
    zone({
      label: `Nation — ${title}`,
      x: x + labelW, y: y + 78, w: inputW, h: rowH,
      fontSize: 14,
    }),
    text({
      text: 'Bipeur :',
      x, y: y + 114, w: labelW, h: rowH,
      fontSize: 14, bold: true,
    }),
    zone({
      label: `Numéro de bipeur — ${title}`,
      x: x + labelW, y: y + 114, w: inputW, h: rowH,
      fontSize: 14,
    }),
  ]
}

function buildDoc() {
  seq = 0
  const M = 70
  const INNER_W = 794 - 2 * M
  const COL_GAP = 30
  const COL_W = (INNER_W - COL_GAP) / 2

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
      font: 'cormorant', fontSize: 17, italic: true, align: 'right',
    }),

    // Titre principal
    text({
      text: 'Contrat de mariage',
      x: 20, y: 175, w: 754, h: 50,
      font: 'cinzel', fontSize: 28, bold: true, align: 'center',
    }),

    sep({ y: 232 }),

    // Section — Les parties au mariage
    text({
      text: 'Les parties au mariage',
      x: M, y: 282, w: INNER_W, h: 28,
      font: 'cinzel', fontSize: 17, bold: true,
    }),

    // Deux colonnes identiques (époux 1 / époux 2) — termes neutres.
    ...partyBlock({
      title: 'Époux 1',
      x: M, y: 324, w: COL_W,
    }),
    ...partyBlock({
      title: 'Époux 2',
      x: M + COL_W + COL_GAP, y: 324, w: COL_W,
    }),

    sep({ y: 490, w: 240 }),

    // Texte de déclaration de l'union
    text({
      text:
        "Par la présente, les deux parties susnommées déclarent s’unir librement par les liens du mariage devant le tribunal d’Elyndra, en pleine connaissance de leurs droits et obligations réciproques.",
      x: M, y: 540, w: INNER_W, h: 70,
      fontSize: 15,
    }),

    text({
      text:
        "Les parties s’engagent à se porter mutuellement respect, assistance et loyauté, et à mener leur union dans le respect des lois d’Elyndra.",
      x: M, y: 616, w: INNER_W, h: 56,
      fontSize: 15,
    }),

    text({
      text:
        "Le présent contrat prend effet à compter de sa signature et vaut reconnaissance officielle de l’union devant la justice d’Elyndra.",
      x: M, y: 678, w: INNER_W, h: 56,
      fontSize: 15,
    }),

    // Signatures des deux époux (côte à côte)
    text({
      text: 'Signature — Époux 1',
      x: M, y: 758, w: COL_W, h: 22,
      font: 'cinzel', fontSize: 12, bold: true, align: 'center',
    }),
    zone({
      label: 'Signature Époux 1 (manuscrite)',
      x: M, y: 782, w: COL_W, h: 50,
      font: 'belle-aurore', fontSize: 28, align: 'center',
    }),
    text({
      text: '──────────────────────',
      x: M, y: 832, w: COL_W, h: 10,
      fontSize: 12, align: 'center', color: INK_SOFT,
    }),

    text({
      text: 'Signature — Époux 2',
      x: M + COL_W + COL_GAP, y: 758, w: COL_W, h: 22,
      font: 'cinzel', fontSize: 12, bold: true, align: 'center',
    }),
    zone({
      label: 'Signature Époux 2 (manuscrite)',
      x: M + COL_W + COL_GAP, y: 782, w: COL_W, h: 50,
      font: 'belle-aurore', fontSize: 28, align: 'center',
    }),
    text({
      text: '──────────────────────',
      x: M + COL_W + COL_GAP, y: 832, w: COL_W, h: 10,
      fontSize: 12, align: 'center', color: INK_SOFT,
    }),

    // Signature du juge
    text({
      text: 'Signature du juge',
      x: 420, y: 920, w: 260, h: 22,
      font: 'cinzel', fontSize: 13, bold: true, align: 'center',
    }),
    zone({
      label: 'Signature du juge (manuscrite)',
      x: 420, y: 946, w: 260, h: 50,
      font: 'belle-aurore', fontSize: 30, align: 'center',
    }),
    text({
      text: '──────────────────────',
      x: 420, y: 996, w: 260, h: 10,
      fontSize: 12, align: 'center', color: INK_SOFT,
    }),
    zone({
      label: 'Nom imprimé du juge et titre',
      x: 420, y: 1008, w: 260, h: 34,
      font: 'cinzel', fontSize: 11, align: 'center', bold: true,
    }),

    // Sceau à droite de la signature du juge
    image({
      src: BALANCE_PNG,
      x: 692, y: 946, w: 70, h: 60,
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
    background: '/bg-parchemin.jpg',
    elements,
    createdAt: Date.now(),
  }
}

const preset = {
  id: 'preset-contrat-mariage',
  name: 'Contrat de mariage',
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
