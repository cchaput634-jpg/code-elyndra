// Seed script: updates the multi-page Procureur "Dossier d'Accusation" preset
// (id: preset-dossier-jugement-procureur) in Supabase under scope "procureur".
// Preserves the current preset name in Supabase if already renamed by the user.
// Run with: node scripts/seed-dossier-procureur.mjs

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

function imageZone(opts) {
  return {
    id: id('iz'),
    kind: 'image-zone',
    fit: 'contain',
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
  const INNER_W = 794 - 2 * M // 638px
  const LEFT_W = 434
  const RIGHT_X = M + LEFT_W + 16 // 528
  const RIGHT_W = INNER_W - LEFT_W - 16 // 188

  // Page 1 : Page de garde + Photo du/des suspect(s) + Résumé des faits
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
      text: "DOSSIER D'ACCUSATION",
      x: M, y: 152, w: INNER_W, h: 42,
      font: 'cinzel', fontSize: 28, bold: true, align: 'center',
    }),
    zone({
      label: 'Affaire / Nom du prévenu',
      x: M + 40, y: 194, w: INNER_W - 80, h: 36,
      font: 'cinzel', fontSize: 20, align: 'center',
    }),
    sep({ y: 234, w: 460 }),

    // Colonne gauche : Victimes, Témoins, Suspects
    text({
      text: 'Nom et prénom des victime(s) présumée(s) :',
      x: M, y: 276, w: LEFT_W, h: 26,
      font: 'eb-garamond', fontSize: 16, bold: true,
    }),
    zone({
      label: 'Victime(s) présumée(s)',
      x: M, y: 302, w: LEFT_W, h: 66,
      font: 'eb-garamond', fontSize: 15,
    }),

    text({
      text: 'Témoin(s) des faits reprochés :',
      x: M, y: 376, w: LEFT_W, h: 26,
      font: 'eb-garamond', fontSize: 16, bold: true,
    }),
    zone({
      label: 'Témoin(s) des faits reprochés',
      x: M, y: 402, w: LEFT_W, h: 94,
      font: 'eb-garamond', fontSize: 15,
    }),

    text({
      text: 'Informations du/des suspect(s) présumé(s) :',
      x: M, y: 504, w: LEFT_W, h: 26,
      font: 'eb-garamond', fontSize: 16, bold: true,
    }),
    zone({
      label: 'Informations du/des suspect(s)',
      x: M, y: 530, w: LEFT_W, h: 86,
      font: 'eb-garamond', fontSize: 15,
    }),

    // Colonne droite : Photographie du/des suspect(s) (si disponible) + Date des faits
    text({
      text: 'Photographie du/des suspect(s)',
      x: RIGHT_X, y: 276, w: RIGHT_W, h: 24,
      font: 'eb-garamond', fontSize: 14, bold: true, align: 'center',
    }),
    imageZone({
      label: 'Photographie du/des suspect(s) (si disponible)',
      x: RIGHT_X, y: 302, w: RIGHT_W, h: 238,
      fit: 'contain',
    }),
    text({
      text: 'Date des fait(s) :',
      x: RIGHT_X, y: 550, w: RIGHT_W, h: 24,
      font: 'eb-garamond', fontSize: 15, bold: true,
    }),
    zone({
      label: 'Date des fait(s)',
      x: RIGHT_X, y: 576, w: RIGHT_W, h: 40,
      font: 'eb-garamond', fontSize: 15,
    }),

    sep({ y: 626, w: 420 }),

    // Petit résumé des faits en première page
    text({
      text: 'Résumé des faits :',
      x: M, y: 666, w: INNER_W, h: 26,
      font: 'eb-garamond', fontSize: 17, bold: true,
    }),
    zone({
      label: 'Résumé des faits',
      x: M, y: 694, w: INNER_W, h: 176,
      font: 'eb-garamond', fontSize: 15,
    }),

    // Ouverture de procédure
    text({
      text: 'Ouverture de procédure :',
      x: M, y: 882, w: INNER_W, h: 26,
      font: 'eb-garamond', fontSize: 17, bold: true,
    }),
    zone({
      label: 'Nom et qualité du Procureur',
      x: M, y: 910, w: INNER_W, h: 34,
      font: 'eb-garamond', fontSize: 16,
    }),
    text({
      text: "En qualité de représentant(e) du Bureau du Procureur, au vu des éléments recueillis au présent dossier, ouvre une procédure pour les chefs d'accusation détaillés ci-après.",
      x: M, y: 950, w: INNER_W, h: 58,
      font: 'eb-garamond', fontSize: 15,
    }),
  ]

  // Page 2 : Chefs d'accusation + Justification brève + Liste récapitulative des pièces
  const page2Elements = [
    image({
      src: PROCUREUR_LOGO,
      x: 349, y: 28, w: 96, h: 96,
      opacity: 0.98,
    }),
    text({
      text: "CHEFS D'ACCUSATION & PIÈCES",
      x: M, y: 132, w: INNER_W, h: 36,
      font: 'cinzel', fontSize: 22, bold: true, align: 'center',
    }),
    sep({ y: 172, w: 380 }),

    text({
      text: "Chefs d'accusation retenus :",
      x: M, y: 212, w: INNER_W, h: 26,
      font: 'eb-garamond', fontSize: 17, bold: true,
    }),
    zone({
      label: "Chefs d'accusation",
      x: M, y: 240, w: INNER_W, h: 196,
      font: 'eb-garamond', fontSize: 15,
    }),

    text({
      text: "Justification brève de chaque chef d'accusation retenu :",
      x: M, y: 448, w: INNER_W, h: 26,
      font: 'eb-garamond', fontSize: 17, bold: true,
    }),
    zone({
      label: 'Justification brève (un motif par ligne)',
      x: M, y: 476, w: INNER_W, h: 242,
      font: 'eb-garamond', fontSize: 15,
    }),

    sep({ y: 728, w: 360 }),

    text({
      text: 'Liste récapitulative des pièces du dossier :',
      x: M, y: 766, w: INNER_W, h: 26,
      font: 'eb-garamond', fontSize: 17, bold: true,
    }),
    zone({
      label: 'Liste récapitulative des pièces (ex. Pièce n°1 — Déposition...)',
      x: M, y: 794, w: INNER_W, h: 256,
      font: 'eb-garamond', fontSize: 15,
    }),
  ]

  // Page 3 : Modèle de Pièce (duplicable autant de fois que nécessaire via "+ Nouvelle pièce")
  const page3Elements = [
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
    { id: 'p-charges-pieces', background: DEFAULT_BG, elements: page2Elements },
    { id: 'p-piece-1', background: DEFAULT_BG, elements: page3Elements },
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
  const presetId = 'preset-dossier-jugement-procureur'

  // Preserve the user's current name in Supabase if the preset already exists
  let presetName = "Dossier d'Accusation (vierge)"
  const existingRes = await fetch(
    `${SUPABASE_URL}/rest/v1/presets?id=eq.${presetId}&select=name`,
    { headers: { apikey: SUPABASE_KEY } },
  )
  if (existingRes.ok) {
    const rows = await existingRes.json()
    if (rows[0]?.name) presetName = rows[0].name
  }

  const doc = buildDoc()
  const row = {
    id: presetId,
    name: presetName,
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
