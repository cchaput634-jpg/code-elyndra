// A4 portrait at 96 dpi: 794 x 1123 px.
// We author at a larger size for crisp PDFs and scale the view with CSS.
export const PAGE_W = 794
export const PAGE_H = 1123

// Returns [width, height] for the doc's page based on its orientation.
export function pageSize(orientation) {
  if (orientation === 'landscape') return [PAGE_H, PAGE_W]
  return [PAGE_W, PAGE_H]
}

export const DEFAULT_BG = '/bg-parchemin.jpg'

export const BG_PRESETS = [
  { id: 'parchemin', label: 'Parchemin', url: '/bg-parchemin.jpg' },
]

export const FONTS = [
  { id: 'cinzel', label: 'Cinzel', stack: '"Cinzel", "Cormorant Garamond", serif' },
  { id: 'cormorant', label: 'Cormorant', stack: '"Cormorant Garamond", Georgia, serif' },
  { id: 'eb-garamond', label: 'EB Garamond', stack: '"EB Garamond", Georgia, serif' },
  { id: 'playfair', label: 'Playfair Display', stack: '"Playfair Display", serif' },
  { id: 'im-fell', label: 'IM Fell English', stack: '"IM Fell English", serif' },
  { id: 'pirata', label: 'Pirata One', stack: '"Pirata One", cursive' },
  { id: 'unifraktur', label: 'UnifrakturMaguntia', stack: '"UnifrakturMaguntia", cursive' },
  { id: 'belle-aurore', label: 'La Belle Aurore', stack: '"La Belle Aurore", cursive' },
  { id: 'allura', label: 'Allura (signature)', stack: '"Amsterdam Two", "Allura", cursive' },
  { id: 'great-vibes', label: 'Great Vibes', stack: '"Great Vibes", cursive' },
  { id: 'pinyon-script', label: 'Pinyon Script', stack: '"Pinyon Script", cursive' },
  { id: 'herr-muellerhoff', label: 'Herr Von Muellerhoff', stack: '"Herr Von Muellerhoff", cursive' },
  { id: 'mrs-delafield', label: 'Mrs Saint Delafield', stack: '"Mrs Saint Delafield", cursive' },
  { id: 'dr-sugiyama', label: 'Dr Sugiyama', stack: '"Dr Sugiyama", cursive' },
  { id: 'alex-brush', label: 'Alex Brush', stack: '"Alex Brush", cursive' },
  { id: 'sacramento', label: 'Sacramento', stack: '"Sacramento", cursive' },
  { id: 'dancing-script', label: 'Dancing Script', stack: '"Dancing Script", cursive' },
  { id: 'caveat', label: 'Caveat', stack: '"Caveat", cursive' },
  { id: 'homemade-apple', label: 'Homemade Apple', stack: '"Homemade Apple", cursive' },
]

export function fontStackOf(id) {
  return (FONTS.find((f) => f.id === id) || FONTS[0]).stack
}
