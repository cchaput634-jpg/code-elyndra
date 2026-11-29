// Seed: preset Récapitulatif des condamnations.
// Tout ce qui change d'un procès à l'autre est une zone à remplir;
// les intitulés de sections et rappels sont fixes.
// Run: node scripts/seed-recap.mjs

const SUPABASE_URL = 'https://cnvturhfhcjfxnblzdrw.supabase.co'
const SUPABASE_KEY = 'sb_publishable_oiZmmtVo_eHXTcwb1VsKQQ_Y0T6YaTg'

const ASSETS_BASE =
  'https://cnvturhfhcjfxnblzdrw.supabase.co/storage/v1/object/public/elyndra/'
const SEPARATOR_SVG = `${ASSETS_BASE}assets/user-oxkjsdt6.svg+xml`
const BALANCE_PNG = '/asset-balance-justice.png'

const INK = '#1a1206'
const INK_SOFT = '#2c2113'
const GOLD = '#8c6a23'

let seq = 0
const id = (p) => `${p}-${(seq++).toString(36)}`

const text = (opts) => ({
  id: id('t'),
  kind: 'text',
  font: 'eb-garamond',
  fontSize: 14,
  color: INK,
  align: 'left',
  bold: false,
  italic: false,
  ...opts,
})

const zone = (opts) => ({
  id: id('z'),
  kind: 'zone',
  font: 'eb-garamond',
  fontSize: 13,
  color: INK,
  align: 'left',
  ...opts,
})

const image = (opts) => ({
  id: id('i'),
  kind: 'image',
  opacity: 1,
  fit: 'contain',
  ...opts,
})

// Section band (centered title with the ornamental separator above and below)
function sectionBand(y, label) {
  return [
    image({
      src: SEPARATOR_SVG,
      x: 217, y, w: 360, h: 24,
      opacity: 0.85,
    }),
    text({
      text: label,
      x: 40, y: y + 20, w: 714, h: 26,
      font: 'cinzel', fontSize: 14, bold: true, align: 'center',
      color: INK,
    }),
  ]
}

function buildDoc() {
  seq = 0
  const M = 40
  const INNER = 794 - 2 * M

  const elements = []

  // --- Header ---------------------------------------------------------
  elements.push(
    // Gauche : Bureau du Juge
    text({
      text: 'Bureau du Juge',
      x: 40, y: 40, w: 220, h: 22,
      font: 'cinzel', fontSize: 14, bold: true, align: 'center',
    }),
    text({
      text: "d'Elyndra",
      x: 40, y: 62, w: 220, h: 22,
      font: 'cinzel', fontSize: 14, bold: true, align: 'center',
    }),
    text({
      text: 'Justice indépendante',
      x: 40, y: 88, w: 220, h: 20,
      font: 'cormorant', fontSize: 13, italic: true, align: 'center',
      color: INK_SOFT,
    }),

    // Centre : Balance
    image({
      src: BALANCE_PNG,
      x: 347, y: 20, w: 100, h: 85,
      opacity: 0.95,
    }),

    // Droite : À l'attention de
    text({
      text: "À l'attention de",
      x: 534, y: 40, w: 220, h: 18,
      font: 'cinzel', fontSize: 11, bold: true, align: 'center',
      color: INK_SOFT,
    }),
    text({
      text: 'la Chancellerie',
      x: 534, y: 60, w: 220, h: 22,
      font: 'cinzel', fontSize: 14, bold: true, align: 'center',
    }),
    text({
      text: "et des Archives d'Elyndra",
      x: 534, y: 83, w: 220, h: 22,
      font: 'cinzel', fontSize: 13, bold: true, align: 'center',
    }),
  )

  // --- Titre ----------------------------------------------------------
  elements.push(
    text({
      text: 'Récapitulatif des Condamnations',
      x: 20, y: 150, w: 754, h: 44,
      font: 'cinzel', fontSize: 26, bold: true, align: 'center',
    }),
    // Nom du procès (zone)
    zone({
      label: 'Nom du procès (ex. Procès de La Gazette)',
      x: 100, y: 200, w: 594, h: 28,
      fontSize: 17, bold: true, align: 'center',
    }),
    // Date du procès (zone)
    zone({
      label: 'Date du procès (ex. du 19 novembre 1986)',
      x: 200, y: 232, w: 394, h: 24,
      fontSize: 14, italic: true, align: 'center',
    }),
  )

  // --- Section : À inscrire dans les casiers judiciaires --------------
  elements.push(...sectionBand(275, 'À inscrire dans les casiers judiciaires'))

  const colY = 335
  const colH = 24
  const zoneY = 364
  const zoneH = 110

  // Prévenu
  elements.push(
    text({
      text: 'Prévenu',
      x: 40, y: colY, w: 170, h: colH,
      font: 'cinzel', fontSize: 11, bold: true, align: 'center',
      color: INK_SOFT,
    }),
    zone({
      label: 'Nom et fonction du prévenu',
      x: 40, y: zoneY, w: 170, h: zoneH,
      fontSize: 13, align: 'center',
    }),
    // Infractions examinées
    text({
      text: 'Infractions examinées',
      x: 220, y: colY, w: 170, h: colH,
      font: 'cinzel', fontSize: 11, bold: true, align: 'center',
      color: INK_SOFT,
    }),
    zone({
      label: 'Codes + libellés (ex. J03 – Accusation mensongère)',
      x: 220, y: zoneY, w: 170, h: zoneH,
      fontSize: 12,
    }),
    // Décision du tribunal
    text({
      text: 'Décision du tribunal',
      x: 400, y: colY, w: 170, h: colH,
      font: 'cinzel', fontSize: 11, bold: true, align: 'center',
      color: INK_SOFT,
    }),
    zone({
      label: 'Verdict par article (ex. J03 : Coupable)',
      x: 400, y: zoneY, w: 170, h: zoneH,
      fontSize: 12,
    }),
    // Casier judiciaire
    text({
      text: 'Casier judiciaire',
      x: 580, y: colY, w: 174, h: colH,
      font: 'cinzel', fontSize: 11, bold: true, align: 'center',
      color: INK_SOFT,
    }),
    zone({
      label: 'Mentions inscrites (ou « Aucune »)',
      x: 580, y: zoneY, w: 174, h: zoneH,
      fontSize: 12, align: 'center',
    }),
  )

  // --- Section : Sanctions prononcées --------------------------------
  elements.push(...sectionBand(495, 'Sanctions prononcées'))

  // AMENDE
  elements.push(
    text({
      text: 'Amende',
      x: 40, y: 555, w: 357, h: 22,
      font: 'cinzel', fontSize: 11, bold: true, align: 'center',
      color: INK_SOFT,
    }),
    zone({
      label: 'Montant (ex. 1 000 couronnes) ou « Aucune »',
      x: 40, y: 580, w: 357, h: 28,
      fontSize: 15, bold: true, align: 'center',
    }),
    zone({
      label: 'Statut (ex. Payée / Impayée / En cours)',
      x: 40, y: 612, w: 357, h: 24,
      fontSize: 13, italic: true, align: 'center',
    }),
  )

  // OBLIGATION DE PUBLICATION
  elements.push(
    text({
      text: 'Obligation de publication',
      x: 397, y: 555, w: 357, h: 22,
      font: 'cinzel', fontSize: 11, bold: true, align: 'center',
      color: INK_SOFT,
    }),
    zone({
      label: "Texte de l'obligation (ou « Aucune »)",
      x: 397, y: 580, w: 357, h: 58,
      fontSize: 12,
    }),
  )

  // --- Avertissement + Demande non retenue ---------------------------
  // AVERTISSEMENT
  elements.push(
    text({
      text: 'Avertissement du tribunal',
      x: 40, y: 665, w: 357, h: 22,
      font: 'cinzel', fontSize: 11, bold: true, align: 'center',
      color: INK_SOFT,
    }),
    zone({
      label: "Texte de l'avertissement (ou « Aucun »)",
      x: 40, y: 690, w: 357, h: 90,
      fontSize: 12,
    }),
    // DEMANDE NON RETENUE
    text({
      text: 'Demande non retenue',
      x: 397, y: 665, w: 357, h: 22,
      font: 'cinzel', fontSize: 11, bold: true, align: 'center',
      color: INK_SOFT,
    }),
    zone({
      label: 'Demandes rejetées (ex. excuses publiques) ou « Aucune »',
      x: 397, y: 690, w: 357, h: 90,
      fontSize: 12,
    }),
  )

  // --- Rappels (fixes) -----------------------------------------------
  elements.push(...sectionBand(800, 'Rappels'))

  elements.push(
    text({
      text:
        "❖  Les décisions inscrites sont définitives et notifiées aux parties ainsi qu'aux services d'archives.\n" +
        '❖  Toute contestation doit être portée dans les délais légaux devant la juridiction compétente.\n' +
        "❖  La non-exécution d'une sanction prononcée expose à des poursuites complémentaires.",
      x: 60, y: 858, w: 674, h: 70,
      fontSize: 12,
    }),
  )

  // --- Date, signature, sceau -----------------------------------------
  elements.push(
    text({
      text: "Fait à Elyndra, le ",
      x: 40, y: 945, w: 130, h: 22,
      fontSize: 13, italic: true,
    }),
    zone({
      label: 'Date de rédaction',
      x: 170, y: 942, w: 210, h: 26,
      fontSize: 13, italic: true,
    }),
    text({
      text: "Le Juge d'Elyndra,",
      x: 40, y: 972, w: 300, h: 22,
      fontSize: 13, italic: true,
    }),

    // Zone signature manuscrite
    text({
      text: 'Signature',
      x: 420, y: 930, w: 260, h: 22,
      font: 'cinzel', fontSize: 13, bold: true, align: 'center',
    }),
    zone({
      label: 'Signature (manuscrite)',
      x: 420, y: 956, w: 260, h: 54,
      font: 'belle-aurore', fontSize: 32, align: 'center',
    }),
    text({
      text:
        '────────────────────────',
      x: 420, y: 1010, w: 260, h: 14,
      fontSize: 14, align: 'center', color: INK_SOFT,
    }),
    zone({
      label: 'Nom imprimé et titre',
      x: 420, y: 1022, w: 260, h: 38,
      font: 'cinzel', fontSize: 11, align: 'center', bold: true,
    }),

    // Sceau
    image({
      src: BALANCE_PNG,
      x: 692, y: 956, w: 80, h: 68,
      opacity: 0.9,
    }),
  )

  return {
    background: '/bg-parchemin.jpg',
    elements,
    createdAt: Date.now(),
  }
}

const preset = {
  id: 'preset-recap-condamnations',
  name: 'Récapitulatif des condamnations',
  doc: buildDoc(),
}

const row = {
  id: preset.id,
  name: preset.name,
  doc: preset.doc,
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
  console.error('Failed:', r.status, await r.text())
  process.exit(1)
}
console.log(`OK: ${preset.name}`)
