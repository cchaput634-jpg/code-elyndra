// Seed script: inserts an "Enregistrement d'avocat" preset into
// Supabase. Run with: node scripts/seed-enregistrement-avocat.mjs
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
      text: "Enregistrement d'avocat",
      x: 20, y: 175, w: 754, h: 50,
      font: 'cinzel', fontSize: 28, bold: true, align: 'center',
    }),

    sep({ y: 232 }),

    // Section — Identification de l'avocat
    text({
      text: "Identification de l’avocat",
      x: M, y: 282, w: INNER_W, h: 28,
      font: 'cinzel', fontSize: 17, bold: true,
    }),

    text({
      text: 'Nom et prénom :',
      x: M, y: 324, w: 160, h: 28,
      fontSize: 16, bold: true,
    }),
    zone({
      label: "Nom et prénom de l'avocat",
      x: M + 160, y: 324, w: INNER_W - 160, h: 28,
      fontSize: 16,
    }),

    text({
      text: 'Numéro de bipeur :',
      x: M, y: 364, w: 190, h: 28,
      fontSize: 16, bold: true,
    }),
    zone({
      label: 'Numéro de bipeur',
      x: M + 190, y: 364, w: INNER_W - 190, h: 28,
      fontSize: 16,
    }),

    text({
      text: 'Avocat de nation :',
      x: M, y: 404, w: 180, h: 28,
      fontSize: 16, bold: true,
    }),
    zone({
      label: 'Avocat de nation (oui / non)',
      x: M + 180, y: 404, w: 140, h: 28,
      fontSize: 16, align: 'center',
    }),

    text({
      text: 'Nation :',
      x: M + 340, y: 404, w: 80, h: 28,
      fontSize: 16, bold: true,
    }),
    zone({
      label: 'Nation (si avocat de nation)',
      x: M + 420, y: 404, w: INNER_W - 420, h: 28,
      fontSize: 16, italic: true,
    }),

    // Séparateur discret avant le texte d'attestation
    sep({ y: 460, w: 240 }),

    // Texte d'attestation
    text({
      text:
        "Par la présente, je certifie l’inscription de l’intéressé(e) au registre des avocats d’Elyndra. Il ou elle est autorisé(e) à exercer les fonctions d’avocat devant le tribunal d’Elyndra et à représenter les parties dans le cadre des procédures judiciaires.",
      x: M, y: 510, w: INNER_W, h: 90,
      fontSize: 15,
    }),

    text({
      text:
        "L’avocat de nation est en outre habilité(e) à représenter officiellement sa nation devant le tribunal lorsque celle-ci est partie à la procédure.",
      x: M, y: 610, w: INNER_W, h: 60,
      fontSize: 15,
    }),

    text({
      text:
        "L’avocat s’engage à exercer ses fonctions avec impartialité, dans le respect du secret professionnel et des lois d’Elyndra. Toute dérogation à ces obligations peut entraîner la suspension ou la radiation du registre.",
      x: M, y: 684, w: INNER_W, h: 80,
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
  id: 'preset-enregistrement-avocat',
  name: "Enregistrement d'avocat",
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
