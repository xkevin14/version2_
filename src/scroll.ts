import { useSyncExternalStore } from 'react'
import { isFlat, live, reducedMotion } from './state'

/** Tramo de la página donde el scroll descansa: un punto en las escenas 3D, un intervalo en los textos largos. */
type Rest = { from: number; to: number; stop: number; scene: number; el?: HTMLElement }
/** `heading` es el sentido del último avance: 1 hacia abajo, -1 hacia arriba. */
export type Place = { stop: number; scene: number; heading: number }

/** Lo bastante largo para ver viajar la página. */
const TIME = 700
/** La inercia de un panel táctil sigue llegando después: hasta aquí cuenta como el mismo gesto. */
const INERTIA = 900
/** Girando la rueda sin parar, una escena cada tanto. */
const NOTCH = 640
let rests: Rest[] = [{ from: 0, to: 0, stop: 0, scene: 0 }]
let place: Place = { stop: 0, scene: 0, heading: 1 }
let glide: { from: number; to: number; start: number } | null = null
const listeners = new Set<() => void>()
const movers = new Set<() => void>()
/** Avisa en el mismo instante del gesto, antes de que los textos empiecen a cambiar. */
export const onPlace = (l: () => void) => (movers.add(l), () => void movers.delete(l))
const settled = new Set<() => void>()
/** Avisa cuando los textos de la escena nueva ya están puestos y se pueden medir. */
export const onTexts = (l: () => void) => (settled.add(l), () => void settled.delete(l))

/** Escena en la que está la página. Cambia al empezar el gesto, no al terminar el recorrido. */
export const usePlace = () =>
  useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => place)

/** Sección en la que está la página. Va aparte porque dos secciones seguidas pueden compartir la misma parada de la escena. */
let section = 'inicio'
const sectionListeners = new Set<() => void>()
export const useSection = () =>
  useSyncExternalStore((l) => (sectionListeners.add(l), () => void sectionListeners.delete(l)), () => section)

function enter(el?: HTMLElement) {
  const id = el?.id || el?.getAttribute('aria-labelledby') || section
  if (id === section) return
  section = id
  const tell = () => sectionListeners.forEach((l) => l())
  // En la versión ligera, con el viaje ya en marcha, igual que los textos.
  if (isFlat()) requestAnimationFrame(() => setTimeout(tell))
  else tell()
}

function measure() {
  rests = []
  let stop = 0
  const [view, scrolled] = [window.innerHeight, window.scrollY]
  // Primero se mide todo y después se escribe: alternarlo obligaba a recalcular la página una vez por sección.
  const sections = [...document.querySelectorAll<HTMLElement>('main > section')].map((el) => ({ el, top: Math.round(el.getBoundingClientRect().top + scrolled), height: el.offsetHeight }))
  for (const { el, top, height } of sections) {
    if (el.dataset.stop) stop = Number(el.dataset.stop)
    const scenes = Number(el.dataset.scenes ?? 1)
    // Donde la escena cabe entera, el navegador no arrastra nada por su cuenta; en los textos largos, sí.
    const touch = still() || (scenes === 1 && height - view >= 24) ? '' : 'pinch-zoom'
    if (el.style.touchAction !== touch) el.style.touchAction = touch
    if (scenes > 1)
      for (let i = 0; i < scenes; i++) {
        const y = Math.round(top + (height / scenes) * i)
        rests.push({ from: y, to: y, stop: stop + (el.dataset.each === 'stop' ? i : 0), scene: i, el })
      }
    else rests.push({ from: top, to: Math.max(top, top + height - view), stop, scene: 0, el })
    if (el.dataset.each === 'stop') stop += scenes - 1
  }
  // Un sobrante de pocos píxeles no merece un gesto propio.
  for (const r of rests) if (r.to - r.from < 24) r.to = r.from
  locate()
}

function locate() {
  const y = glide ? glide.to : window.scrollY
  let here = rests[0]
  for (const r of rests) if (r.from <= y + window.innerHeight * 0.5) here = r
  enter(here?.el)
  if (!here || (here.stop === place.stop && here.scene === place.scene)) return
  const heading = Math.sign(here.stop - place.stop || here.scene - place.scene)
  place = { stop: here.stop, scene: here.scene, heading }
  live.goal.stop = here.stop
  live.goal.scene = here.scene
  movers.forEach((l) => l())
  if (isFlat()) tellLater()
  else listeners.forEach((l) => l())
}

let telling = false
/** En la versión ligera los textos cambian con el viaje ya en marcha: así un procesador lento no retrasa la respuesta al gesto. */
function tellLater() {
  if (telling) return
  telling = true
  requestAnimationFrame(() => setTimeout(() => {
    telling = false
    listeners.forEach((l) => l())
    // React termina de poner los textos justo después de avisarle.
    setTimeout(() => settled.forEach((l) => l()))
  }))
}

/** Sale con fuerza desde el primer cuadro y frena al llegar: un arranque suave se siente como retraso. */
const curve = (t: number) => 1 - (1 - t) ** 2.7

function tick(now: number) {
  if (!glide) return
  const t = Math.min(1, (now - glide.start) / TIME)
  window.scrollTo(0, glide.from + (glide.to - glide.from) * curve(t))
  if (t < 1) requestAnimationFrame(tick)
  else glide = null
}

/** Lo que dura un viaje en la versión ligera y cómo frena. La página y los objetos comparten las dos cosas. */
export const TRIP = { duration: 560, easing: 'cubic-bezier(0.22, 0.8, 0.3, 1)' }
let trip: Animation | null = null
let fades: Animation[] = []
/** La foto y el video de la portada están fuera de `main`: viajan con ella cuando la portada entra o sale. */
const cover = () => document.getElementById('entrada')
/** Lo que el dedo lleva movida la página en la versión ligera. */
let held = 0
export type Tug = { stop: number; scene: number; px: number }
const tugs = new Set<(t: Tug | null) => void>()
/** El dedo arrastra hacia otra escena, `px` píxeles; `null` si volvió a donde empezó. Solo en la versión ligera. */
export const onTug = (l: (t: Tug | null) => void) => (tugs.add(l), () => void tugs.delete(l))

/**
 * El viaje de la versión ligera: la página salta a su destino y se dibuja desde donde estaba. Es una sola animación de `transform`,
 * que el navegador mueve sin pasar por el programa: sigue fluida aunque el procesador esté ocupado.
 */
function leap(y: number) {
  const main = document.querySelector('main')!
  const [start, view] = [window.scrollY, window.innerHeight]
  const at = (p: number) => rests.findLast((r) => r.from <= p + 2)
  const [from, to] = [at(start), at(y)]
  const left = trip?.playState === 'running' ? new DOMMatrix(getComputedStyle(main).transform).m42 : held
  for (const a of [trip, ...fades]) a?.cancel()
  fades = []
  // Lo que movió el dedo pasa a ser el punto de partida del viaje.
  held = 0
  main.style.transform = ''
  cover()?.style.removeProperty('transform')
  // Dentro de un escenario fijo no se mueve la página, solo lo que hay en él.
  const fixed = from?.el === to?.el && Number(to?.el?.dataset.scenes ?? 1) > 1
  // De una punta a otra no se repasa todo lo de en medio.
  const far = !fixed && Math.abs(y - start) > view * 1.6
  const shift = fixed ? left : far ? Math.sign(y - start) * view * 0.3 : left + y - start
  window.scrollTo(0, y)
  locate()
  trip = Math.abs(shift) < 1 ? null : main.animate([
    // La opacidad solo entra si hace falta: animarla obliga a componer la página aparte, el doble de trabajo por cuadro.
    { transform: `translateY(${shift}px)`, ...(far && { opacity: 0 }) },
    { transform: 'translateY(0px)', ...(far && { opacity: 1 }) },
  ], TRIP)
  const front = !far && !fixed && trip && Math.min(start, y) < view * 0.5 && cover()
  if (front) fades.push(front.animate({ transform: [`translateY(${shift}px)`, 'translateY(0px)'] }, TRIP))
  // Los textos que se van se apagan antes de cruzarse con la cabecera.
  if (!far && from?.el !== to?.el) for (const el of from?.el?.querySelectorAll('[data-fade]') ?? []) fades.push(el.animate({ opacity: [1, 0, 0] }, TRIP))
}

function glideTo(y: number) {
  if (isFlat()) return leap(y)
  const idle = !glide
  glide = { from: window.scrollY, to: y, start: performance.now() }
  locate()
  if (idle) requestAnimationFrame(tick)
}

/** Lo que se desliza dentro de una sección fija, donde el scroll por sí solo no mueve nada. */
const SLIDES = '.services-view > .title, .folder-body, .project-copy'

/** La página, los textos y la escena 3D siguen al dedo `px` píxeles, de un descanso hacia el siguiente. */
function drag(from: Rest, to: Rest, base: number, px: number) {
  if (isFlat()) {
    // Aquí la página es una sola capa: la gráfica la desplaza sin volver a dibujarla ni tocar el scroll.
    if (from.el !== to.el) {
      held = -px
      const transform = `translateY(${held}px)`
      document.querySelector('main')!.style.transform = transform
      if (Math.min(base, to.from) < window.innerHeight * 0.5) cover()?.style.setProperty('transform', transform)
    }
    tugs.forEach((l) => l({ stop: to.stop, scene: to.scene, px }))
  } else {
    const share = Math.abs(px) / window.innerHeight
    window.scrollTo(0, base + px)
    live.pull.on = true
    live.pull.stop = (to.stop - from.stop) * share
    live.pull.project = to.stop === from.stop ? (to.scene - from.scene) * share * 0.45 : 0
  }
  if (from.el !== to.el) return
  from.el?.querySelectorAll<HTMLElement>(SLIDES).forEach((s) => {
    s.style.transition = 'none'
    s.style.willChange = 'translate'
    s.style.translate = `0 ${-px}px`
    // Los titulares se apagan antes de cruzarse con la cabecera.
    if (!s.matches('.folder-body')) s.style.filter = `opacity(${Math.max(0, 1 - Math.abs(px) / (window.innerHeight * 0.14))})`
  })
}

/** Suelta lo arrastrado. Si la escena cambia, los textos que salen siguen desde donde los dejó el dedo. */
function letGo(from: Rest, back: boolean) {
  Object.assign(live.pull, { on: false, stop: 0, project: 0 })
  const slides = [...(from.el?.querySelectorAll<HTMLElement>(SLIDES) ?? [])]
  const clear = () => slides.forEach((s) => {
    s.style.transition = 'translate 0.35s cubic-bezier(0.22, 1, 0.36, 1), filter 0.25s'
    s.style.translate = s.style.filter = s.style.willChange = ''
  })
  if (back) {
    clear()
    tugs.forEach((l) => l(null))
  } else setTimeout(clear, 540)
}

/** Lleva a una escena de una sección, por ejemplo desde las pestañas o el plano. */
export function goToScene(section: HTMLElement, scene: number) {
  const top = Math.round(section.getBoundingClientRect().top + window.scrollY)
  const y = Math.round(top + (section.offsetHeight / Number(section.dataset.scenes ?? 1)) * scene)
  if (still()) window.scrollTo(0, y)
  else glideTo(y)
}

const still = () => reducedMotion

/** Siguiente descanso en esa dirección, o null si aún queda texto por leer en este. */
function next(direction: number, amount: number) {
  const y = glide ? glide.to : window.scrollY
  const here = rests.find((r) => y >= r.from - 2 && y <= r.to + 2)
  if (here && !glide) {
    const left = direction > 0 ? here.to - y : y - here.from
    // Si falta menos de una pantalla, un gesto enseña el resto entero.
    const short = here.to - here.from < window.innerHeight * 0.75
    if (left > 4) return short || left <= amount ? (direction > 0 ? here.to : here.from) : null
  }
  if (direction > 0) return rests.find((r) => r.from > y + 2)?.from ?? y
  return rests.findLast((r) => r.to < y - 2)?.to ?? y
}

/** Avanza lo mismo que un gesto: a la escena siguiente o, si queda texto por leer, casi una pantalla más. */
export function goOn() {
  const amount = window.innerHeight * 0.8
  const to = next(1, amount)
  if (to !== null && to > window.scrollY + 2 && !still()) return glideTo(to)
  window.scrollTo({ top: to !== null && to > window.scrollY + 2 ? to : window.scrollY + amount, behavior: still() ? 'auto' : 'smooth' })
}

/** Un gesto, una escena. En los textos largos el scroll es el normal del navegador. */
export function startScroll() {
  const measured = new ResizeObserver(measure)
  measured.observe(document.querySelector('main')!)
  window.addEventListener('resize', measure)
  window.addEventListener('scroll', locate, { passive: true })
  measure()
  // Un enlace directo a una sección llega antes de que exista la página.
  if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView()

  let touched = false
  let lastWheel = 0
  let lastStep = -1e4
  let strength = 0
  const wheel = (e: WheelEvent) => {
    if (e.ctrlKey || still() || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
    if ((e.target as Element).closest?.('dialog, textarea, select')) return
    touched = false
    const size = Math.abs(e.deltaY) * (e.deltaMode === 1 ? 33 : 1)
    const now = e.timeStamp
    const quiet = now - lastWheel > 140
    // La inercia del panel táctil solo decrece: si la fuerza vuelve a subir, es otro gesto.
    const stronger = size > strength * 1.35 + 6
    const notch = e.deltaMode === 1 || size >= 90
    strength = quiet ? size : strength * 0.75 + size * 0.25
    lastWheel = now
    const since = now - lastStep
    const steady = since > 1600 && size > 8 && size >= strength * 0.97
    const fresh = since > 380 && (quiet || stronger || steady || (notch && since > NOTCH))
    if (since < INERTIA + 80 && !fresh) return e.preventDefault()
    const to = next(Math.sign(e.deltaY), size)
    if (to === null) return
    e.preventDefault()
    if (!fresh) return
    if (to === (glide?.to ?? window.scrollY)) return
    lastStep = now
    glideTo(to)
  }

  const key = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || still()) return
    const target = e.target as Element
    if (target.closest('dialog, input, textarea, select, [role=tablist]')) return
    if (e.key === ' ' && target.closest('button, a')) return
    const direction = { ArrowDown: 1, PageDown: 1, ' ': e.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1 }[e.key]
    if (!direction) return
    const to = next(direction, e.key.startsWith('Arrow') ? 60 : window.innerHeight * 0.85)
    if (to === null) return
    e.preventDefault()
    touched = false
    if (!e.repeat) glideTo(to)
  }

  // Con el dedo, igual que con la rueda: el gesto decide la escena en cuanto se nota hacia dónde va.
  // El ajuste automático del navegador (scroll-snap) devolvía la página si el dedo no recorría media pantalla.
  type Pull = { from: Rest; to: Rest; base: number; y: number; goal: number; px: number; most: number }
  let touch: { x: number; y: number; mine: boolean | null; pull?: Pull | null } | null = null
  /** Adonde llevó el último gesto: si el navegador se movió además por su cuenta, se vuelve ahí. */
  let aim: number | null = null
  const touchstart = (e: TouchEvent) => {
    touched = true
    aim = null
    const native = e.touches.length > 1 || still() || (window.visualViewport?.scale ?? 1) > 1.02 || !!(e.target as Element).closest?.('dialog, textarea, select')
    touch = { x: e.touches[0].clientX, y: e.touches[0].clientY, mine: native ? false : null }
    if (native) glide = null
  }
  const touchmove = (e: TouchEvent) => {
    if (!touch || touch.mine === false) return
    if (touch.mine) {
      if (e.cancelable) e.preventDefault()
      const { pull } = touch
      if (!pull) return
      const way = Math.sign(pull.goal - pull.base)
      const view = window.innerHeight
      pull.px = way * Math.min(Math.max(0, way * (pull.y - e.touches[0].clientY)), Math.abs(pull.goal - pull.base), view * 0.4)
      pull.most = Math.max(pull.most, Math.abs(pull.px))
      drag(pull.from, pull.to, pull.base, pull.px)
      // Con un tercio de pantalla ya no hay duda: sigue sola, sin esperar a que levante el dedo.
      if (Math.abs(pull.px) > view * 0.33) release()
      return
    }
    const [dx, dy] = [touch.x - e.touches[0].clientX, touch.y - e.touches[0].clientY]
    if (!dy || Math.abs(dx) > Math.abs(dy)) {
      if (Math.abs(dx) > 12) touch.mine = false
      return
    }
    const to = e.cancelable ? next(Math.sign(dy), 48) : null
    // Queda texto por leer, o no hay más escenas: se mueve el navegador.
    if (to === null || to === (glide?.to ?? window.scrollY)) {
      touch.mine = false
      aim = glide = null
      return
    }
    e.preventDefault()
    if (Math.abs(dy) < 10) return
    touch.mine = true
    aim = to
    const base = window.scrollY
    const [from, goal] = [rests.find((r) => base >= r.from - 2 && base <= r.to + 2), rests.find((r) => to >= r.from - 2 && to <= r.to + 2)]
    // Si la página ya venía en movimiento, el gesto solo le cambia el destino.
    if (glide || trip?.playState === 'running' || !from || !goal) return glideTo(to)
    touch.pull = { from, to: goal, base, y: e.touches[0].clientY, goal: to, px: 0, most: 0 }
  }
  /** Al soltar, la página termina el viaje. Solo vuelve si el dedo regresó a donde empezó. */
  const release = () => {
    const pull = touch?.pull
    if (!touch || !pull) return
    const back = pull.most > 24 && Math.abs(pull.px) < 6
    touch.pull = null
    letGo(pull.from, back)
    glideTo((aim = back ? pull.base : pull.goal))
  }
  const touchend = (e: TouchEvent) => {
    if (e.touches.length) return
    release()
    touch = null
    rest()
  }

  // Si la página queda a medio camino (barra lateral, foco, inercia de un texto largo), termina en una escena.
  const settle = () => {
    if (glide || touch || still() || document.activeElement?.matches('input, textarea, select')) return
    const y = window.scrollY
    if (touched && aim !== null && Math.abs(aim - y) > 2) return glideTo(aim)
    if (rests.some((r) => y >= r.from - 2 && y <= r.to + 2)) return
    // Con el dedo pesa más el lado hacia el que iba: nunca se deshace un gesto claro.
    const lean = touched ? window.innerHeight * 0.7 : 0
    const cost = (edge: number) => Math.abs(edge - y) - (Math.sign(edge - y) === heading ? lean : 0)
    glideTo(rests.flatMap((r) => [r.from, r.to]).reduce((a, b) => (cost(b) < cost(a) ? b : a)))
  }
  let quiet = 0
  let heading = 0
  let before = window.scrollY
  // No todos los teléfonos avisan de que el scroll terminó: se espera a que deje de moverse.
  const rest = () => {
    clearTimeout(quiet)
    quiet = window.setTimeout(settle, 140)
  }
  const drift = () => {
    if (window.scrollY !== before) heading = Math.sign(window.scrollY - before)
    before = window.scrollY
    if (touched && !glide) rest()
  }

  window.addEventListener('wheel', wheel, { passive: false })
  window.addEventListener('keydown', key)
  window.addEventListener('scrollend', settle)
  window.addEventListener('scroll', drift, { passive: true })
  window.addEventListener('touchstart', touchstart, { passive: true })
  window.addEventListener('touchmove', touchmove, { passive: false })
  window.addEventListener('touchend', touchend)
  window.addEventListener('touchcancel', touchend)
  return () => {
    measured.disconnect()
    glide = null
    window.removeEventListener('resize', measure)
    window.removeEventListener('scroll', locate)
    window.removeEventListener('wheel', wheel)
    window.removeEventListener('keydown', key)
    window.removeEventListener('scrollend', settle)
    clearTimeout(quiet)
    window.removeEventListener('scroll', drift)
    window.removeEventListener('touchstart', touchstart)
    window.removeEventListener('touchmove', touchmove)
    window.removeEventListener('touchend', touchend)
    window.removeEventListener('touchcancel', touchend)
  }
}
