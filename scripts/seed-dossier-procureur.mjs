// Seed script: inserts the multi-page "Dossier de Jugement" preset into
// Supabase under scope "procureur".
// Run with: node scripts/seed-dossier-procureur.mjs
// Re-runnable: upserts by id.

const SUPABASE_URL = 'https://cnvturhfhcjfxnblzdrw.supabase.co'
const SUPABASE_KEY = 'sb_publishable_oiZmmtVo_eHXTcwb1VsKQQ_Y0T6YaTg'

const INK = '#1a1206'
const INK_SOFT = '#2c2113'

const ASSETS_BASE =
  'https://cnvturhfhcjfxnblzdrw.supabase.co/storage/v1/object/public/elyndra/'
const SEPARATOR_SVG = `${ASSETS_BASE}assets/user-oxkjsdt6.svg+xml`
const PROCUREUR_LOGO = '/asset-bureau-procureur.png'
const DEFAULT_BG = '/bg-parchemin.jpg'

let seq = 0
const id = (prefix) => `${prefix}-proc-${(seq++).toString(36)}`

function text(opts) {
  return {
    id: id('t'),
    kind: 'text',
    font: 'eb-garamond',
    fontSize: 16,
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

function sep({ y, w = 420 }) {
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
  const M = 78
  const INNER_W = 794 - 2 * M

  // Page 1 : Page de garde du Dossier de Jugement
  const page1Elements = [
    image({
      src: PROCUREUR_LOGO,
      x: 342, y: 28, w: 110, h: 110,
      opacity: 0.98,
    }),
    text({
      text: 'Bureau du',
      x: M, y: 50, w: 230, h: 32,
      font: 'cinzel', fontSize: 20, bold: true, align: 'center',
    }),
    text({
      text: "Procureur d'Elyndra",
      x: M, y: 80, w: 230, h: 32,
      font: 'cinzel', fontSize: 18, bold: true, align: 'center',
    }),
    zone({
      label: 'Lieu et date',
      x: 472, y: 74, w: 244, h: 34,
      font: 'cormorant', fontSize: 17, color: INK_SOFT, align: 'right',
    }),
    text({
      text: 'DOSSIER DE JUGEMENT',
      x: M, y: 152, w: INNER_W, h: 42,
      font: 'cinzel', fontSize: 28, bold: true, align: 'center',
    }),
    zone({
      label: 'Affaire / Nom du prévenu',
      x: M + 40, y: 194, w: INNER_W - 80, h: 38,
      font: 'cinzel', fontSize: 21, align: 'center',
    }),
    sep({ y: 240, w: 460 }),

    text({
      text: 'Nom et prénom des victime(s) présumée(s) :',
      x: M, y: 286, w: INNER_W, h: 28,
      font: 'eb-garamond', fontSize: 17, bold: true,
    }),
    zone({
      label: 'Victime(s) présumée(s)',
      x: M, y: 316, w: INNER_W, h: 66,
      font: 'eb-garamond', fontSize: 16,
    }),

    text({
      text: 'Témoin(s) des faits reprochés :',
      x: M, y: 394, w: INNER_W, h: 28,
      font: 'eb-garamond', fontSize: 17, bold: true,
    }),
    zone({
      label: 'Témoin(s) des faits reprochés',
      x: M, y: 424, w: INNER_W, h: 112,
      font: 'eb-garamond', fontSize: 16,
    }),

    text({
      text: 'Informations du/des suspect(s) présumé(s) :',
      x: M, y: 548, w: INNER_W, h: 28,
      font: 'eb-garamond', fontSize: 17, bold: true,
    }),
    zone({
      label: 'Informations du/des suspect(s)',
      x: M, y: 578, w: INNER_W, h: 74,
      font: 'eb-garamond', fontSize: 16,
    }),

    text({
      text: 'Date des fait(s) :',
      x: M, y: 666, w: 170, h: 30,
      font: 'eb-garamond', fontSize: 17, bold: true,
    }),
    zone({
      label: 'Date des fait(s)',
      x: M + 165, y: 664, w: INNER_W - 165, h: 34,
      font: 'eb-garamond', fontSize: 16,
    }),

    sep({ y: 710, w: 420 }),

    text({
      text: "Ouverture de procédure :",
      x: M, y: 744, w: INNER_W, h: 26,
      font: 'eb-garamond', fontSize: 17, bold: true,
    }),
    zone({
      label: 'Nom et qualité du Procureur',
      x: M, y: 772, w: INNER_W, h: 34,
      font: 'eb-garamond', fontSize: 16,
    }),
    text({
      text: "En qualité de représentant(e) du Bureau du Procureur, au vu des éléments recueillis au présent dossier, ouvre une procédure pour les chefs d'accusation suivants :",
      x: M, y: 810, w: INNER_W, h: 52,
      font: 'eb-garamond', fontSize: 16,
    }),

    text({
      text: "Chefs d'accusation :",
      x: M, y: 870, w: INNER_W, h: 26,
      font: 'eb-garamond', fontSize: 17, bold: true,
    }),
    zone({
      label: "Chefs d'accusation",
      x: M, y: 898, w: INNER_W, h: 150,
      font: 'eb-garamond', fontSize: 16,
    }),
  ]

  // Page 2 : Modèle de Pièce (duplicable autant de fois que nécessaire)
  const page2Elements = [
    image({
      src: PROCUREUR_LOGO,
      x: 349, y: 28, w: 96, h: 96,
      opacity: 0.98,
    }),
    zone({
      label: 'Numéro de pièce (ex. Pièce n°1)',
      x: M + 80, y: 132, w: INNER_W - 160, h: 40,
      font: 'cinzel', fontSize: 22, align: 'center',
    }),
    zone({
      label: 'Titre / Sous-titre de la pièce (optionnel)',
      x: M + 20, y: 174, w: INNER_W - 40, h: 36,
      font: 'eb-garamond', fontSize: 17, align: 'center',
    }),
    sep({ y: 214, w: 380 }),
    zone({
      label: 'Contenu de la pièce (texte ou image via 🖼)',
      x: M, y: 258, w: INNER_W, h: 660,
      font: 'eb-garamond', fontSize: 16,
    }),
    zone({
      label: 'Qualité / Nom du Procureur (optionnel)',
      x: 410, y: 936, w: 306, h: 32,
      font: 'cormorant', fontSize: 16, color: INK_SOFT, align: 'right',
    }),
    zone({
      label: 'Signature (optionnel)',
      x: 410, y: 970, w: 306, h: 66,
      font: 'allura', fontSize: 38, color: INK, align: 'right',
    }),
  ]

  const pages = [
    { id: 'p-cover', background: DEFAULT_BG, elements: page1Elements },
    { id: 'p-piece-1', background: DEFAULT_BG, elements: page2Elements },
  ]

  return {
    scope: 'procureur',
    orientation: 'portrait',
    background: DEFAULT_BG,
    elements: page1Elements,
    pages,
  }
}

async function main() {
  const doc = buildDoc()
  const row = {
    id: 'preset-dossier-jugement-procureur',
    name: 'Dossier de Jugement (vierge)',
    doc,
    updated_at: new Date().toISOString(),
  }

  const res = await fetch(`${SUPABASE_URL}/rest/v1/presets?on_conflict=id`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=representation',
    },
    body: JSON.stringify(row),
  })

  if (!res.ok) {
    console.error('Upsert failed:', res.status, await res.text())
    process.exit(1)
  }
  const [saved] = await res.json()
  console.log(
    `Seeded preset "${saved.name}" (${saved.id}) with ${saved.doc.pages.length} pages.`,
  )
}

main()
