// Seed script: inserts the multi-page "Déroulé du procès" preset into Supabase
// under scope "procureur".
// Run with: node scripts/seed-deroule-proces.mjs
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
const id = (prefix) => `${prefix}-deroule-${(seq++).toString(36)}`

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

  // Page 1 : En-tête + Chefs d'accusation + 1er bloc Questions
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
      text: 'DÉROULÉ DU PROCÈS',
      x: M, y: 150, w: INNER_W, h: 42,
      font: 'cinzel', fontSize: 28, bold: true, align: 'center',
    }),
    zone({
      label: 'Affaire / Nom du prévenu',
      x: M + 40, y: 192, w: INNER_W - 80, h: 36,
      font: 'cinzel', fontSize: 20, align: 'center',
    }),
    sep({ y: 234, w: 460 }),

    // Chefs d'accusation (connecté au sélecteur du Code pénal dans FillSidebar)
    text({
      text: "Chefs d'accusation :",
      x: M, y: 280, w: INNER_W, h: 28,
      font: 'eb-garamond', fontSize: 17, bold: true,
    }),
    zone({
      label: "Chefs d'accusation",
      x: M, y: 310, w: INNER_W, h: 172,
      font: 'eb-garamond', fontSize: 16,
    }),

    sep({ y: 494, w: 400 }),

    // Section Questions
    text({
      text: 'QUESTIONS',
      x: M, y: 536, w: INNER_W, h: 36,
      font: 'cinzel', fontSize: 22, bold: true, align: 'center',
    }),

    text({
      text: 'Personne interrogée :',
      x: M, y: 584, w: 360, h: 26,
      font: 'eb-garamond', fontSize: 16, bold: true,
    }),
    zone({
      label: 'Personne interrogée (nom)',
      x: M, y: 610, w: 360, h: 34,
      font: 'eb-garamond', fontSize: 16,
    }),

    text({
      text: 'Statut :',
      x: M + 378, y: 584, w: INNER_W - 378, h: 26,
      font: 'eb-garamond', fontSize: 16, bold: true,
    }),
    zone({
      label: 'Statut (Accusé / Témoin / Victime / Autre)',
      x: M + 378, y: 610, w: INNER_W - 378, h: 34,
      font: 'eb-garamond', fontSize: 16,
    }),

    text({
      text: 'Questions à poser :',
      x: M, y: 656, w: INNER_W, h: 26,
      font: 'eb-garamond', fontSize: 16, bold: true,
    }),
    zone({
      label: 'Questions à poser',
      x: M, y: 684, w: INNER_W, h: 362,
      font: 'eb-garamond', fontSize: 16,
    }),
  ]

  // Page 2 : Fiche Questions supplémentaire (duplicable pour chaque témoin / accusé / autre)
  const page2Elements = [
    image({
      src: PROCUREUR_LOGO,
      x: 349, y: 28, w: 96, h: 96,
      opacity: 0.98,
    }),
    text({
      text: 'QUESTIONS',
      x: M, y: 136, w: INNER_W, h: 38,
      font: 'cinzel', fontSize: 24, bold: true, align: 'center',
    }),
    sep({ y: 180, w: 380 }),

    // Bloc personne 1
    text({
      text: 'Personne interrogée :',
      x: M, y: 226, w: 360, h: 26,
      font: 'eb-garamond', fontSize: 16, bold: true,
    }),
    zone({
      label: 'Personne 1 (nom)',
      x: M, y: 252, w: 360, h: 34,
      font: 'eb-garamond', fontSize: 16,
    }),

    text({
      text: 'Statut :',
      x: M + 378, y: 226, w: INNER_W - 378, h: 26,
      font: 'eb-garamond', fontSize: 16, bold: true,
    }),
    zone({
      label: 'Statut 1 (Accusé / Témoin / Victime / Autre)',
      x: M + 378, y: 252, w: INNER_W - 378, h: 34,
      font: 'eb-garamond', fontSize: 16,
    }),

    text({
      text: 'Questions à poser :',
      x: M, y: 296, w: INNER_W, h: 26,
      font: 'eb-garamond', fontSize: 16, bold: true,
    }),
    zone({
      label: 'Questions — Personne 1',
      x: M, y: 324, w: INNER_W, h: 274,
      font: 'eb-garamond', fontSize: 16,
    }),

    sep({ y: 612, w: 340 }),

    // Bloc personne 2
    text({
      text: 'Personne interrogée :',
      x: M, y: 652, w: 360, h: 26,
      font: 'eb-garamond', fontSize: 16, bold: true,
    }),
    zone({
      label: 'Personne 2 (nom)',
      x: M, y: 678, w: 360, h: 34,
      font: 'eb-garamond', fontSize: 16,
    }),

    text({
      text: 'Statut :',
      x: M + 378, y: 652, w: INNER_W - 378, h: 26,
      font: 'eb-garamond', fontSize: 16, bold: true,
    }),
    zone({
      label: 'Statut 2 (Accusé / Témoin / Victime / Autre)',
      x: M + 378, y: 678, w: INNER_W - 378, h: 34,
      font: 'eb-garamond', fontSize: 16,
    }),

    text({
      text: 'Questions à poser :',
      x: M, y: 722, w: INNER_W, h: 26,
      font: 'eb-garamond', fontSize: 16, bold: true,
    }),
    zone({
      label: 'Questions — Personne 2',
      x: M, y: 750, w: INNER_W, h: 296,
      font: 'eb-garamond', fontSize: 16,
    }),
  ]

  const pages = [
    { id: 'p-deroule-1', background: DEFAULT_BG, elements: page1Elements },
    { id: 'p-deroule-2', background: DEFAULT_BG, elements: page2Elements },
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
    id: 'preset-deroule-proces-procureur',
    name: 'Déroulé du procès',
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
