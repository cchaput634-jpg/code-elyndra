// Seed script: inserts a simple "Convocation du procureur" preset into
// Supabase. Run with: node scripts/seed-convocation-procureur.mjs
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
      font: 'cormorant', fontSize: 17, italic: true, align: 'right',
    }),

    // Titre principal
    text({
      text: 'Convocation du procureur',
      x: 20, y: 175, w: 754, h: 50,
      font: 'cinzel', fontSize: 28, bold: true, align: 'center',
    }),

    sep({ y: 232 }),

    // Affaire
    text({
      text: 'Affaire :',
      x: M, y: 290, w: 100, h: 28,
      fontSize: 17, bold: true,
    }),
    zone({
      label: 'Nom du procès',
      x: M + 100, y: 290, w: INNER_W - 100, h: 28,
      fontSize: 17, italic: true,
    }),

    // Procureur en charge
    text({
      text: 'Procureur en charge :',
      x: M, y: 346, w: 260, h: 28,
      fontSize: 17, bold: true,
    }),
    zone({
      label: 'Nom et fonction du procureur',
      x: M, y: 380, w: INNER_W, h: 34,
      fontSize: 16,
    }),

    // Date de l'audience
    text({
      text: "Date de l'audience :",
      x: M, y: 440, w: 230, h: 28,
      fontSize: 17, bold: true,
    }),
    zone({
      label: "Date et heure de l'audience",
      x: M + 230, y: 440, w: INNER_W - 230, h: 28,
      fontSize: 17,
    }),

    // Texte de convocation
    text({
      text: 'Madame, Monsieur,',
      x: M, y: 502, w: INNER_W, h: 24,
      fontSize: 15,
    }),

    text({
      text:
        "Par la présente, vous êtes convoqué(e) à exercer les fonctions de procureur devant le tribunal d’Elyndra pour l’affaire susmentionnée. Vous serez chargé(e) d’en soutenir l’accusation et de présenter au tribunal les éléments à charge.",
      x: M, y: 532, w: INNER_W, h: 76,
      fontSize: 15,
    }),

    text({
      text:
        "Votre présence est obligatoire à la date indiquée. En cas d’empêchement légitime, vous devez en informer le tribunal dans les meilleurs délais afin qu’un(e) suppléant(e) puisse être désigné(e).",
      x: M, y: 622, w: INNER_W, h: 76,
      fontSize: 15,
    }),

    text({
      text:
        "Vous exercerez vos fonctions avec impartialité, dans le respect des lois d’Elyndra et de la dignité des parties.",
      x: M, y: 712, w: INNER_W, h: 46,
      fontSize: 15,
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
    background: '/bg-parchemin.jpg',
    elements,
    createdAt: Date.now(),
  }
}

const preset = {
  id: 'preset-convocation-procureur',
  name: 'Convocation du procureur',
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
