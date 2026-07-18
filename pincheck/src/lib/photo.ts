const MAX_DIMENSION = 1280
const TARGET_QUALITY_STEPS = [0.8, 0.6, 0.45, 0.3]
const TARGET_MAX_BYTES = 120_000

/** Downscales to ~1280px on the long edge and re-encodes as JPEG, stepping down
 * quality until the file lands around the 80-120KB budget (see storage math in spec). */
export async function compressPhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height))
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close?.()

  let blob: Blob | null = null
  for (const quality of TARGET_QUALITY_STEPS) {
    blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
    if (blob && blob.size <= TARGET_MAX_BYTES) break
  }
  if (!blob) throw new Error('Photo compression failed')
  return blob
}
