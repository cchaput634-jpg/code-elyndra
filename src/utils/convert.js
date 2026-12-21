import jsPDF from 'jspdf'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

export const EXPORT_FORMATS = [
  { id: 'pdf', label: 'PDF', ext: 'pdf', mime: 'application/pdf' },
  { id: 'jpeg', label: 'JPEG', ext: 'jpg', mime: 'image/jpeg' },
  { id: 'png', label: 'PNG', ext: 'png', mime: 'image/png' },
]

export function formatMeta(formatId) {
  return EXPORT_FORMATS.find((f) => f.id === formatId) || EXPORT_FORMATS[0]
}

export function stripExtension(name = 'document') {
  return String(name).replace(/\.[^.]+$/, '') || 'document'
}

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function canvasToBlob(canvas, mime, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error(`Impossible de générer le fichier (${mime})`))
      },
      mime,
      quality,
    )
  })
}

function flattenOnWhite(sourceCanvas) {
  const out = document.createElement('canvas')
  out.width = sourceCanvas.width
  out.height = sourceCanvas.height
  const ctx = out.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, out.width, out.height)
  ctx.drawImage(sourceCanvas, 0, 0)
  return out
}

// Converts an HTMLCanvasElement (from PresetView's html2canvas) into a Blob
// in the requested format ('pdf', 'jpeg', or 'png').
export async function canvasToExport(canvas, formatId = 'pdf', orientation = 'portrait') {
  const meta = formatMeta(formatId)
  if (meta.id === 'pdf') {
    // Flatten on white and embed as high-quality JPEG so parchment A4 PDFs
    // stay ~350 KB/page instead of ~7 MB/page as PNG.
    const flat = flattenOnWhite(canvas)
    const img = flat.toDataURL('image/jpeg', 0.92)
    const pdf = new jsPDF({
      orientation: orientation === 'landscape' ? 'landscape' : 'portrait',
      unit: 'pt',
      format: 'a4',
    })
    const pageWpt = pdf.internal.pageSize.getWidth()
    const pageHpt = pdf.internal.pageSize.getHeight()
    pdf.addImage(img, 'JPEG', 0, 0, pageWpt, pageHpt)
    const blob = pdf.output('blob')
    return { blob, mime: meta.mime, ext: meta.ext }
  }

  if (meta.id === 'jpeg') {
    const flat = flattenOnWhite(canvas)
    const blob = await canvasToBlob(flat, meta.mime, 0.92)
    return { blob, mime: meta.mime, ext: meta.ext }
  }

  const blob = await canvasToBlob(canvas, meta.mime)
  return { blob, mime: meta.mime, ext: meta.ext }
}

// Returns the target format IDs available to convert a document of a given MIME type.
export function availableTargetFormats(mime) {
  if (!mime) return []
  if (mime === 'application/pdf') return ['jpeg', 'png']
  if (mime === 'image/jpeg' || mime === 'image/jpg') return ['png', 'pdf']
  if (mime === 'image/png') return ['jpeg', 'pdf']
  if (mime.startsWith('image/')) return ['jpeg', 'png', 'pdf']
  return []
}

async function loadImageFromSrc(src) {
  const res = await fetch(src)
  if (!res.ok) throw new Error(`Impossible de charger le fichier (${res.status})`)
  const blob = await res.blob()
  const objectUrl = URL.createObjectURL(blob)
  try {
    return await new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error("Impossible de décoder l'image"))
      img.src = objectUrl
    })
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

let pdfjsPromise = null
async function getPdfJs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import('pdfjs-dist').then((lib) => {
      lib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl
      return lib
    })
  }
  return pdfjsPromise
}

// Renders every page of a PDF (File/Blob, ArrayBuffer, or URL string) into
// crisp JPEG data URLs so multi-page PDFs can be split across preset pages.
export async function renderPdfToDataUrls(source, scale = 1.8) {
  const pdfjsLib = await getPdfJs()
  let data
  if (typeof source === 'string') {
    const res = await fetch(source)
    if (!res.ok) throw new Error(`Impossible de charger le PDF (${res.status})`)
    data = await res.arrayBuffer()
  } else if (source instanceof Blob) {
    data = await source.arrayBuffer()
  } else {
    data = source
  }
  const pdf = await pdfjsLib.getDocument({ data }).promise
  const urls = []
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum)
    const viewport = page.getViewport({ scale })
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(viewport.width)
    canvas.height = Math.ceil(viewport.height)
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    await page.render({ canvasContext: ctx, viewport }).promise
    urls.push(canvas.toDataURL('image/jpeg', 0.92))
  }
  return urls
}

// Converts an existing document (PDF or image) to the requested target format
// ('jpeg', 'png', or 'pdf'). Returns an array of converted files
// [{ blob, name, mime, size }] (multiple items for multi-page PDF -> image).
export async function convertDocument(doc, targetFormatId) {
  const meta = formatMeta(targetFormatId)
  const baseName = stripExtension(doc.name || 'document')

  if (doc.mime === 'application/pdf') {
    if (meta.id === 'pdf') {
      throw new Error('Le document est déjà au format PDF.')
    }
    const pdfjsLib = await getPdfJs()
    const res = await fetch(doc.src)
    if (!res.ok) throw new Error(`Impossible de charger le PDF (${res.status})`)
    const data = await res.arrayBuffer()
    const pdf = await pdfjsLib.getDocument({ data }).promise
    const results = []

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum)
      const viewport = page.getViewport({ scale: 2 })
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      const ctx = canvas.getContext('2d')
      if (meta.id === 'jpeg') {
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
      }
      await page.render({ canvasContext: ctx, viewport }).promise
      const blob = await canvasToBlob(
        canvas,
        meta.mime,
        meta.id === 'jpeg' ? 0.92 : undefined,
      )
      const fileName =
        pdf.numPages > 1
          ? `${baseName}-p${pageNum}.${meta.ext}`
          : `${baseName}.${meta.ext}`
      results.push({ blob, name: fileName, mime: meta.mime, size: blob.size })
    }

    return results
  }

  if (doc.mime?.startsWith('image/')) {
    const img = await loadImageFromSrc(doc.src)
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth || img.width
    canvas.height = img.naturalHeight || img.height
    const ctx = canvas.getContext('2d')
    if (meta.id === 'jpeg' || meta.id === 'pdf') {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    ctx.drawImage(img, 0, 0)

    if (meta.id === 'pdf') {
      const wPt = canvas.width * 0.75
      const hPt = canvas.height * 0.75
      const orientation = wPt > hPt ? 'landscape' : 'portrait'
      const pdf = new jsPDF({
        orientation,
        unit: 'pt',
        format: [wPt, hPt],
      })
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, wPt, hPt)
      const blob = pdf.output('blob')
      return [{ blob, name: `${baseName}.pdf`, mime: meta.mime, size: blob.size }]
    }

    const blob = await canvasToBlob(
      canvas,
      meta.mime,
      meta.id === 'jpeg' ? 0.92 : undefined,
    )
    return [{ blob, name: `${baseName}.${meta.ext}`, mime: meta.mime, size: blob.size }]
  }

  throw new Error('Format source non pris en charge pour la conversion.')
}
