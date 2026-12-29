/**
 * Animaciones ya dibujadas (`npm run dibujos`). Cada una es una imagen con los recortes que cambian de un paso a otro y una ficha
 * que dice dónde va cada uno, sobre nada o sobre el dibujo final. Así llevan muchos pasos a buena resolución sin ocupar más memoria.
 */
type Patch = [sx: number, sy: number, w: number, h: number, x: number, y: number]
type Sheet = { w: number; h: number; frames: [base: 0 | 1, ...Patch[]][] }
type Reel = { sheet: Sheet; image: ImageBitmap; base: HTMLCanvasElement; scale: number }

/** Los pasos se componen en memoria y a la gráfica solo sube el que se ve: subir la imagen entera, de decenas de megas, la detendría. */
const pen = (canvas: HTMLCanvasElement) => canvas.getContext('2d', { willReadFrequently: true })!

const reels = new Map<string, Reel | 'coming'>()

const { deviceMemory = 8 } = navigator as Navigator & { deviceMemory?: number }
/** Hay una copia a tres cuartos para pantallas pequeñas, teléfonos y equipos con poca memoria. Los recortes miden múltiplos de 16: encaja exacta. */
const MEDIUM = 0.75
/** Ancho de los pasos respecto al del dibujo final. */
const SHARE = 0.75
const phone = matchMedia('(pointer: coarse)').matches
const fitting = (wide: number, sheet: number) => (phone || deviceMemory <= 4 || (wide * devicePixelRatio) / sheet <= 1 ? MEDIUM : 1)

async function bring(name: string, still: HTMLImageElement, wide: number): Promise<Reel> {
  const get = async (end: string) => {
    const answer = await fetch(`/drawn/${name}-pasos${end}`)
    if (!answer.ok) throw new Error(`Falta la animación ${name}`)
    return answer
  }
  const scale = fitting(wide, still.naturalWidth * SHARE)
  const [sheet, image] = await Promise.all([
    get('.json').then((r) => r.json() as Promise<Sheet>),
    // Se descomprime aparte y queda en memoria: descomprimirla al usarla detendría la animación.
    get(scale < 1 ? '-media.webp' : '.webp').then((r) => r.blob()).then((b) => createImageBitmap(b)),
    still.decode().catch(() => {}),
  ])
  const base = Object.assign(document.createElement('canvas'), { width: sheet.w * scale, height: Math.round(sheet.h * scale) })
  const g = pen(base)
  g.imageSmoothingQuality = 'high'
  g.drawImage(still, 0, 0, base.width, base.height)
  return { sheet, image, base, scale }
}

/** Pide la animación si aún no está. `wide` es el ancho con el que se verá, en píxeles de la página. */
export function load(name: string, still: HTMLImageElement, wide: number) {
  if (reels.has(name)) return
  reels.set(name, 'coming')
  bring(name, still, wide).then(
    (reel) => (reels.get(name) === 'coming' ? void reels.set(name, reel) : reel.image.close()),
    // Sin animación queda el dibujo final. Se vuelve a pedir la próxima vez que haga falta.
    () => void setTimeout(() => reels.get(name) === 'coming' && reels.delete(name), 5000),
  )
}

/** Devuelve la memoria de las animaciones que ya quedaron lejos. */
export function keepOnly(names: Set<string>) {
  for (const [name, reel] of reels) {
    if (names.has(name)) continue
    if (reel !== 'coming') reel.image.close()
    reels.delete(name)
  }
}

const drawn = new WeakMap<HTMLCanvasElement, string>()
/** Dibuja la animación en el momento `p`, de 0 a 1. Dice si había algo que dibujar. */
export function show(name: string, canvas: HTMLCanvasElement, p: number) {
  const reel = reels.get(name)
  if (!reel || reel === 'coming') return false
  const { sheet, image, base, scale } = reel
  const i = Math.round(p * (sheet.frames.length - 1))
  const key = `${name} ${i} ${scale}`
  if (drawn.get(canvas) === key) return true
  drawn.set(canvas, key)
  if (canvas.width !== base.width || canvas.height !== base.height) Object.assign(canvas, { width: base.width, height: base.height })
  const g = pen(canvas)
  const [under, ...patches] = sheet.frames[i]
  g.clearRect(0, 0, canvas.width, canvas.height)
  if (under) g.drawImage(base, 0, 0)
  for (const patch of patches) {
    const [sx, sy, w, h, x, y] = patch.map((n) => n * scale)
    if (under) g.clearRect(x, y, w, h)
    g.drawImage(image, sx, sy, w, h, x, y, w, h)
  }
  return true
}
