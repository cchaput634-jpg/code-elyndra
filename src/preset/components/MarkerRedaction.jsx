import { useMemo } from 'react'

// Simple deterministic PRNG (mulberry32) so each redaction stroke keeps the exact
// same organic felt-tip texture across renders and PDF/image exports.
function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hashSeed(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

// Builds one slightly wavy, chisel-tipped felt-marker pass spanning [x0..x1] at [yTop..yBot].
function buildPassPath(x0, x1, yTop, yBot, rand, jitterY = 1.4, slant = 2.5) {
  const width = Math.max(4, x1 - x0)
  const segments = Math.max(3, Math.min(14, Math.round(width / 36)))
  const dx = width / segments

  // Slight chisel-tip bevel at left and right ends
  const leftSlant = (rand() - 0.5) * slant * 2
  const rightSlant = (rand() - 0.5) * slant * 2

  const topPts = []
  const botPts = []
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const px = x0 + dx * i
    const jyTop = (rand() - 0.5) * jitterY * 2
    const jyBot = (rand() - 0.5) * jitterY * 2
    // Subtle slight hand-arc across long strokes
    const arc = Math.sin(t * Math.PI) * ((rand() - 0.5) * 1.1)
    topPts.push([px + (i === 0 ? leftSlant : i === segments ? rightSlant : 0), yTop + jyTop + arc])
    botPts.push([px - (i === 0 ? leftSlant : i === segments ? rightSlant : 0), yBot + jyBot + arc])
  }

  let d = `M ${topPts[0][0].toFixed(1)} ${topPts[0][1].toFixed(1)}`
  for (let i = 1; i < topPts.length; i++) {
    const prev = topPts[i - 1]
    const cur = topPts[i]
    const mx = ((prev[0] + cur[0]) / 2).toFixed(1)
    const my = ((prev[1] + cur[1]) / 2).toFixed(1)
    d += ` Q ${prev[0].toFixed(1)} ${prev[1].toFixed(1)} ${mx} ${my}`
  }
  const lastTop = topPts[topPts.length - 1]
  d += ` L ${lastTop[0].toFixed(1)} ${lastTop[1].toFixed(1)}`

  // Right chisel cap (slightly rounded/organic)
  const lastBot = botPts[botPts.length - 1]
  const capRX = (lastTop[0] + lastBot[0]) / 2 + (1.2 + rand() * 1.8)
  const capRY = (lastTop[1] + lastBot[1]) / 2
  d += ` Q ${capRX.toFixed(1)} ${capRY.toFixed(1)} ${lastBot[0].toFixed(1)} ${lastBot[1].toFixed(1)}`

  for (let i = botPts.length - 2; i >= 0; i--) {
    const prev = botPts[i + 1]
    const cur = botPts[i]
    const mx = ((prev[0] + cur[0]) / 2).toFixed(1)
    const my = ((prev[1] + cur[1]) / 2).toFixed(1)
    d += ` Q ${prev[0].toFixed(1)} ${prev[1].toFixed(1)} ${mx} ${my}`
  }
  const firstBot = botPts[0]
  d += ` L ${firstBot[0].toFixed(1)} ${firstBot[1].toFixed(1)}`

  // Left chisel cap
  const capLX = (topPts[0][0] + firstBot[0]) / 2 - (1.2 + rand() * 1.8)
  const capLY = (topPts[0][1] + firstBot[1]) / 2
  d += ` Q ${capLX.toFixed(1)} ${capLY.toFixed(1)} ${topPts[0][0].toFixed(1)} ${topPts[0][1].toFixed(1)} Z`

  return d
}

// Builds a thin horizontal dry-fiber streak inside a marker pass so it reads as real ink,
// not a flat digital rectangle. Pure SVG path -> 100% html2canvas compatible.
function buildStreakPath(x0, x1, y, thickness, rand) {
  const start = x0 + (x1 - x0) * (0.04 + rand() * 0.25)
  const end = x1 - (x1 - x0) * (0.04 + rand() * 0.25)
  if (end - start < 10) return null
  const midX = (start + end) / 2
  const drift = (rand() - 0.5) * 1.6
  return (
    `M ${start.toFixed(1)} ${(y - thickness / 2).toFixed(1)} ` +
    `Q ${midX.toFixed(1)} ${(y + drift - thickness / 2).toFixed(1)} ${end.toFixed(1)} ${(y - thickness / 2).toFixed(1)} ` +
    `L ${end.toFixed(1)} ${(y + thickness / 2).toFixed(1)} ` +
    `Q ${midX.toFixed(1)} ${(y + drift + thickness / 2).toFixed(1)} ${start.toFixed(1)} ${(y + thickness / 2).toFixed(1)} Z`
  )
}

export default function MarkerRedaction({
  redaction,
  censorMode = false,
  isExport = false,
  isPreview = false,
  onRemove,
}) {
  const { id, x, y, w, h, seed } = redaction
  const pad = 6

  const layers = useMemo(() => {
    const rand = mulberry32(seed || hashSeed(id || 'preview'))
    const safeW = Math.max(6, w)
    const safeH = Math.max(6, h)

    // Number of overlapping horizontal felt-tip marker passes based on height
    const passCount = safeH <= 26 ? 1 : Math.min(12, Math.max(2, Math.ceil(safeH / 18)))
    const bandH = safeH / passCount
    const overlap = passCount > 1 ? Math.min(5, bandH * 0.28) : 0

    const bleedPasses = []
    const mainPasses = []
    const corePasses = []
    const streaks = []

    for (let i = 0; i < passCount; i++) {
      const overshootL = (rand() - 0.35) * 4.5
      const overshootR = (rand() - 0.35) * 4.5
      const px0 = pad - overshootL
      const px1 = pad + safeW + overshootR
      const pyTop = pad + i * bandH - (i === 0 ? 0.5 : overlap)
      const pyBot = pad + (i + 1) * bandH + (i === passCount - 1 ? 0.5 : overlap)

      // Subtle ink bleed halo soaking into parchment
      bleedPasses.push(
        buildPassPath(px0 - 1.2, px1 + 1.2, pyTop - 1, pyBot + 1, rand, 1.8, 2.8),
      )
      // Main felt-tip stroke
      mainPasses.push(
        buildPassPath(px0, px1, pyTop, pyBot, rand, 1.3, 2.4),
      )
      // Darker saturated center pass (marker double-inked core)
      const insetY = Math.min(2.2, (pyBot - pyTop) * 0.18)
      corePasses.push(
        buildPassPath(px0 + 1.5, px1 - 1.5, pyTop + insetY, pyBot - insetY, rand, 0.9, 1.6),
      )

      // 1-2 faint dry-marker fiber streaks per pass
      const streakCount = safeW > 60 ? 2 : 1
      for (let s = 0; s < streakCount; s++) {
        const sy = pyTop + (pyBot - pyTop) * (0.22 + rand() * 0.56)
        const st = buildStreakPath(px0 + 4, px1 - 4, sy, 0.9 + rand() * 1.1, rand)
        if (st) streaks.push(st)
      }
    }

    // Slight natural hand tilt for single-line redactions
    const tilt = passCount === 1 ? (rand() - 0.5) * 0.9 : (rand() - 0.5) * 0.35

    return { bleedPasses, mainPasses, corePasses, streaks, tilt }
  }, [id, w, h, seed])

  const svgW = Math.max(6, w) + pad * 2
  const svgH = Math.max(6, h) + pad * 2

  return (
    <div
      className={`censor-stroke ${censorMode && !isExport && !isPreview ? 'is-interactive' : ''} ${isPreview ? 'is-preview' : ''}`}
      style={{
        left: x - pad,
        top: y - pad,
        width: svgW,
        height: svgH,
        transform: `rotate(${layers.tilt.toFixed(2)}deg)`,
      }}
      onMouseDown={(e) => {
        if (censorMode && !isExport && !isPreview && e.button === 2) {
          e.preventDefault()
          e.stopPropagation()
          onRemove?.(id)
        }
      }}
      onContextMenu={(e) => {
        if (censorMode && !isExport && !isPreview) {
          e.preventDefault()
          e.stopPropagation()
          onRemove?.(id)
        }
      }}
      title={censorMode && !isExport && !isPreview ? 'Clic droit ou × pour retirer cette censure' : undefined}
    >
      <svg
        width={svgW}
        height={svgH}
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="censor-svg"
        aria-hidden="true"
      >
        {layers.bleedPasses.map((d, i) => (
          <path key={`b-${i}`} d={d} fill="#181512" fillOpacity={isPreview ? 0.22 : 0.36} />
        ))}
        {layers.mainPasses.map((d, i) => (
          <path key={`m-${i}`} d={d} fill="#11100f" fillOpacity={isPreview ? 0.65 : 0.94} />
        ))}
        {layers.corePasses.map((d, i) => (
          <path key={`c-${i}`} d={d} fill="#070707" fillOpacity={isPreview ? 0.5 : 0.9} />
        ))}
        {layers.streaks.map((d, i) => (
          <path key={`s-${i}`} d={d} fill="#2d2924" fillOpacity={isPreview ? 0.18 : 0.3} />
        ))}
      </svg>

      {censorMode && !isExport && !isPreview && onRemove ? (
        <button
          type="button"
          className="censor-remove-btn"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation()
            onRemove(id)
          }}
          title="Retirer cette censure"
          aria-label="Retirer cette censure"
        >
          ×
        </button>
      ) : null}
    </div>
  )
}
