import { useSyncExternalStore } from 'react'

/** Lo que `index.html` pone en marcha antes de que exista el programa: la descarga del video y la espera. */
type Opening = {
  film: HTMLVideoElement | null
  waits: boolean
  loaded: Promise<boolean>
  skipped: Promise<void>
  lighter: () => Promise<boolean>
  progress: (part: 'film' | 'page', share: number) => void
  reveal: () => void
}
const opening = (window as unknown as { opening: Opening }).opening

/** El video de la portada. No hay video si la persona pidió menos movimiento. */
export const film = opening.film

/** Segundo del video en el que él ya está quieto, con los brazos cruzados. */
const SETTLED = 6
/** Tiempo sin avanzar que se considera un atasco, en milisegundos. */
const STUCK = 900
/** Cuadros por segundo por debajo de los cuales el video se ve a saltos. Está filmado a 24. */
const FLUID = 18

/**
 * Fases de la entrada: `wait`, todo se descarga y la escena 3D se ensaya tapada; `walk`, él camina y la escena duerme,
 * para dejarle la tarjeta gráfica; `open`, la escena se despierta, ya preparada, y retoma el mismo video.
 */
export type Phase = 'wait' | 'walk' | 'open'
export const arrival = {
  phase: (opening.waits ? 'wait' : 'open') as Phase,
  /** Cierto si en este equipo el video no se puede ver: queda la foto final. */
  lost: !film,
  /** Cierto cuando el primer objeto ya se puede dibujar. */
  first: false,
  /** Cierto cuando la escena 3D ya se mueve con fluidez, o no hace falta. */
  steady: false,
}
const listeners = new Set<() => void>()
const listen = (l: () => void) => (listeners.add(l), () => void listeners.delete(l))
const enter = (phase: Phase) => {
  arrival.phase = phase
  listeners.forEach((l) => l())
}
export const usePhase = () => useSyncExternalStore(listen, () => arrival.phase)

/** Se cumple cuando el video ya puede verse sin cortes, o no va a llegar: lo que no urge le cede la conexión. */
export const filmLoaded = opening.waits ? Promise.race([opening.loaded, opening.skipped]).then(() => {}, () => {}) : Promise.resolve()

/** Espera, si él está caminando, a que llegue: preparar objetos en ese momento lo haría tropezar. */
export const whileCalm = () =>
  new Promise<void>((done) => {
    if (arrival.phase !== 'walk') return done()
    const off = listen(() => (off(), done()))
  })

const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
const PARTS = { program: 0.2, first: 0.4, steady: 0.2, rest: 0.2 }
const got = new Set<keyof typeof PARTS>()
const waiting = new Map<keyof typeof PARTS, () => void>()
const part = (name: keyof typeof PARTS) => new Promise<void>((done) => (got.has(name) ? done() : waiting.set(name, done)))
/** Avisa de que una parte de la página está lista: el programa, el primer objeto, el ensayo de la escena o los demás objetos. */
export function report(name: keyof typeof PARTS) {
  if (got.has(name)) return
  got.add(name)
  if (name === 'first') arrival.first = true
  if (name === 'steady') arrival.steady = true
  waiting.get(name)?.()
  opening.progress('page', [...got].reduce((sum, k) => sum + PARTS[k], 0))
}
/** Sin escena 3D no hay nada más que preparar. */
export const noScene = () => (['first', 'steady', 'rest'] as const).forEach(report)
/** La foto final toma el lugar del video, en el mismo encuadre. */
function giveUp() {
  if (arrival.lost || !film) return
  arrival.lost = true
  film.pause()
  if (film.parentElement?.closest('#entrada')) {
    const still = new Image()
    still.alt = ''
    still.src = '/person/abogado.webp'
    still.decode().then(() => film!.after(still), () => {})
  }
  if (arrival.phase === 'walk') enter('open')
}

const seen = () => new Promise<void>((done) => {
  if (!document.hidden) return done()
  const look = () => document.hidden || (document.removeEventListener('visibilitychange', look), done())
  document.addEventListener('visibilitychange', look)
})

/** Lo pone a andar un momento, todavía tapado, y mide cuántos cuadros por segundo da de verdad. Cero: no arranca. */
async function rehearse(video: HTMLVideoElement) {
  await seen()
  video.currentTime = 0
  const refused = video.play().then(() => false, (e: DOMException) => e.name !== 'AbortError')
  if (await Promise.race([refused, pause(3000).then(() => true)])) return 0
  for (const end = performance.now() + 3000; video.currentTime < 0.1; await pause(30)) if (performance.now() > end) return 0
  const count = () => {
    const q = video.getVideoPlaybackQuality?.()
    return q ? q.totalVideoFrames - q.droppedVideoFrames : video.currentTime * 24
  }
  const [frames, from] = [count(), performance.now()]
  await pause(400)
  return Math.max(1, ((count() - frames) * 1000) / (performance.now() - from))
}

async function rewind(video: HTMLVideoElement) {
  video.pause()
  await new Promise<void>((done) => {
    video.addEventListener('seeked', () => done(), { once: true })
    setTimeout(done, 1500)
    video.currentTime = 0
  })
}

/** Vigila el video mientras debería avanzar: si se atasca lo empuja, y si no responde deja la foto final. */
function watch(video: HTMLVideoElement) {
  let [at, since, pushed, moves] = [-1, 0, false, 0]
  setInterval(() => {
    const now = performance.now()
    const due = !document.hidden && !arrival.lost && (arrival.phase === 'walk' || (arrival.phase === 'open' && (!video.paused || video.seeking)))
    // Mientras baja el video, en un enlace directo a otra sección, esperar no es atascarse.
    if (!due || video.readyState === 0 || video.currentTime !== at) {
      if (due && ++moves > 10) pushed = false
      at = video.currentTime
      since = now
      return
    }
    // Si lo que falta es conexión, se le da más tiempo: el resto del video viene en camino.
    if (now - since < (video.readyState < 3 && video.networkState === 2 ? STUCK * 7 : STUCK)) return
    if (pushed) return giveUp()
    ;[pushed, moves, since] = [true, 0, now]
    video.currentTime = Math.min(at + 0.05, video.duration)
    at = video.currentTime
    void video.play().catch(() => {})
  }, 200)
}

const GESTURES = ['wheel', 'touchstart', 'keydown', 'pointerdown', 'scroll'] as const

/** Él camina. La escena se despierta cuando llega, o en cuanto la persona quiere avanzar. */
function walk(video: HTMLVideoElement) {
  enter('walk')
  const go = () => {
    video.removeEventListener('timeupdate', look)
    for (const name of GESTURES) window.removeEventListener(name, go)
    if (arrival.phase === 'walk') enter('open')
  }
  const look = () => video.currentTime >= SETTLED && go()
  video.addEventListener('timeupdate', look)
  for (const name of GESTURES) window.addEventListener(name, go, { passive: true })
}

/** Primero se prepara y se ensaya lo que se va a ver; solo entonces se levanta la espera y él empieza a caminar. */
async function open(video: HTMLVideoElement) {
  const skipped = opening.skipped.then(() => true)
  const ready = async () => {
    const [light] = await Promise.all([opening.loaded, part('steady')])
    if (arrival.lost) return false
    // La copia ligera es la última que hay: ensayarla no cambiaría nada, y si no arranca, `watch` lo nota.
    if (light) return false
    // El resto de los objetos se espera solo un momento y si la carga va rápida: si no, llegan cuando él ya está quieto.
    await Promise.race([part('rest'), pause(Math.min(1200, Math.max(0, 4000 - performance.now())))])
    let fps = await rehearse(video)
    if (fps < FLUID) {
      await opening.lighter()
      fps = await rehearse(video)
    }
    // La medida puede fallar: basta para cambiar de copia, pero el video solo se quita si no arranca.
    if (!fps) giveUp()
    else await rewind(video)
    return false
  }
  if (await Promise.race([skipped, ready().catch(() => (giveUp(), false))])) giveUp()
  opening.progress('page', 1)
  opening.progress('film', 1)
  // Al recargar a mitad de la página, la portada no está a la vista.
  if (arrival.lost || window.scrollY > window.innerHeight / 2) enter('open')
  else {
    walk(video)
    void video.play().catch(giveUp)
  }
  opening.reveal()
}

if (film) {
  film.addEventListener('error', () => film.src && giveUp())
  opening.loaded.catch(giveUp)
  watch(film)
  if (opening.waits) void open(film)
}
