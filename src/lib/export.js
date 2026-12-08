import { t } from './i18n.js'

// Rasterize the board svg string to a PNG blob via an off-screen image and canvas.
export function svgToPng(svgString, width, height, scale = 2) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' }))
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = width * scale
      canvas.height = height * scale
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error(t('exportFailed')))), 'image/png')
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error(t('renderFailed')))
    }
    img.src = url
  })
}

export function download(blob, name) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export async function copyPng(blobPromise) {
  if (!navigator.clipboard || !window.ClipboardItem) throw new Error(t('clipboardUnsupported'))
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobPromise })])
}
