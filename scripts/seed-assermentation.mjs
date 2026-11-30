// Seed script: inserts the "Procès-verbal d'assermentation de l'Ordre"
// preset into Supabase. Run with: node scripts/seed-assermentation.mjs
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
    fontSize: 14,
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
    fontSize: 14,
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
      x: 337, y: 24, w: 120, h: 102,
      opacity: 0.95,
    }),

    // Titre d'autorité, à gauche
    text({
      text: "Justice",
      x: M, y: 50, w: 260, h: 34,
      font: 'cinzel', fontSize: 22, bold: true, align: 'center',
    }),
    text({
      text: "d'Elyndra",
      x: M, y: 85, w: 260, h: 34,
      font: 'cinzel', fontSize: 22, bold: true, align: 'center',
    }),

    // Titre principal
    text({
      text: "Procès-verbal d'assermentation de l'Ordre",
      x: 20, y: 150, w: 754, h: 40,
      font: 'cinzel', fontSize: 22, bold: true, align: 'center',
    }),

    // Séparateur sous le titre
    sep({ y: 198 }),

    // Bloc en-tête administratif
    text({
      text: 'PV n° :',
      x: M, y: 240, w: 72, h: 26,
      fontSize: 15, bold: true,
    }),
    zone({
      label: 'Numéro de PV',
      x: M + 72, y: 240, w: 220, h: 26,
      fontSize: 15,
    }),

    text({
      text: 'Date :',
      x: M, y: 274, w: 54, h: 26,
      fontSize: 15, bold: true,
    }),
    zone({
      label: 'Date',
      x: M + 54, y: 274, w: 180, h: 26,
      fontSize: 15,
    }),

    text({
      text: 'Heure :',
      x: M + 250, y: 274, w: 64, h: 26,
      fontSize: 15, bold: true,
    }),
    zone({
      label: 'Heure',
      x: M + 320, y: 274, w: 150, h: 26,
      fontSize: 15,
    }),

    text({
      text: "Lieu : Tribunal d'Elyndra",
      x: M, y: 308, w: INNER_W, h: 26,
      fontSize: 15,
    }),

    // Section 1 — Identification de l'agent
    text({
      text: '1. Identification de l’agent',
      x: M, y: 350, w: INNER_W, h: 28,
      font: 'cinzel', fontSize: 16, bold: true,
    }),

    text({
      text: 'Nom et prénom :',
      x: M, y: 388, w: 140, h: 26,
      fontSize: 15, bold: true,
    }),
    zone({
      label: 'Nom et prénom',
      x: M + 140, y: 388, w: INNER_W - 140, h: 26,
      fontSize: 15,
    }),

    text({
      text: 'Nation :',
      x: M, y: 422, w: 70, h: 26,
      fontSize: 15, bold: true,
    }),
    zone({
      label: 'Nation',
      x: M + 70, y: 422, w: 220, h: 26,
      fontSize: 15,
    }),

    text({
      text: 'Grade :',
      x: M + 300, y: 422, w: 64, h: 26,
      fontSize: 15, bold: true,
    }),
    zone({
      label: 'Grade',
      x: M + 370, y: 422, w: INNER_W - 370, h: 26,
      fontSize: 15,
    }),

    text({
      text: "Autorité judiciaire : Jessy Jones, juge d'Elyndra",
      x: M, y: 456, w: INNER_W, h: 26,
      fontSize: 15,
    }),

    text({
      text: 'Témoins :',
      x: M, y: 490, w: 86, h: 26,
      fontSize: 15, bold: true,
    }),
    zone({
      label: 'Témoins',
      x: M + 86, y: 490, w: INNER_W - 86, h: 26,
      fontSize: 15,
    }),

    // Section 2 — Prestation de serment
    text({
      text: '2. Prestation de serment',
      x: M, y: 532, w: INNER_W, h: 28,
      font: 'cinzel', fontSize: 16, bold: true,
    }),

    text({
      text:
        "L’intéressé confirme avoir compris ses obligations et prête librement le serment suivant :",
      x: M, y: 568, w: INNER_W, h: 24,
      fontSize: 14,
    }),

    // Serment complet (italique, phrases séparées par un \n\n pour l'aération)
    text({
      text: [
        "« Je jure solennellement de servir et de protéger Elyndra ainsi que l’ensemble de ses habitants, sans distinction de nation, d’origine ou de condition.",
        "Je jure de respecter et de faire respecter les lois avec impartialité, intégrité et discernement.",
        "Je m’engage à respecter les droits et la dignité de chaque citoyen. Je jure de ne jamais abuser de l’autorité qui m’est confiée.",
        "Je m’engage à préserver le secret de mes fonctions et à respecter les décisions de la Justice.",
        "Je promets de ne jamais laisser mes amitiés, mes rancunes ou mes intérêts personnels influencer l’exercice de mes fonctions.",
        "Je m’engage à rechercher la vérité, à rapporter les faits avec sincérité et à ne jamais les dissimuler volontairement.",
        "Je reconnais être responsable de mes actes et m’engage à en répondre devant les autorités compétentes.",
        "Sur mon honneur, je prête aujourd’hui serment. »",
      ].join('\n\n'),
      x: M, y: 596, w: INNER_W, h: 300,
      font: 'cormorant', fontSize: 15, italic: true,
    }),

    // Section 3 — Reconnaissance judiciaire
    text({
      text: '3. Reconnaissance judiciaire',
      x: M, y: 904, w: INNER_W, h: 26,
      font: 'cinzel', fontSize: 16, bold: true,
    }),

    text({
      text:
        "Moi, Jessy Jones, juge d’Elyndra, prends acte du serment prononcé et reconnais officiellement l’intéressé comme membre assermenté de l’Ordre.",
      x: M, y: 936, w: INNER_W, h: 44,
      fontSize: 15,
    }),

    // Observations (pleine largeur, au-dessus de la signature)
    text({
      text: 'Observations :',
      x: M, y: 988, w: 124, h: 22,
      fontSize: 14, bold: true,
    }),
    zone({
      label: 'Observations',
      x: M, y: 1012, w: INNER_W, h: 40,
      fontSize: 14, italic: true,
    }),

    // Signature — libellé centré sous observations
    text({
      text: 'Signature',
      x: 420, y: 1060, w: 240, h: 20,
      font: 'cinzel', fontSize: 13, bold: true, align: 'center',
    }),

    // Zone signature (Jessy Jones)
    zone({
      label: 'Signature (manuscrite)',
      x: 420, y: 1082, w: 240, h: 36,
      font: 'belle-aurore', fontSize: 26, align: 'center',
    }),

    // Sceau à droite de la signature
    image({
      src: BALANCE_PNG,
      x: 672, y: 1080, w: 48, h: 40,
      opacity: 0.9,
    }),
  ]

  return {
    background: '/bg-parchemin.jpg',
    elements,
    createdAt: Date.now(),
  }
}

const preset = {
  id: 'preset-pv-assermentation-ordre',
  name: "Procès-verbal d'assermentation de l'Ordre",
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
