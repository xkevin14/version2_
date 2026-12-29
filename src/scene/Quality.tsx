import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { modest } from '../device'
import { journey } from './track'

export type Level = { dpr: number; light: boolean }

/** Millones de puntos que se dibujan en cada nivel, en computadoras: de ellos depende lo que cuesta un cuadro. */
const POINTS = [8.3, 4.7, 3.3, 2.1]

/**
 * Niveles de mejor a más liviano. Primero se quita el desenfoque de los cristales y solo después baja la resolución,
 * con un mínimo por debajo del cual los objetos y la esfera se ven pixelados.
 */
export function levels(phone: boolean): Level[] {
  const own = window.devicePixelRatio
  const area = (window.innerWidth * window.innerHeight) / 1e6
  // En un teléfono, de 2.5 a 3 puntos por píxel el ojo no nota la diferencia y la gráfica dibuja casi la mitad más.
  // En computadoras se dibuja de más y se reduce, para limpiar los bordes finos, hasta donde alcanza el presupuesto.
  const fit = (points: number) => Math.round(Math.min(2, Math.max(0.75, Math.sqrt(points / area))) * 100) / 100
  const steps = [...new Set(phone ? [2.5, 2, 1.6].map((d) => Math.min(own, d)) : POINTS.map(fit))]
  return [...(phone ? [] : [{ dpr: steps[0], light: false }]), ...steps.map((dpr) => ({ dpr, light: true }))]
}

/** Una gráfica de gama media empieza sin desenfoques y con una resolución que ya mueve con soltura: bajar en marcha se nota. */
export const firstLevel = (steps: Level[], phone: boolean) => (modest() ? Math.min(phone ? 1 : 3, steps.length - 1) : 0)

/** Tiempo de cada medición, en segundos. */
const WINDOW = 1
/** Cuadros por segundo por debajo de los cuales la escena se ve a tirones. */
const POOR = 24
/** Al deslizar, por debajo de esto se baja un nivel. */
const FLUID = 52
/** Y por debajo de esto, ya en el último nivel, la versión ligera va mucho más suelta. Queda por debajo de 30, que es el tope de algunos teléfonos al ahorrar batería. */
const ROUGH = 28
/** Mediciones buenas seguidas para devolver un nivel. */
const CALM = 6

/**
 * Mide la fluidez real: baja un nivel si la lentitud se mantiene y lo devuelve una vez si fue pasajera.
 * Antes de pasar a la versión ligera se prueban todos los niveles.
 */
export function Quality({ level, best, last, onChange, onGiveUp }: { level: number; best: number; last: number; onChange: (level: number) => void; onGiveUp: () => void }) {
  const f = useRef({ frames: [] as number[], time: 0, slow: 0, good: 0, level, before: null as { level: number; fps: number } | null, raised: false, done: false, at: 0, trip: [] as number[], bad: 0, poor: 0, tired: false }).current

  useFrame((_, delta) => {
    if (f.level !== level) Object.assign(f, { level, frames: [], time: 0, slow: 0, good: 0, trip: [], bad: 0, poor: 0 })
    // Donde más sufre un equipo es al deslizar: cada viaje se mide aparte.
    const at = journey.stop + journey.project
    // El final del recorrido, casi parado, ya no cuenta.
    const moves = Math.abs(at - f.at) > 1e-3
    f.at = at
    if (moves && delta < 1) f.trip.push(delta)
    const { trip } = f
    const time = trip.reduce((a, b) => a + b, 0)
    // Quien avanza sin parar encadena un viaje con otro: se mide por tramos.
    if (moves && time < 1.2) return
    f.trip = []
    if (time > 0.4 && trip.length > 2) {
      // Un tirón suelto no es lentitud: lo da cualquier otro programa del equipo.
      const fps = (trip.length - 1) / (time - Math.max(...trip))
      f.bad = fps < FLUID ? f.bad + 1 : 0
      f.poor = fps < ROUGH ? f.poor + 1 : 0
      if (!f.done && level < last && (f.bad >= 2 || f.poor)) {
        f.raised = true
        return onChange(level + 1)
      }
      if (level === last && f.poor >= 3 && !f.tired) {
        f.tired = true
        return onGiveUp()
      }
    }
    if (moves) return
    // Un salto largo es una pausa (otra pestaña, una sección sin 3D), no lentitud.
    if (f.done || delta > 0.4) return
    f.frames.push(delta)
    f.time += delta
    if (f.time < WINDOW) return
    // El cuadro central no se deja engañar por un tirón suelto, como el de preparar una maqueta.
    const fps = 1 / f.frames.sort((a, b) => a - b)[f.frames.length >> 1]
    f.frames = []
    f.time = 0
    const { before } = f
    f.before = null
    // Si bajar no sirvió, el límite es del aparato (ahorro de batería a 30 cuadros): se devuelve la nitidez.
    if (before && before.fps > 28 && before.fps < 33 && fps < before.fps * 1.08) {
      f.done = true
      return onChange(before.level)
    }
    f.slow = fps < 45 ? f.slow + 1 : 0
    f.good = fps > 56 ? f.good + 1 : 0
    // Si va a tirones no se tantea: baja al mínimo de una vez.
    const poor = fps < POOR
    if (f.slow >= (poor ? 2 : 3)) {
      if (level < last) {
        f.before = { level, fps }
        return onChange(poor ? last : level + 1)
      }
      // Ni con lo mínimo se mueve: sigue la versión ligera, que tiene el mismo diseño y no cambia nada de sitio.
      if (poor) {
        f.done = true
        onGiveUp()
      }
    } else if (f.good >= CALM && level > best && !f.raised) {
      f.raised = true
      onChange(level - 1)
    }
  })
  return null
}
