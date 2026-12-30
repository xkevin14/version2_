import { stops } from '../content'
import { live, reducedMotion, softMotion } from '../state'

/** El recorrido y los encuadres, sin motor 3D: los comparten la escena y la versión ligera. */
export const FOV = 35
export const SPAN = 2 * Math.tan((FOV * Math.PI) / 360)
export const PROJECTS_STOP = 5
export const CAREER_STOP = 7
/** Lo que tarda en subir cada tramo de la columna, en segundos. */
const STAGE = 0.62
export const LAST = stops.length - 2

export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Se acerca a `goal` al mismo ritmo sea cual sea la velocidad del equipo. */
export const damp = (x: number, goal: number, speed: number, dt: number) => lerp(x, goal, 1 - Math.exp(-speed * dt))
export const ease = (x: number, a = 0, b = 1) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Posición del recorrido, de 0 (portada) a 9 (contacto), suavizada. */
export const journey = { stop: 0, project: 0, column: 1 }

/** En pantallas verticales, hueco libre entre los textos: altura en pantalla y alejamiento para caber en él. */
export const slots: Record<number, { y: number; zoom: number; goal: { y: number; zoom: number } }> = {}
/** Ese mismo hueco en los servicios, en píxeles: arriba, el título; abajo, las pestañas. */
export const gap = { top: 0, bottom: 0 }
/** Teléfono acostado: ancho, pero sin altura para el diseño de escritorio. La misma condición que en los estilos. */
const low = window.matchMedia('(max-height: 500px) and (min-aspect-ratio: 1/1)')
export const squat = () => low.matches
/** En teléfonos, sitio de las etapas de la trayectoria entre el título y el texto, y lo que ocupa cada una, en píxeles. */
export const stages = { top: 0, bottom: 0, tall: [] as number[], air: 10, tight: '' }
const LAYOUT: [stops: number[], view: string, above: string | null, below: string][] = [
  [[1, 2, 3, 4], '.services-view', '.title', '.tabs'],
  [[6], '.prepare-view', null, '.title'],
  [[7], '.career-view', '.title', '.career-copy'],
  [[8], '.process-view', '.title', '.stairs'],
  [[9], '.contact', null, '.title'],
]

/** Altura de un elemento dentro de otro, sin contar los desplazamientos de las animaciones en marcha. */
function within(el: HTMLElement, box: HTMLElement) {
  let y = 0
  for (let at: HTMLElement | null = el; at && at !== box; at = at.offsetParent as HTMLElement | null) y += at.offsetTop
  return y
}

export function measureSlots(w: number, h: number) {
  const header = document.querySelector('.header')?.clientHeight ?? 64
  if (squat()) {
    const box = document.querySelector<HTMLElement>('.career-view')
    if (!box) return
    stages.tall = [...box.querySelectorAll<HTMLElement>('.stages li')].map((li) => li.offsetHeight)
    return void Object.assign(stages, { top: header, bottom: box.offsetHeight - parseFloat(getComputedStyle(box).paddingBottom) })
  }
  for (const [ids, view, above, below] of LAYOUT) {
    const box = document.querySelector<HTMLElement>(view)
    const end = box?.querySelector<HTMLElement>(below)
    if (!box || !end) continue
    const roof = above ? [...box.querySelectorAll<HTMLElement>(above)].at(-1) : null
    const top = above ? (roof ? within(roof, box) + roof.offsetHeight : 0) : header
    if (ids[0] === CAREER_STOP) {
      stages.tall = [...box.querySelectorAll<HTMLElement>('.stages li')].map((li) => li.offsetHeight)
      const need = stages.tall.reduce((sum, x) => sum + x + stages.air, 0)
      // Si las etapas no caben separadas, el texto de apoyo les deja su sitio mientras no cambie la pantalla.
      if (within(end, box) - top < need) stages.tight = `${w} ${h}`
      box.toggleAttribute('data-tight', stages.tight === `${w} ${h}`)
      Object.assign(stages, { top, bottom: within(end, box) - stages.air })
    }
    const room = within(end, box) - top
    if (ids[0] === 1) Object.assign(gap, { top, bottom: top + room })
    // La columna es más alta que ancha y deja aire bajo el título y sitio al texto de su base.
    const [air, tail] = [14, 78]
    const goal = ids[0] === CAREER_STOP ? { y: 0.5 - (top + air + (room - tail) / 2) / h, zoom: Math.max(0.85, (0.82 * w) / Math.max(room - tail, 120)) } : room < 70 ? { y: 1.2, zoom: 1.5 } : { y: 0.5 - (top + room / 2) / h, zoom: Math.max(1.22, (1.02 * w) / room) }
    for (const i of ids) {
      if (slots[i]) slots[i].goal = goal
      else slots[i] = { ...goal, goal }
    }
  }
}

export function advance(dt: number) {
  for (const s of Object.values(slots)) {
    s.y = damp(s.y, s.goal.y, 9, dt)
    s.zoom = damp(s.zoom, s.goal.zoom, 9, dt)
  }
  const { stop, scene } = live.goal
  const { pull } = live
  if (reducedMotion) {
    journey.stop = stop
    journey.project = scene + 0.55
    journey.column = 4
    return
  }
  // Un salto largo desde el menú empieza en la parada de al lado, sin repasar todo el recorrido.
  if (Math.abs(stop - journey.stop) > 1.6) {
    const from = stop - Math.sign(stop - journey.stop)
    journey.stop = from
    journey.project = from < PROJECTS_STOP || stop < PROJECTS_STOP ? 0 : 4
    speed.stop = speed.project = 0
  }
  const project = stop < PROJECTS_STOP ? 0 : stop > PROJECTS_STOP ? 4 : scene + 0.55
  // Con el dedo puesto la escena va pegada a él; al soltar, termina el viaje a la vez que la página.
  follow('project', project + pull.project, pull.on ? 0.09 : 0.46, dt)
  follow('stop', stop + pull.stop, pull.on ? 0.09 : 0.38, dt)
  // La columna se levanta al llegar desde arriba; al volver desde abajo ya está en pie.
  if (Math.abs(journey.stop - CAREER_STOP) > 0.9) journey.column = journey.stop > CAREER_STOP ? 4 : 1
  else if (stop === CAREER_STOP && journey.stop > CAREER_STOP - 0.45) journey.column = Math.min(4, journey.column + dt / STAGE)
}

const speed = { stop: 0, project: 0 }
/** Muelle sin rebote: llega solo a su sitio y cambia de destino sin saltos. */
function follow(key: keyof typeof speed, goal: number, time: number, dt: number) {
  const w = 2 / time
  const away = journey[key] - goal
  const pull = (speed[key] + w * away) * dt
  const fall = Math.exp(-w * dt)
  speed[key] = (speed[key] - w * pull) * fall
  // Al volver al principio con impulso se pasaría de largo, y antes de la portada no hay escena.
  journey[key] = Math.max(0, goal + (away + pull) * fall)
  if (Math.abs(journey[key] - goal) < 5e-4 && Math.abs(speed[key]) < 1e-3) journey[key] = goal
}

/** Encuadre de cada parada: giro, altura y desplazamiento en pantalla. */
export const shots: { az: number; el: number; x: number; y: number; zoom?: number; tall?: [y: number, zoom: number, x?: number] }[] = [
  { az: -0.3, el: 0.06, x: 0.37, y: -0.05, zoom: 3.3, tall: [0.16, 3.1] },
  { az: -0.55, el: 0.22, x: 0.24, y: 0.15, zoom: 1.36, tall: [0.16, 1.5] },
  { az: 0.42, el: 0.08, x: 0.24, y: 0.15, zoom: 1.36, tall: [0.16, 1.5] },
  { az: -0.5, el: 0.24, x: 0.24, y: 0.15, zoom: 1.36, tall: [0.16, 1.5] },
  { az: 0.35, el: 0.1, x: 0.24, y: 0.15, zoom: 1.36, tall: [0.16, 1.5] },
  { az: 0, el: 0, x: 0, y: 0 },
  { az: -0.4, el: 0.2, x: 0.27, y: -0.01, zoom: 1.12, tall: [0.31, 1.62] },
  { az: -0.32, el: 0.1, x: 0.14, y: -0.01, zoom: 1.22, tall: [0.2, 1.1, -0.24] },
  { az: -0.5, el: 0.42, x: 0.2, y: 0.17, zoom: 1.5, tall: [0.2, 1.5] },
  { az: 0.24, el: 0.08, x: -0.235, y: 0.185, zoom: 1.4, tall: [0.31, 1.45] },
]

/** Con el teléfono acostado, la columna va al centro, con su lista a la derecha, y la escalera cabe encima de los pasos. */
const reframe = () => {
  shots[CAREER_STOP].x = squat() ? 0.02 : 0.14
  Object.assign(shots[8], squat() ? { x: 0.14, y: 0.19, zoom: 2.2 } : { x: 0.2, y: 0.17, zoom: 1.5 })
  // La balanza deja libre la isla de arriba.
  Object.assign(shots[9], squat() ? { y: 0.02, zoom: 1.5 } : { y: 0.185, zoom: 1.4 })
}
reframe()
low.addEventListener('change', reframe)

/** Distancia de la cámara al objeto en una parada. */
export function restDistance(i: number, aspect: number) {
  const { zoom = 1, tall } = shots[i]
  const wide = aspect >= 1
  return Math.max(9, 4.7 / ((wide ? 0.52 : 0.9) * SPAN * aspect)) * (wide ? zoom : (slots[i]?.zoom ?? tall?.[1] ?? 1)) * (i === 0 && wide ? Math.max(1, 1.78 / aspect) : 1)
}
/** Centro del objeto en la pantalla, de 0 a 1. */
export const restCenter = (i: number, aspect: number): [x: number, y: number] =>
  aspect >= 1 ? [0.5 + shots[i].x, 0.5 - shots[i].y] : [0.5 + (shots[i].tall?.[2] ?? 0), 0.5 - (slots[i]?.y ?? shots[i].tall?.[0] ?? 0.23)]

/** Distancia entre pantallas de los casos y tamaño de cada una. */
export const SCREEN = { width: 8, height: 5, first: -10, gap: 20 }
export const coverDistance = (aspect: number) => Math.min(SCREEN.height / SPAN, SCREEN.width / (SPAN * aspect)) * 0.98

/** Caso que se está viendo, de 0 a 3. */
export const caseAt = () => clamp(Math.floor(journey.project + 0.05), 0, 3)

/** Cuánto ha viajado la página desde una parada: 1 es una pantalla. Con movimiento suave, los objetos se relevan en su sitio. */
export const passed = (stop: number) => (reducedMotion || softMotion ? 0 : journey.stop - stop)

/** Hueco libre de la pantalla, en píxeles: junto a los textos o encima de ellos. */
export function freeBox(w: number, h: number) {
  const top = document.querySelector('.header')?.clientHeight ?? 64
  // Mientras un texto sale y otro entra hay dos: cuenta el que llega.
  const copy = [...document.querySelectorAll<HTMLElement>('.project-copy')].at(-1)
  const nav = document.querySelector<HTMLElement>('.project-nav')
  const bottom = nav?.offsetHeight ? nav.offsetTop : h
  if (!copy?.offsetHeight) return copy ? { x: 0, y: 0, w, h } : null
  const beside = copy.offsetWidth < w * 0.7
  // Con los textos debajo, la maqueta empieza donde acaba el rótulo, ya encogido.
  const title = document.querySelector<HTMLElement>('.cases-title')
  const roof = beside || !title ? top : title.offsetTop + title.offsetHeight * 0.6
  // Debajo de la maqueta queda aire, para que su base no toque el título del caso.
  const left = beside ? copy.offsetLeft + copy.offsetWidth : 0
  return { x: left, y: roof, w: w - left - (beside ? copy.offsetLeft * 0.4 : 0), h: beside ? (bottom - roof) * (squat() ? 0.88 : 1) : (copy.offsetTop - roof) * 0.9 }
}
