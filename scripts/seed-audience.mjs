// Seed script: inserts two Notification officielle d'audience presets
// (public + huis clos) into Supabase. Run with: node scripts/seed-audience.mjs
// Re-runnable: upserts by id.

const SUPABASE_URL = 'https://cnvturhfhcjfxnblzdrw.supabase.co'
const SUPABASE_KEY = 'sb_publishable_oiZmmtVo_eHXTcwb1VsKQQ_Y0T6YaTg'

const INK = '#1a1206'
const INK_SOFT = '#2c2113'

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

function buildDoc({ idPrefix, title, subject, publicityParagraph }) {
  seq = 0
  const elements = [
    // Balance de justice, grand emblème centré en tête
    image({
      src: '/asset-balance-justice.png',
      x: 320, y: 30, w: 160, h: 130,
      opacity: 0.95,
    }),

    // Header title left (two lines)
    text({
      text: 'Bureau du',
      x: 60, y: 60, w: 260, h: 42,
      font: 'cinzel', fontSize: 24, bold: true, align: 'center',
    }),
    text({
      text: "Juge d'Elyndra",
      x: 60, y: 102, w: 260, h: 42,
      font: 'cinzel', fontSize: 24, bold: true, align: 'center',
    }),

    // Date zone top-right
    zone({
      label: 'Lieu et date du courrier',
      x: 460, y: 95, w: 260, h: 34,
      font: 'cormorant', fontSize: 18, italic: true, align: 'right',
    }),

    // Main title
    text({
      text: "Notification officielle d'audience",
      x: 50, y: 195, w: 694, h: 50,
      font: 'cinzel', fontSize: 28, bold: true, align: 'center',
    }),

    // "À l'attention de :"
    text({
      text: "À l'attention de :",
      x: 70, y: 285, w: 300, h: 28,
      fontSize: 17, bold: true,
    }),

    // Zone noms
    zone({
      label: 'Noms des destinataires (un par ligne)',
      x: 110, y: 318, w: 600, h: 90,
      fontSize: 16,
    }),

    // Objet
    text({
      text: `Objet : ${subject}`,
      x: 70, y: 430, w: 654, h: 28,
      fontSize: 16, bold: true,
    }),

    // Body intro
    text({
      text: 'Madame, Monsieur,',
      x: 70, y: 480, w: 654, h: 26,
      fontSize: 15,
    }),

    // Paragraphe 1 — intro
    text({
      text:
        "Par la présente, je vous informe qu'une audience vous concernant se tiendra",
      x: 70, y: 515, w: 654, h: 26,
    }),

    // Zone date / heure / lieu (une seule ligne libre, affichée en gras)
    zone({
      label: 'Date, heure et lieu de l’audience',
      x: 70, y: 544, w: 654, h: 32,
      fontSize: 16, bold: true,
    }),

    // Suite paragraphe 1
    text({
      text:
        "à la suite des événements survenus le 21 octobre devant la Chancellerie.",
      x: 70, y: 580, w: 654, h: 26,
    }),

    // Paragraphe 2 — variante publique / huis clos
    text({
      text: publicityParagraph,
      x: 70, y: 625, w: 654, h: 60,
      fontSize: 15,
    }),

    // Paragraphe 3 — préparation défense
    text({
      text:
        'Afin de préparer votre défense, vous disposez des possibilités suivantes : vous faire assister ou représenter par un avocat de votre choix ; prendre directement contact avec moi afin d’obtenir votre dossier d’accusation et de connaître les faits qui vous sont reprochés ; présenter au tribunal les éléments, témoignages et preuves utiles à votre défense.',
      x: 70, y: 700, w: 654, h: 95,
    }),

    // Paragraphe 4 — absence pour motif légitime
    text({
      text:
        "En cas d'absence pour un motif légitime, vous devrez en informer le tribunal dès que possible. Selon les circonstances, votre avocat pourra vous représenter et la décision vous sera notifiée à votre retour, avec application des éventuelles sanctions à ce moment-là. Le tribunal pourra également décider de reporter l’audience si votre présence est nécessaire.",
      x: 70, y: 805, w: 654, h: 100,
    }),

    // Paragraphe 5 — absence injustifiée
    text({
      text:
        "En cas d'absence injustifiée, l'audience pourra se tenir sans vous. Les faits reprochés seront alors examinés sur la base des éléments disponibles, sans que vous puissiez présenter personnellement votre défense. Une décision pourra être rendue en votre absence.",
      x: 70, y: 915, w: 654, h: 80,
    }),

    // Zone signature manuscrite
    zone({
      label: 'Signature (nom du juge, rendu manuscrit)',
      x: 400, y: 1000, w: 280, h: 60,
      font: 'belle-aurore', fontSize: 38, align: 'center',
    }),

    // Zone nom imprimé + titre
    zone({
      label: 'Nom imprimé et titre du juge',
      x: 400, y: 1062, w: 280, h: 44,
      font: 'cinzel', fontSize: 12, align: 'center', bold: true,
    }),

    // Sceau à côté de la signature
    image({
      src: '/asset-balance-justice.png',
      x: 690, y: 1000, w: 90, h: 70,
      opacity: 0.9,
    }),

    // Devise en bas à gauche
    text({
      text: 'La balance ne penchera pas.',
      x: 70, y: 1080, w: 320, h: 24,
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
