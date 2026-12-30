import { career, services } from '../content'
import { CAREER_STOP, clamp, ease, gap, journey, restCenter, squat, stages } from './track'

type Spot = [number, number, number]
/** Lleva un punto del objeto de una parada a su sitio en la pantalla, en píxeles. */
export type Project = (stop: number, at: Spot) => [x: number, y: number]

/** Borde izquierdo de la lista de etapas en teléfonos, en parte del ancho. Va con el ancho de `.stages li` en los estilos. */
const listAt = () => (squat() ? 0.63 : 0.55)

/** Mueve cada anotación con el punto del objeto que señala. */
export function pinner() {
  const last = new Map<HTMLElement, number>()
  const widths = new Map<string, number>()
  return (project: Project, w: number, h: number) => {
    /** En vertical, el texto va encima o debajo del objeto y una línea lo une con su punto. */
    const lead = (el: HTMLElement, id: string, stop: number, x: number, y: number, tall: [number, number]) => {
      const text = el.firstElementChild as HTMLElement
      const key = `${id} ${w}`
      if (!widths.get(key)) widths.set(key, text.offsetWidth)
      const wide = widths.get(key)!
      const [high, above] = [22, tall[1] > 0]
      const [tx, ty] = project(stop, [tall[0], tall[1], 0])
      const cx = clamp(tx, 14 + wide / 2, w - 14 - wide / 2)
      const cy = clamp(ty, gap.top + high / 2, gap.bottom - high / 2 - 4)
      // La línea llega al borde del texto, no a su centro.
      const [dx, dy] = [clamp(x, cx - wide / 2 + 8, cx + wide / 2 - 8) - x, cy + (above ? high / 2 : -high / 2) - y]
      el.style.setProperty('--len', `${Math.hypot(dx, dy)}px`)
      el.style.setProperty('--turn', `${Math.atan2(dy, dx)}rad`)
      el.style.setProperty('--tx', `${cx - x - wide / 2}px`)
      el.style.setProperty('--ty', `calc(${cy - y}px - 50%)`)
    }
    /** En teléfonos, las etapas forman una lista a la derecha de la columna: cada una junto a su punto, sin pisar a la siguiente. */
    const list = () => {
      const dots = career.map((c) => project(CAREER_STOP, c.at))
      // La lista viaja con la columna cuando se pasa de sección.
      const shift = project(CAREER_STOP, [0, 0, 0])[1] - restCenter(CAREER_STOP, w / h)[1] * h
      const x = w * listAt()
      const tops = dots.map(([, y]) => y)
      const tall = (i: number) => stages.tall[i] ?? 0
      // La primera etapa es la de abajo. Se reparte hacia abajo y, si se pasa del hueco, se recoge hacia arriba.
      for (let i = tops.length - 1, y = stages.top + shift; i >= 0; i--) {
        tops[i] = Math.max(tops[i], y)
        y = tops[i] + tall(i) + stages.air
      }
      for (let i = 0, y = stages.bottom + shift; i < tops.length; i++) {
        tops[i] = Math.min(tops[i], y - tall(i))
        y = tops[i] - stages.air
      }
      career.forEach((_, i) => {
        const el = document.getElementById(`etapa-${i}`)
        if (!el) return
        const [dx, dy] = [dots[i][0] - x, dots[i][1] - tops[i]]
        el.style.transform = `translate(${x}px, ${tops[i]}px)`
        el.style.setProperty('--dx', `${dx}px`)
        el.style.setProperty('--dy', `${dy}px`)
        el.style.setProperty('--len', `${Math.hypot(dx, dy)}px`)
        el.style.setProperty('--turn', `${Math.atan2(-dy, -dx)}rad`)
      })
    }
    const pin = (id: string, stop: number, at: Spot, shown: number, tall?: [number, number]) => {
      const el = document.getElementById(id)
      if (!el) return
      if (last.get(el) !== shown) {
        el.style.opacity = String(shown)
        // Invisible, no necesita capa propia: la gráfica la recompondría en cada cuadro para nada.
        el.style.willChange = shown === 0 ? 'auto' : ''
      }
      last.set(el, shown)
      if (shown === 0) return
      const [x, y] = project(stop, at)
      el.style.transform = `translate(${x}px, ${y}px)`
      if (tall && w <= h) lead(el, id, stop, x, y, tall)
    }
    services.forEach((s, i) => {
      const near = 1 - ease(Math.abs(journey.stop - i - 1), 0.12, 0.3)
      s.notes.forEach((note, n) => pin(`nota-${i}-${n}`, i + 1, note.at, near, note.tall))
    })
    const near = 1 - ease(Math.abs(journey.stop - CAREER_STOP), 0.12, 0.3)
    career.forEach((c, i) => pin(`etapa-${i}`, CAREER_STOP, c.at, near * ease(journey.column - i, 0.55, 0.95)))
    if (near > 0 && (w <= h || squat())) list()
  }
}
