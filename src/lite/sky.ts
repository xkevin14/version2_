import { projects, services, stops } from '../content'
import { coverDistance, restDistance, SPAN } from '../scene/track'

/** Color y luz de cada escena, en el mismo orden que los objetos de `Lite.tsx`. */
export const SKIES: { stop: number; bg: string; glow: string }[] = [
  ...services.map((_, i) => ({ stop: i + 1, ...stops[i + 1] })),
  ...projects.map((p) => ({ stop: 5, ...p.light })),
  ...[6, 7, 8, 9].map((stop) => ({ stop, ...stops[stop] })),
]

const phone = matchMedia('(pointer: coarse)').matches
/** El fondo va a tamaño real, así que puede llevar dentro la esfera sin que pierda nitidez. */
export const solid = !phone && devicePixelRatio <= 1
/** Caída de la luz: la de la escena 3D (`src/scene/Aura.tsx`). */
const FALL: [number, string][] = [[0, 'ff'], [0.14, 'ff'], [0.2, 'e3'], [0.3, '96'], [0.4, '5e'], [0.5, '36'], [0.6, '1e'], [0.7, '0e'], [0.88, '00']]

/**
 * Pinta de una vez el fondo de una escena: su color, la luz detrás del objeto y el horizonte que marca el piso.
 * Así cada escena es una sola capa opaca en lugar de cinco transparentes. En un teléfono es una imagen estrecha que la gráfica estira,
 * porque solo tiene degradados; en una computadora va entera, porque sin gráfica estirarla cuesta más que pintarla.
 */
export function paintSky(canvas: HTMLCanvasElement, n: number, w: number, h: number, x: number, y: number, ball: { image: HTMLImageElement; size: number } | null = null) {
  const { stop, bg, glow } = SKIES[n]
  const wide = phone ? Math.max(64, Math.ceil(w / 4)) : w
  Object.assign(canvas, { width: wide, height: h })
  const g = canvas.getContext('2d', { alpha: false })!
  const half = stop === 5 ? (h * (w < h ? 2.6 : 7.5)) / (SPAN * (coverDistance(w / h) + 4)) : (7.5 * h) / (SPAN * (restDistance(stop, w / h) + 4))
  g.fillStyle = bg
  g.fillRect(0, 0, wide, h)
  /** Elipse de luz con radios `rx` y `ry`, recortada a su caja. */
  const light = (cx: number, cy: number, rx: number, ry: number, colors: [number, string][], from = cy - ry) => {
    g.save()
    g.scale(wide / w, 1)
    g.beginPath()
    g.rect(cx - rx, from, rx * 2, cy + ry - from)
    g.clip()
    g.translate(cx, cy)
    g.scale(rx, ry)
    const fill = g.createRadialGradient(0, 0, 0, 0, 0, 1)
    for (const [at, color] of colors) fill.addColorStop(at, color)
    g.fillStyle = fill
    g.fillRect(-1, -1, 2, 2)
    g.restore()
  }
  light(x, y, half, half, FALL.map(([at, a]) => [at, glow + a]))
  const floor = y - half + 1.3 * half
  light(x, floor, half * 0.76, half * 0.28, [[0, `${glow}99`], [1, `${glow}00`]], floor)
  light(x, floor - half * 0.004 + 1.5, half, 1.5, [[0, '#ffe2b0cc'], [0.4, glow], [1, `${glow}00`]])
  if (!ball) return
  g.imageSmoothingQuality = 'high'
  g.drawImage(ball.image, x - ball.size / 2, y - ball.size / 2, ball.size, ball.size)
}
