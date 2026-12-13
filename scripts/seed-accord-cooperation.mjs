// Seed script: inserts the 2-page blank preset "Accord exceptionnel de coopération judiciaire"
// into Supabase `presets` (Bibliothèque) AND a pre-filled instance for Elyan Vaelor into `instances`
// ready to be signed.
// Run with: node scripts/seed-accord-cooperation.mjs
// Re-runnable: upserts by id.

const SUPABASE_URL = 'https://cnvturhfhcjfxnblzdrw.supabase.co'
const SUPABASE_KEY = 'sb_publishable_oiZmmtVo_eHXTcwb1VsKQQ_Y0T6YaTg'

const ASSETS_BASE =
  'https://cnvturhfhcjfxnblzdrw.supabase.co/storage/v1/object/public/elyndra/'
const SEPARATOR_SVG = `${ASSETS_BASE}assets/user-oxkjsdt6.svg+xml`
const BALANCE_PNG = '/asset-balance-justice.png'
const DEFAULT_BG = '/bg-parchemin.jpg'

const INK = '#1a1206'
const INK_SOFT = '#2c2113'
const CRIMSON = '#7a1c1c'

let seq = 0
const id = (prefix) => `${prefix}-accord-${(seq++).toString(36)}`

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

function sep({ y, w = 400 }) {
  const h = Math.round(w / 12.5)
  return image({
    src: SEPARATOR_SVG,
    x: Math.round((794 - w) / 2),
    y,
    w,
    h,
    opacity: 0.88,
  })
}

function buildDoc() {
  seq = 0
  const M = 60
  const INNER = 794 - 2 * M // 674px

  // Fixed zone IDs so the pre-filled instance always maps cleanly even if re-seeded.
  const page1Elements = [
    // --- En-tête ---
    text({
      text: "Justice d'Elyndra",
      x: M, y: 38, w: 230, h: 22,
      font: 'cinzel', fontSize: 13, bold: true, align: 'center',
    }),
    text({
      text: 'Justice indépendante',
      x: M, y: 62, w: 230, h: 20,
      font: 'cormorant', fontSize: 13, italic: true, align: 'center',
      color: INK_SOFT,
    }),

    image({
      src: BALANCE_PNG,
      x: 352, y: 18, w: 90, h: 78,
      opacity: 0.95,
    }),

    text({
      text: 'Chancellerie',
      x: 794 - M - 230, y: 38, w: 230, h: 22,
      font: 'cinzel', fontSize: 13, bold: true, align: 'center',
    }),
    text({
      text: 'Archives confidentielles',
      x: 794 - M - 230, y: 62, w: 230, h: 20,
      font: 'cormorant', fontSize: 13, italic: true, align: 'center',
      color: INK_SOFT,
    }),

    // --- Titre ---
    text({
      text: 'ACCORD EXCEPTIONNEL DE\nCOOPÉRATION JUDICIAIRE',
      x: M, y: 102, w: INNER, h: 52,
      font: 'cinzel', fontSize: 20, bold: true, align: 'center',
    }),
    text({
      text: 'STRICTEMENT CONFIDENTIEL',
      x: M, y: 158, w: INNER, h: 20,
      font: 'cinzel', fontSize: 12, bold: true, align: 'center',
      color: CRIMSON,
    }),
    sep({ y: 178, w: 400 }),

    // --- Préambule / Parties ---
    zone({
      id: 'z-accord-parties',
      label: "Parties à l'accord (Entre ...)",
      x: M, y: 214, w: INNER, h: 46,
      font: 'eb-garamond', fontSize: 14,
    }),

    // --- Article 1 ---
    text({
      text: "Article 1 : Objet de l'accord",
      x: M, y: 268, w: INNER, h: 22,
      font: 'cinzel', fontSize: 13, bold: true,
    }),
    zone({
      id: 'z-accord-art1',
      label: "Article 1 — Objet de l'accord",
      x: M, y: 292, w: INNER, h: 64,
      font: 'eb-garamond', fontSize: 14,
    }),

    // --- Article 2 ---
    text({
      text: 'Article 2 : Engagements du coopérant',
      x: M, y: 364, w: INNER, h: 22,
      font: 'cinzel', fontSize: 13, bold: true,
    }),
    zone({
      id: 'z-accord-art2',
      label: 'Article 2 — Engagements du coopérant',
      x: M, y: 388, w: INNER, h: 194,
      font: 'eb-garamond', fontSize: 14,
    }),

    // --- Article 3 ---
    text({
      text: 'Article 3 : Engagements de la Justice et de la Chancellerie',
      x: M, y: 590, w: INNER, h: 22,
      font: 'cinzel', fontSize: 13, bold: true,
    }),
    zone({
      id: 'z-accord-art3',
      label: 'Article 3 — Engagements de la Justice et de la Chancellerie',
      x: M, y: 614, w: INNER, h: 226,
      font: 'eb-garamond', fontSize: 14,
    }),

    // --- Article 4 ---
    text({
      text: 'Article 4 : Justification des sanctions maintenues',
      x: M, y: 848, w: INNER, h: 22,
      font: 'cinzel', fontSize: 13, bold: true,
    }),
    zone({
      id: 'z-accord-art4',
      label: 'Article 4 — Justification des sanctions maintenues',
      x: M, y: 872, w: INNER, h: 178,
      font: 'eb-garamond', fontSize: 14,
    }),

    // --- Pied de page 1 ---
    text({
      text: 'Document strictement confidentiel. Toute diffusion non autorisée est interdite.',
      x: M, y: 1074, w: 580, h: 20,
      font: 'eb-garamond', fontSize: 11, italic: true, color: INK_SOFT,
    }),
    text({
      text: '1 / 2',
      x: 794 - M - 84, y: 1074, w: 84, h: 20,
      font: 'eb-garamond', fontSize: 11, italic: true, align: 'right', color: INK_SOFT,
    }),
  ]

  const page2Elements = [
    // --- Article 5 ---
    text({
      text: 'Article 5 : Protection et audience publique',
      x: M, y: 52, w: INNER, h: 22,
      font: 'cinzel', fontSize: 13, bold: true,
    }),
    zone({
      id: 'z-accord-art5',
      label: 'Article 5 — Protection et audience publique',
      x: M, y: 76, w: INNER, h: 162,
      font: 'eb-garamond', fontSize: 14,
    }),

    // --- Article 6 ---
    text({
      text: "Article 6 : Conditions d'application",
      x: M, y: 246, w: INNER, h: 22,
      font: 'cinzel', fontSize: 13, bold: true,
    }),
    zone({
      id: 'z-accord-art6',
      label: "Article 6 — Conditions d'application",
      x: M, y: 270, w: INNER, h: 152,
      font: 'eb-garamond', fontSize: 14,
    }),

    // --- Article 7 ---
    text({
      text: 'Article 7 : Confidentialité',
      x: M, y: 430, w: INNER, h: 22,
      font: 'cinzel', fontSize: 13, bold: true,
    }),
    zone({
      id: 'z-accord-art7',
      label: 'Article 7 — Confidentialité',
      x: M, y: 454, w: INNER, h: 80,
      font: 'eb-garamond', fontSize: 14,
    }),

    // --- Article 8 (fixe) ---
    text({
      text: 'Article 8 : Caractère exceptionnel',
      x: M, y: 542, w: INNER, h: 22,
      font: 'cinzel', fontSize: 13, bold: true,
    }),
    text({
      text:
        "Le présent accord est conclu dans l'intérêt supérieur d'Elyndra et de la sécurité de sa population.\n" +
        "Il ne constitue ni une reconnaissance d'innocence, ni un précédent judiciaire, ni une immunité pour de futures infractions.",
      x: M, y: 566, w: INNER, h: 64,
      font: 'eb-garamond', fontSize: 14,
    }),

    sep({ y: 634, w: 380 }),

    // --- Article 9 : Acceptation et signatures ---
    text({
      text: 'Article 9 : Acceptation et signatures',
      x: M, y: 670, w: INNER, h: 22,
      font: 'cinzel', fontSize: 13, bold: true,
    }),
    text({
      text:
        "Les parties déclarent avoir pris connaissance de l'intégralité du présent accord, en comprendre les conditions et s'engager à les respecter.",
      x: M, y: 694, w: INNER, h: 40,
      font: 'eb-garamond', fontSize: 14,
    }),

    text({
      text: 'Fait à Elyndra, le',
      x: M, y: 742, w: 120, h: 24,
      font: 'eb-garamond', fontSize: 14, italic: true,
    }),
    zone({
      id: 'z-accord-date',
      label: 'Date de signature',
      x: M + 122, y: 740, w: 280, h: 28,
      font: 'eb-garamond', fontSize: 14,
    }),

    // --- Grille 2x2 de signatures ---
    // Haut-gauche : Coopérant
    zone({
      id: 'z-accord-sign1-nom',
      label: 'Coopérant (Nom)',
      x: M, y: 782, w: 320, h: 24,
      font: 'cinzel', fontSize: 12,
    }),
    text({
      text: 'Signature :',
      x: M, y: 808, w: 320, h: 18,
      font: 'eb-garamond', fontSize: 12, italic: true, color: INK_SOFT,
    }),
    zone({
      id: 'z-accord-sign1-sig',
      label: 'Signature du coopérant',
      x: M, y: 828, w: 320, h: 72,
      font: 'allura', fontSize: 32, align: 'center',
    }),

    // Haut-droite : Avocat(e)
    zone({
      id: 'z-accord-sign2-nom',
      label: 'Avocat(e) (Qualité et nom)',
      x: 414, y: 782, w: 320, h: 24,
      font: 'cinzel', fontSize: 12,
    }),
    text({
      text: 'Nom et signature :',
      x: 414, y: 808, w: 320, h: 18,
      font: 'eb-garamond', fontSize: 12, italic: true, color: INK_SOFT,
    }),
    zone({
      id: 'z-accord-sign2-sig',
      label: "Signature de l'avocat(e)",
      x: 414, y: 828, w: 320, h: 72,
      font: 'allura', fontSize: 32, align: 'center',
    }),

    // Bas-gauche : Représentant de la Chancellerie
    zone({
      id: 'z-accord-sign3-nom',
      label: 'Représentant de la Chancellerie (Nom)',
      x: M, y: 916, w: 320, h: 24,
      font: 'cinzel', fontSize: 12,
    }),
    text({
      text: 'Nom et signature :',
      x: M, y: 942, w: 320, h: 18,
      font: 'eb-garamond', fontSize: 12, italic: true, color: INK_SOFT,
    }),
    zone({
      id: 'z-accord-sign3-sig',
      label: 'Signature de la Chancellerie',
      x: M, y: 962, w: 320, h: 72,
      font: 'allura', fontSize: 32, align: 'center',
    }),

    // Bas-droite : Juge
    zone({
      id: 'z-accord-sign4-nom',
      label: 'Juge (Nom et titre)',
      x: 414, y: 916, w: 320, h: 38,
      font: 'cinzel', fontSize: 11,
    }),
    text({
      text: 'Signature :',
      x: 414, y: 954, w: 320, h: 18,
      font: 'eb-garamond', fontSize: 12, italic: true, color: INK_SOFT,
    }),
    zone({
      id: 'z-accord-sign4-sig',
      label: 'Signature du Juge',
      x: 414, y: 972, w: 320, h: 72,
      font: 'allura', fontSize: 32, align: 'center',
    }),

    // --- Pied de page 2 ---
    text({
      text: 'Document strictement confidentiel. Toute diffusion non autorisée est interdite.',
      x: M, y: 1074, w: 580, h: 20,
      font: 'eb-garamond', fontSize: 11, italic: true, color: INK_SOFT,
    }),
    text({
      text: '2 / 2',
      x: 794 - M - 84, y: 1074, w: 84, h: 20,
      font: 'eb-garamond', fontSize: 11, italic: true, align: 'right', color: INK_SOFT,
    }),
  ]

  const pages = [
    { id: 'p-accord-1', background: DEFAULT_BG, elements: page1Elements },
    { id: 'p-accord-2', background: DEFAULT_BG, elements: page2Elements },
  ]

  return {
    scope: 'general',
    orientation: 'portrait',
    background: DEFAULT_BG,
    elements: page1Elements,
    pages,
  }
}

const ELYAN_VALUES = {
  'z-accord-parties':
    "Entre la Justice d'Elyndra, représentée par le juge Jessy Jones, la Chancellerie et Monsieur Elyan Vaelor, assisté de son avocate, il est convenu ce qui suit.",
  'z-accord-art1':
    "Le présent accord vise à permettre l'arrestation d'un ennemi public majeur grâce à la coopération d'Elyan Vaelor, en contrepartie d'un aménagement exceptionnel des poursuites judiciaires engagées à son encontre concernant les événements survenus à la banque et à la taverne.",
  'z-accord-art2':
    "Monsieur Elyan Vaelor s'engage à :\n" +
    "• Transmettre des informations véridiques permettant l'arrestation effective de l'individu concerné.\n" +
    '• Coopérer pleinement avec les autorités compétentes.\n' +
    "• Verser une réparation financière de 5 000 couronnes dans un délai de 15 jours suivant l'entrée en application de l'accord.\n" +
    "• Effectuer 30 minutes de travaux d'intérêt général au bénéfice d'Elyndra, dont l'encadrement pourra être confié à l'Ordre.\n" +
    '• Respecter la confidentialité du présent accord.',
  'z-accord-art3':
    'Sous réserve du respect des conditions du présent accord, Monsieur Elyan Vaelor bénéficiera des dispositions suivantes :\n' +
    "• Suspension de l'ensemble des charges relatives aux faits concernés.\n" +
    "• Absence de bannissement du territoire d'Elyndra pour ces faits.\n" +
    "• Absence de peine d'emprisonnement à la prison des Kabanes.\n" +
    '• Annulation intégrale du contrat bancaire litigieux.\n' +
    '• Annulation de toute dette résultant de ce contrat.\n' +
    '• Remboursement intégral des sommes effectivement déboursées dans le cadre de ce contrat.\n' +
    '• Protection de la confidentialité de sa coopération.',
  'z-accord-art4':
    "Le maintien d'une réparation financière et de travaux d'intérêt général répond à plusieurs objectifs :\n" +
    "• Reconnaître et respecter le travail accompli par les membres de l'Ordre.\n" +
    '• Apporter réparation aux préjudices occasionnés à Elyndra.\n' +
    '• Préserver la crédibilité de la Justice.\n' +
    "• Protéger Elyan Vaelor contre d'éventuels soupçons de trahison et les risques de représailles liés à sa coopération.",
  'z-accord-art5':
    "Afin de préserver la sécurité d'Elyan Vaelor, une audience publique de couverture, prenant la forme d'un procès fictif, pourra être organisée avec l'accord des parties.\n" +
    "Cette audience aura pour objectif de présenter publiquement les sanctions prévues par le présent accord, sans révéler l'existence de sa coopération avec les autorités.\n" +
    'Cette disposition demeure facultative et devra être validée par la Justice, la Chancellerie, Elyan Vaelor et son avocate.\n' +
    'Aucune preuve ni aucun témoignage mensonger ne devra être produit.',
  'z-accord-art6':
    "L'application du présent accord est conditionnée :\n" +
    '• À la véracité des informations communiquées.\n' +
    "• À l'arrestation effective de l'ennemi public concerné.\n" +
    '• Au respect intégral des engagements pris par chacune des parties.\n' +
    "Tout mensonge, toute tentative de manipulation ou tout manquement d'Elyan Vaelor à ses obligations pourra entraîner l'annulation de l'accord et la reprise des poursuites judiciaires initiales.",
  'z-accord-art7':
    "L'existence du présent accord, son contenu et les informations relatives à la coopération d'Elyan Vaelor sont strictement confidentiels.\n" +
    'Seules les personnes expressément autorisées et nécessaires à son application pourront en prendre connaissance.',
  'z-accord-date': '',
  'z-accord-sign1-nom': 'Elyan Vaelor',
  'z-accord-sign1-sig': '',
  'z-accord-sign2-nom': "Avocate d'Elyan Vaelor",
  'z-accord-sign2-sig': '',
  'z-accord-sign3-nom': 'Représentant de la Chancellerie',
  'z-accord-sign3-sig': '',
  'z-accord-sign4-nom': "Jessy Jones\nJuge officiel et indépendant d'Elyndra",
  'z-accord-sign4-sig': '',
}

async function upsert(table, row) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?on_conflict=id`, {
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
    console.error(`Upsert ${table} failed:`, res.status, await res.text())
    process.exit(1)
  }
  const [saved] = await res.json()
  return saved
}

async function main() {
  const doc = buildDoc()
  const now = new Date().toISOString()

  const presetId = 'preset-accord-cooperation'
  const presetName = 'Accord exceptionnel de coopération judiciaire'

  const savedPreset = await upsert('presets', {
    id: presetId,
    name: presetName,
    doc,
    updated_at: now,
  })
  console.log(
    `Seeded preset "${savedPreset.name}" (${savedPreset.id}) with ${savedPreset.doc.pages.length} pages.`,
  )

  const savedInstance = await upsert('instances', {
    id: 'inst-accord-elyan-vaelor',
    preset_id: presetId,
    preset_name: presetName,
    name: 'Accord exceptionnel — Elyan Vaelor',
    values: ELYAN_VALUES,
    updated_at: now,
  })
  console.log(
    `Seeded instance "${savedInstance.name}" (${savedInstance.id}) for preset "${savedInstance.preset_name}".`,
  )
}

main()
