// Seed script: inserts two Notification officielle d'audience presets
// (public + huis clos) into Supabase. Run with: node scripts/seed-audience.mjs
// Re-runnable: upserts by id.

const SUPABASE_URL = 'https://cnvturhfhcjfxnblzdrw.supabase.co'
const SUPABASE_KEY = 'sb_publishable_oiZmmtVo_eHXTcwb1VsKQQ_Y0T6YaTg'

const INK = '#1a1206'
const INK_SOFT = '#2c2113'

// User-uploaded SVG asset for the decorative separator
const ASSETS_BASE =
  'https://cnvturhfhcjfxnblzdrw.supabase.co/storage/v1/object/public/elyndra/'
const SEPARATOR_SVG = `${ASSETS_BASE}assets/user-oxkjsdt6.svg+xml`
// Built-in balance sceau (shipped in /public)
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

// Decorative separator (user SVG). The SVG is 500x40 → 12.5:1.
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

function buildDoc({ idPrefix, title, subject, publicityParagraph }) {
  seq = 0
  // Document margins
  const M = 70
  const INNER_W = 794 - 2 * M

  const elements = [
    // Balance de justice, emblème centré en tête
    image({
      src: BALANCE_PNG,
      x: 337, y: 30, w: 120, h: 102,
      opacity: 0.95,
    }),

    // Header title gauche (deux lignes), en face de la balance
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

    // Date zone top-right
    zone({
      label: 'Lieu et date',
      x: 470, y: 95, w: 254, h: 34,
      font: 'cormorant', fontSize: 17, italic: true, align: 'right',
    }),

    // Main title
    text({
      text: "Notification officielle d'audience",
      x: 20, y: 175, w: 754, h: 50,
      font: 'cinzel', fontSize: 27, bold: true, align: 'center',
    }),

    // Un seul séparateur, juste sous le titre
    sep({ y: 230 }),

    // "À l'attention de :"
    text({
      text: "À l'attention de :",
      x: M, y: 275, w: 300, h: 26,
      fontSize: 17, bold: true,
    }),

    // Zone noms, alignée avec les paragraphes
    zone({
      label: 'Noms des destinataires (un par ligne)',
      x: M, y: 305, w: INNER_W, h: 70,
      fontSize: 16,
    }),

    // Objet
    text({
      text: `Objet : ${subject}`,
      x: M, y: 395, w: INNER_W, h: 26,
      fontSize: 16, bold: true,
    }),

    // Body intro
    text({
      text: 'Madame, Monsieur,',
      x: M, y: 440, w: INNER_W, h: 22,
      fontSize: 15,
    }),

    // Paragraphe 1 — intro
    text({
      text:
        "Par la présente, je vous informe qu'une audience vous concernant se tiendra",
      x: M, y: 470, w: INNER_W, h: 22,
    }),

    // Zone date / heure / lieu
    zone({
      label: 'Date, heure et lieu de l’audience',
      x: M, y: 496, w: INNER_W, h: 30,
      fontSize: 16, bold: true,
    }),

    // Début de phrase fixe
    text({
      text: 'à la suite',
      x: M, y: 532, w: 68, h: 22,
    }),
    // Zone pour la suite de la phrase
    zone({
      label: 'Suite de la phrase (événements précis)',
      x: M + 70, y: 530, w: INNER_W - 70, h: 26,
    }),

    // Paragraphe 2 — variante publique / huis clos
    text({
      text: publicityParagraph,
      x: M, y: 575, w: INNER_W, h: 56,
      fontSize: 15,
    }),

    // Paragraphe 3 — préparation défense
    text({
      text:
        'Afin de préparer votre défense, vous disposez des possibilités suivantes : vous faire assister ou représenter par un avocat de votre choix ; prendre directement contact avec moi afin d’obtenir votre dossier d’accusation et de connaître les faits qui vous sont reprochés ; présenter au tribunal les éléments, témoignages et preuves utiles à votre défense.',
      x: M, y: 640, w: INNER_W, h: 95,
    }),

    // Paragraphe 4 — absence pour motif légitime
    text({
      text:
        "En cas d'absence pour un motif légitime, vous devrez en informer le tribunal dès que possible. Selon les circonstances, votre avocat pourra vous représenter et la décision vous sera notifiée à votre retour, avec application des éventuelles sanctions à ce moment-là.",
      x: M, y: 745, w: INNER_W, h: 76,
    }),

    // Paragraphe 5 — absence injustifiée
    text({
      text:
        "En cas d'absence injustifiée, l'audience pourra se tenir sans vous. Les faits reprochés seront alors examinés sur la base des éléments disponibles, sans que vous puissiez présenter personnellement votre défense.",
      x: M, y: 830, w: INNER_W, h: 60,
    }),

    // Libellé "Signature"
    text({
      text: 'Signature',
      x: 420, y: 930, w: 260, h: 24,
      font: 'cinzel', fontSize: 14, bold: true, align: 'center',
    }),

    // Zone signature manuscrite (à remplir)
    zone({
      label: 'Signature (manuscrite)',
      x: 420, y: 956, w: 260, h: 56,
      font: 'belle-aurore', fontSize: 34, align: 'center',
    }),

    // Trait horizontal sous la signature
    text({
      text: '────────────────────────',
      x: 420, y: 1010, w: 260, h: 14,
      fontSize: 14, align: 'center', color: INK_SOFT,
    }),

    // Zone nom imprimé + titre
    zone({
      label: 'Nom imprimé et titre',
      x: 420, y: 1022, w: 260, h: 38,
      font: 'cinzel', fontSize: 11, align: 'center', bold: true,
    }),

    // Sceau à côté de la signature
    image({
      src: BALANCE_PNG,
      x: 692, y: 956, w: 80, h: 68,
      opacity: 0.9,
    }),

    // Devise en bas à gauche
    text({
      text: 'La balance ne penchera pas.',
      x: M, y: 1000, w: 290, h: 22,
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

const presets = [
  {
    id: 'preset-notif-audience-publique',
    name: "Notification d'audience — publique",
    doc: buildDoc({
      idPrefix: 'pub',
      title: "Notification officielle d'audience",
      subject: 'Convocation à une audience publique',
      publicityParagraph:
        "Cette audience sera ouverte au public. Tout citoyen souhaitant assister aux débats pourra donc être présent, dans le respect du bon déroulement de la justice.",
    }),
  },
  {
    id: 'preset-notif-audience-huis-clos',
    name: "Notification d'audience — huis clos",
    doc: buildDoc({
      idPrefix: 'clos',
      title: "Notification officielle d'audience",
      subject: 'Convocation à une audience à huis clos',
      publicityParagraph:
        "Cette audience se tiendra à huis clos. Seules les parties concernées, leurs représentants et les témoins convoqués sont autorisés à y assister ; aucune personne extérieure ne pourra être admise.",
    }),
  },
]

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

for (const p of presets) await upsertPreset(p)
console.log('Done.')
