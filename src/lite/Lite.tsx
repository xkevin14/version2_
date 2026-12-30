import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { projects, services, type Matter } from '../content'
import { arrival, film, noScene } from '../film'
import { CAREER_STOP, clamp, ease, freeBox, journey, measureSlots, PROJECTS_STOP, restCenter, restDistance, shots, slots, SPAN, squat } from '../scene/track'
import { pinner } from '../scene/pins'
import { onPlace, onTexts, onTug, TRIP, type Tug } from '../scroll'
import { live, reducedMotion, setFlat, softMotion, useChoices } from '../state'
import cases from './cases.json'
import { keepOnly, load, show } from './films'
import { paintSky, SKIES, solid } from './sky'
import './lite.css'

/** Medidas con las que `scripts/dibujos` dibuja los objetos, en unidades de la escena. */
const SIDE = 7
const SPHERE = 7.6
const CASE = { w: 7, h: 6.2, below: 0.28 }
const FROM = restDistance(1, 16 / 9)
/** El video repite el reposo desde este segundo. */
const REST = 8
/** Lo que tarda en montarse un objeto y en levantarse la columna, en segundos. */
const BUILD = 0.9
const RISE = 1.86

const DRAWN: Record<Matter, string> = { vivienda: 'casa', contratos: 'contrato', trabajo: 'maletin', herencias: 'llave' }
/** Lo que se ve en cada escena, en orden de recorrido. Los cuatro casos comparten parada. */
type Act = { stop: number; scene: number; name: string; sphere?: boolean }
const ACTS: Act[] = [
  ...services.map((s, i) => ({ stop: i + 1, scene: 0, name: DRAWN[s.id], sphere: true })),
  ...projects.map((p, i) => ({ stop: PROJECTS_STOP, scene: i, name: p.id })),
  { stop: 6, scene: 0, name: '' },
  { stop: CAREER_STOP, scene: 0, name: 'columna' },
  { stop: 8, scene: 0, name: 'escalones' },
  { stop: 9, scene: 0, name: 'equilibrio' },
]
const CONTACT = ACTS.length - 1
/** Escena a la que va la página, o -1 en la portada. */
const actAt = ({ stop, scene } = live.goal) => ACTS.findIndex((a) => a.stop === stop && (a.stop !== PROJECTS_STOP || a.scene === scene))

const px = (n: number) => `${n.toFixed(1)}px`
const quick = { duration: 460, delay: 40, easing: 'ease-in-out', fill: 'backwards' } as const

type Look = { transform?: string; opacity?: string }
const moving = new WeakMap<HTMLElement, Animation>()
/** Lleva un elemento a su aspecto final. Lo mueve la gráfica; si ya iba en camino, sigue desde donde esté. */
function move(el: HTMLElement, to: Look, from: Look | null, how: KeyframeAnimationOptions, end?: () => void) {
  const was = moving.get(el)
  let start = from
  if (!start) {
    const now = getComputedStyle(el)
    start = Object.fromEntries(Object.keys(to).map((k) => [k, now[k as keyof Look & keyof CSSStyleDeclaration] as string]))
  }
  was?.cancel()
  Object.assign(el.style, to)
  if (reducedMotion) return end?.()
  const run = el.animate([start, to], how)
  moving.set(el, run)
  run.onfinish = () => {
    if (moving.get(el) !== run) return
    moving.delete(el)
    end?.()
  }
}
const see = (el: HTMLElement, on: boolean) => void (el.style.visibility = on ? 'visible' : 'hidden')

/** Descomprime el dibujo en cuanto baja: si se deja para cuando hace falta, el objeto llega tarde. */
const warm = (img: HTMLImageElement | null) => void img?.decode().catch(() => {})

/** Un objeto: el lienzo de la animación (`films.ts`) y, encima, el dibujo final a toda nitidez. */
const Figure = ({ n, name, near }: { n: number; name: string; near: boolean }) => (
  <div data-act={n} className="lite-act">
    {near && ACTS[n].sphere && <img className="lite-sphere" src={`/drawn/esfera-${ACTS[n].stop}.webp`} alt="" fetchPriority="low" ref={warm} />}
    <div className="lite-figure">
      <canvas className="lite-film" width={1} height={1} />
      {near && <img key={name} className="lite-still" src={`/drawn/${name}.webp`} alt="" fetchPriority="low" ref={warm} />}
    </div>
  </div>
)

/**
 * Versión ligera de la escena, para equipos sin gráfica o que no dan para el 3D: los mismos objetos, ya dibujados, con las mismas
 * luces y los mismos gestos. El programa solo trabaja al empezar cada viaje: dice adónde va cada cosa y el navegador la mueve.
 * Mientras tanto queda libre, y si va lento no se nota en el movimiento.
 */
export function Lite({ alone, onReady }: { alone: boolean; onReady: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const { matter } = useChoices()
  const name = useRef<string[]>([])
  name.current = ACTS.map((a) => a.name || DRAWN[matter])
  /** Hasta qué escena se han pedido los dibujos: se adelantan dos. */
  const [reach, setReach] = useState(() => Math.max(1, actAt() + 2))
  /** El objeto del contacto va dentro de su sección, detrás del texto: así sube con ella al leer. */
  const [contact, setContact] = useState<HTMLElement | null>(null)
  const swap = useRef(() => {})

  useEffect(() => {
    document.documentElement.toggleAttribute('data-light', true)
    document.documentElement.dataset.tone = 'dark'
    setContact(document.getElementById('contacto'))
    // En la portada no hace falta ninguno. Más abajo, el objeto que toca llega antes de abrir o de retirar la escena 3D; los demás, según se avanza.
    const first = actAt() < 0 ? [] : [...root.current!.querySelectorAll<HTMLImageElement>(`[data-act="${actAt()}"] img`)].map((i) => i.decode().catch(() => {}))
    void Promise.race([Promise.all(first), new Promise((r) => setTimeout(r, 3000))]).then(() => {
      noScene()
      onReady()
    })
  }, [onReady])

  useEffect(() => {
    if (!alone) return
    setFlat(true)
    // Si antes hubo escena 3D, ella retiró la portada de `index.html`: vuelve, porque aquí el video se ve ahí.
    const cover = document.getElementById('entrada')
    cover?.classList.remove('lista')
    if (!film) {
      // Sin video, la foto final: ya quieto, con los brazos cruzados.
      const photo = Object.assign(new Image(), { alt: '', src: '/person/abogado.webp' })
      const frame = document.createElement('div')
      frame.append(photo)
      photo.decode().then(() => cover?.append(frame), () => {})
      return () => frame.remove()
    }
    const video = film
    video.onended = () => {
      video.currentTime = REST
      void video.play().catch(() => {})
    }
    return () => void (video.onended = null)
  }, [alone])

  useEffect(() => {
    if (!contact) return
    const layer = root.current!
    const acts = ACTS.map((a, n) => {
      const el = (n === CONTACT ? contact : layer).querySelector<HTMLElement>(`[data-act="${n}"]`)!
      return { ...a, el, box: el.querySelector<HTMLElement>('.lite-figure')!, film: el.querySelector<HTMLCanvasElement>('.lite-film')!, placed: '', size: 0, sized: false, painted: '' }
    })
    const skies = [...layer.querySelectorAll<HTMLCanvasElement>('.lite-sky')]
    const still = (n: number) => acts[n].el.querySelector<HTMLImageElement>('.lite-still')
    const chip = document.getElementById('cifra')
    const pin = pinner()
    /** Hueco de los casos entre los textos. No existe hasta que aparece el primero. */
    let box = null as ReturnType<typeof freeBox>
    let [w, h] = [layer.offsetWidth, layer.offsetHeight]
    let here = -2
    let top = 1
    const timers = new Set<number>()
    const later = (f: () => void, ms: number) => void timers.add(window.setTimeout(f, ms))
    const upright = () => w < h
    const sphere = (n: number) => acts[n].el.querySelector<HTMLImageElement>('.lite-sphere')
    /** La esfera cuando es una capa propia. En una computadora va pintada en el fondo: moverla aparte era un tercio del trabajo sin gráfica. */
    const ballOf = (n: number) => (solid ? null : sphere(n))

    /** Sitio y tamaño de un objeto en reposo. */
    const spot = (n: number) => {
      const a = acts[n]
      if (a.stop !== PROJECTS_STOP) {
        const [x, y] = restCenter(a.stop, w / h)
        return { x: x * w, y: y * h, unit: h / (SPAN * restDistance(a.stop, w / h)) }
      }
      if (!box) return null
      const m = cases[a.scene]
      const unit = Math.min((box.w * 0.8) / m.w, (box.h * 0.79) / m.h)
      return { x: box.x + box.w / 2, y: box.y + box.h / 2 + CASE.below * unit, unit }
    }
    /** Coloca un objeto. En marcha se escala, que no obliga a repintar; en reposo toma su tamaño exacto. */
    const place = (n: number, glide: boolean) => {
      const at = spot(n)
      const a = acts[n]
      if (!at) return
      if (!glide || !a.size) {
        a.size = at.unit
        const [wide, high] = a.stop === PROJECTS_STOP ? [CASE.w, CASE.h] : [SIDE, SIDE]
        Object.assign(a.box.style, { width: px(wide * at.unit), height: px(high * at.unit) })
        const ball = ballOf(n)
        if (ball) ball.style.width = ball.style.height = px(SPHERE * at.unit)
      }
      const transform = `translate(${px(at.x)}, ${px(at.y)}) scale(${(at.unit / a.size).toFixed(4)})`
      if (transform === a.placed) return
      const slow = glide && a.placed
      a.placed = transform
      if (slow) move(a.el, { transform }, null, { duration: 420, easing: TRIP.easing })
      else {
        moving.get(a.el)?.cancel()
        a.el.style.transform = transform
      }
    }
    /** Si los textos no le dejan sitio, el objeto descansa por encima de la pantalla: ahí no se enseña ni cruza por delante de otro. */
    const fits = (n: number) => (spot(n)?.y ?? 1) > 0
    /** Altura desde la que entra un objeto, o hacia la que se va. */
    const off = (n: number, side: number) => (softMotion ? 'translate(-50%, -50%)' : `translate(-50%, -50%) translateY(${px(side * h * (acts[n].stop === PROJECTS_STOP ? 1 : 0.92))})${acts[n].stop === PROJECTS_STOP && side > 0 ? ' scale(0.82)' : ''}`)
    const CENTER = 'translate(-50%, -50%) translateY(0px)'

    /** Lo que se está animando con dibujos. Va aparte del viaje: si el equipo es lento se saltan pasos, pero el objeto no se detiene. */
    let reel = 0
    const settle = (n: number, ended: boolean) => {
      const img = still(n)
      acts[n].film.style.opacity = ended ? '0' : '1'
      if (img) img.style.opacity = ended ? '1' : '0.001'
    }
    const play = (n: number, seconds: number, wait: number, each?: (t: number) => void) => {
      const id = ++reel
      const { film: canvas } = acts[n]
      const title = name.current[n]
      let [t, last] = [-wait, 0]
      const shown = !reducedMotion && show(title, canvas, 0)
      settle(n, !shown)
      each?.(0)
      const step = (now: number) => {
        if (id !== reel) return
        // Un parón del equipo detiene la animación en vez de saltársela.
        t += last ? Math.min((now - last) / 1000, 0.07) : 0
        last = now
        const p = reducedMotion ? 1 : clamp(t / seconds, 0, 1)
        if (shown && p > 0) show(title, canvas, each ? p : p * (2 - p))
        if (p >= 1) settle(n, true)
        each?.(p)
        if (p < 1) requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    }
    const stopFilm = () => void reel++

    /** Pone la cifra junto al objeto, contando con lo que ocupará al terminar de crecer. */
    const tag = (n: number) => {
      const b = chip?.querySelector('b')
      const at = spot(n)
      if (!chip || !b || !at) return
      const m = cases[acts[n].scene]
      const now = b.textContent
      b.textContent = String(projects[acts[n].scene].figure.to)
      const [wide, high] = [chip.offsetWidth, chip.offsetHeight]
      b.textContent = now
      const x = Math.min(at.x + (m.label[0] - 0.5) * CASE.w * at.unit, w - wide - 12)
      const y = Math.max(at.y + (m.label[1] - 0.5) * CASE.h * at.unit, box!.y + high / 2 + 4)
      chip.style.transform = `translate(${px(x)}, ${px(y)}) translateY(-50%)`
    }

    /** El caso cuenta su historia y la cifra crece con ella. */
    const tell = (n: number) => {
      const m = cases[acts[n].scene]
      const { from, to } = projects[acts[n].scene].figure
      const b = chip?.querySelector('b')
      if (!chip || !b) return play(n, m.seconds, 0.35)
      play(n, m.seconds, 0.35, (p) => {
        const number = String(Math.round(from + (to - from) * ease(p, m.count[0], m.count[1])))
        if (b.textContent !== number) b.textContent = number
        chip.style.opacity = p > m.count[0] && tugged === null ? '1' : '0'
      })
    }

    const start = (n: number, back: boolean) => {
      if (acts[n].stop === PROJECTS_STOP) return tell(n)
      // La columna se levanta al llegar desde arriba; al volver desde abajo ya está en pie.
      if (acts[n].stop === CAREER_STOP) return back ? (stopFilm(), settle(n, true)) : play(n, RISE, 0.25)
      play(n, BUILD, 0.06)
    }

    const enter = (n: number, side: number) => {
      const a = acts[n]
      place(n, false)
      const was = moving.has(a.box) || tugged === n ? null : { transform: off(n, side), ...(softMotion && { opacity: '0' }) }
      see(a.el, fits(n))
      if (n !== CONTACT) move(a.box, { transform: CENTER, ...(softMotion && { opacity: '1' }) }, was, TRIP)
      const ball = ballOf(n)
      if (ball) move(ball, { opacity: '1' }, moving.has(ball) ? null : { opacity: '0' }, quick)
      start(n, side < 0)
    }
    const leave = (n: number, side: number) => {
      const a = acts[n]
      if (n === CONTACT) return void later(() => here !== n && see(a.el, false), TRIP.duration)
      move(a.box, { transform: off(n, side), ...(softMotion && { opacity: '0' }) }, null, TRIP, () => here !== n && see(a.el, false))
      const ball = ballOf(n)
      if (ball) move(ball, { opacity: '0' }, null, { duration: 320, easing: 'ease-out' })
    }

    /** La escena hacia la que tira el dedo, y si la cifra del caso estaba a la vista. */
    let tugged = null as number | null
    let chipShown = '0'
    /** El objeto se va con el dedo y el siguiente asoma detrás, igual que la página. Al soltar, `enter` y `leave` siguen desde ahí. */
    const tug = (t: Tug | null) => {
      if (softMotion) return
      const put = (n: number, transform: string) => {
        if (n < 0 || n === CONTACT) return
        moving.get(acts[n].box)?.cancel()
        moving.delete(acts[n].box)
        acts[n].box.style.transform = transform
      }
      if (!t) {
        if (tugged === null) return
        const n = tugged
        tugged = null
        const how = { duration: 260, easing: TRIP.easing }
        if (here >= 0 && here !== CONTACT) move(acts[here].box, { transform: CENTER }, null, how)
        if (n >= 0 && n !== CONTACT) move(acts[n].box, { transform: off(n, n > here ? 1 : -1) }, null, how)
        if (here < 0 || n < 0) slideSky(Math.max(here, n), here < 0, how)
        if (chip) chip.style.opacity = chipShown
        if (alone && here >= 0) notes(acts[here].stop)
        return
      }
      const n = actAt(t)
      if (n === here) return
      const side = n > here ? 1 : -1
      if (tugged !== n) {
        tugged = n
        if (chip) {
          chipShown = chip.style.opacity
          chip.style.opacity = '0'
        }
        if (alone) notes(NOWHERE)
        if (n >= 0 && spot(n)) {
          place(n, false)
          see(acts[n].el, fits(n))
          const ball = ballOf(n)
          if (ball) ball.style.opacity = '0'
          // Asoma ya como empieza su animación, para que no cambie de golpe al soltar.
          if (!(acts[n].stop === CAREER_STOP && side < 0)) settle(n, !show(name.current[n], acts[n].film, 0))
        }
      }
      const gone = Math.min(1, Math.abs(t.px) / h)
      const reach = (i: number) => h * (acts[i].stop === PROJECTS_STOP ? 1 : 0.92)
      if (here < 0 || n < 0) raise(Math.max(here, n), here < 0 ? 1 - gone : gone)
      if (here >= 0) put(here, `translate(-50%, -50%) translateY(${px(-side * gone * reach(here))})`)
      if (n >= 0) put(n, `translate(-50%, -50%) translateY(${px(side * (1 - gone) * reach(n))})${acts[n].stop === PROJECTS_STOP && side > 0 ? ` scale(${(0.82 + 0.18 * gone).toFixed(3)})` : ''}`)
    }

    /** Entre la portada y la primera escena el fondo va con el dedo, como parte de la página: `down`, de 0 a 1, es lo que le falta por subir. */
    const raise = (n: number, down: number) => {
      paintAt(n)
      moving.get(skies[n])?.cancel()
      moving.delete(skies[n])
      if (!stack.includes(n)) skies[n].style.zIndex = String(top++)
      see(skies[n], true)
      Object.assign(skies[n].style, { opacity: '1', transform: `translateY(${px(down * h)})` })
    }
    /** Termina de subirlo o de bajarlo desde donde lo dejó el dedo. */
    const slideSky = (n: number, away: boolean, how: KeyframeAnimationOptions, end?: () => void) =>
      move(skies[n], { transform: `translateY(${px(away ? h : 0)})` }, null, how, () => {
        skies[n].style.transform = ''
        if (away) {
          skies[n].style.opacity = '0'
          see(skies[n], false)
        }
        end?.()
      })

    /** Fondos: el que llega aparece encima del que había. Al volver, se apagan los que quedaron encima. */
    let stack: number[] = []
    const sky = (n: number, now: boolean) => {
      const drop = (list: number[]) => list.forEach((i) => skies[i].style.transform ? slideSky(i, true, TRIP) : move(skies[i], { opacity: '0' }, null, quick, () => !stack.includes(i) && see(skies[i], false)))
      const known = stack.indexOf(n)
      if (n < 0 || known >= 0) {
        drop(stack.slice(known + 1))
        stack = stack.slice(0, known + 1)
        return
      }
      const risen = !!skies[n].style.transform
      paintAt(n)
      stack.push(n)
      skies[n].style.zIndex = String(top++)
      see(skies[n], true)
      const below = () => {
        if (stack.at(-1) !== n) return
        for (const i of stack.slice(0, -1)) see(skies[i], false)
        stack = [n]
      }
      if (risen) slideSky(n, false, TRIP, below)
      else if (now) {
        skies[n].style.opacity = '1'
        below()
      } else move(skies[n], { opacity: '1' }, moving.has(skies[n]) ? null : { opacity: '0' }, quick, below)
    }
    const paintAt = (n: number) => {
      // El primer caso aún no tiene hueco medido: se calcula con el sitio que reservan los estilos.
      const at = spot(n) ?? (upright() ? { x: w / 2, y: h * 0.32 } : { x: (Math.min(w * 0.4, 640) + w) / 2 + w * 0.02, y: h * 0.48 })
      const ball = solid ? sphere(n) : null
      const drawn = ball?.complete && ball.naturalWidth && 'unit' in at ? { image: ball, size: SPHERE * at.unit } : null
      const key = [w, h, Math.round(at.x), Math.round(at.y), !!drawn].join()
      if (acts[n].painted === key) return
      acts[n].painted = key
      paintSky(skies[n], n, w, h, at.x, at.y, drawn)
    }
    /** Una esfera acaba de bajar, quizá con su escena ya puesta. Se descomprime antes, para no detener nada al mostrarla. */
    const arrived = ({ target }: Event) => {
      const n = acts.findIndex((a) => a.sphere && sphere(a.stop - 1) === target)
      if (n >= 0) void (target as HTMLImageElement).decode().then(() => {
        if (solid) return void (acts[n].painted && paintAt(n))
        const size = px(SPHERE * acts[n].size)
        Object.assign((target as HTMLImageElement).style, { width: size, height: size })
        if (n === here) move(target as HTMLImageElement, { opacity: '1' }, { opacity: '0' }, quick)
      }, () => {})
    }
    layer.addEventListener('load', arrived, true)

    /** Coloca las anotaciones, con la misma perspectiva con la que se dibujó cada objeto. Se encienden y se apagan por estilos. */
    const notes = (stop: number) => {
      Object.assign(journey, { stop, column: 4 })
      pin((s, [ax, ay, az]) => {
        const { az: turn, el } = shots[s]
        const [sx, cx, sy, cy] = [Math.sin(turn), Math.cos(turn), Math.sin(el), Math.cos(el)]
        const right = ax * cx - az * sx
        const up = -ax * sx * sy + ay * cy - az * cx * sy
        const front = ax * sx * cy + ay * sy + az * cx * cy
        const from = s === 1 ? FROM : restDistance(s, 16 / 9)
        const scale = ((h / (SPAN * restDistance(s, w / h))) * from) / (from - front)
        const [x, y] = restCenter(s, w / h)
        return [x * w + right * scale, y * h - up * scale]
      }, w, h)
    }
    const NOWHERE = 99

    /** Mide los huecos entre los textos ya puestos y ajusta lo que esté a la vista. */
    const fit = () => {
      if (upright() || squat()) {
        measureSlots(w, h)
        for (const s of Object.values(slots)) Object.assign(s, s.goal)
      }
      if (here < 0) return
      if (acts[here].stop === PROJECTS_STOP) {
        const had = box
        box = freeBox(w, h) ?? box
        // El primer caso espera a que el rótulo de la sección se presente.
        if (!box) return later(() => here >= 0 && acts[here].stop === PROJECTS_STOP && !box && fit(), 120)
        if (!had) enter(here, 1)
        tag(here)
      }
      place(here, true)
    }

    /** Al terminar un viaje se prepara el siguiente: objetos vecinos fuera de la pantalla, fondos y animaciones. */
    const rest = () => {
      // El video de la entrada va primero: mientras se espera, nada le quita conexión.
      if (arrival.phase === 'wait') return void (resting = window.setTimeout(rest, 400))
      const near = [here - 1, here + 1].filter((n) => n >= 0 && n < acts.length)
      acts.forEach((a, n) => {
        if (n === here || moving.has(a.box)) return
        const wait = near.includes(n)
        if (wait) {
          place(n, false)
          if (n !== CONTACT) a.box.style.transform = off(n, n < here ? -1 : 1)
          const ball = ballOf(n)
          if (ball) ball.style.opacity = '0'
          settle(n, true)
          paintAt(n)
        }
        // Con movimiento suave no salen de la pantalla: ahí se quedan ocultos.
        see(a.el, wait && fits(n) && !softMotion && !reducedMotion && !!a.placed)
      })
      if (here >= 0) {
        place(here, false)
        see(acts[here].el, fits(here))
      }
      const films = new Set<string>()
      for (const n of [here, ...near]) {
        const img = n >= 0 && still(n)
        if (!img || reducedMotion) continue
        films.add(name.current[n])
        load(name.current[n], img, widthOf(n))
      }
      keepOnly(films)
      if (here > 0 || arrival.phase !== 'walk') setReach((r) => Math.max(r, Math.min(CONTACT, here + 2)))
      if (alone && film && here >= 0 && !film.paused) film.pause()
    }
    const widthOf = (n: number) => (acts[n].stop === PROJECTS_STOP ? CASE.w : SIDE) * (spot(n)?.unit ?? w * 0.08)

    let resting = 0
    const go = () => {
      const next = actAt()
      if (next === here) return
      const [was, first] = [here, here === -2]
      here = next
      stopFilm()
      if (chip) chip.style.opacity = '0'
      if (alone) notes(NOWHERE)
      const side = next > was ? 1 : -1
      sky(next, first)
      if (was >= 0) leave(was, -side)
      if (next >= 0) {
        if (first) {
          place(next, false)
          acts[next].box.style.transform = CENTER
          see(acts[next].el, true)
        } else if (acts[next].stop !== PROJECTS_STOP || box) enter(next, side)
      } else if (alone && film?.src && arrival.phase === 'open' && !arrival.lost && film.paused && !film.ended) {
        if (film.currentTime < REST) film.currentTime = REST
        void film.play().catch(() => {})
      }
      tugged = null
      acts.forEach((a, n) => n !== next && n !== was && !moving.has(a.box) && see(a.el, false))
      document.documentElement.toggleAttribute('data-back', side < 0)
      clearTimeout(resting)
      resting = window.setTimeout(rest, TRIP.duration + 80)
      later(() => alone && here === next && next >= 0 && notes(acts[next].stop), first ? 0 : 430)
    }
    swap.current = () => {
      if (here < 0 || ACTS[here].name) return rest()
      // La lista de papeles nueva puede dejar otro hueco.
      fit()
      paintAt(here)
      start(here, false)
      rest()
    }

    const resize = () => {
      ;[w, h] = [layer.offsetWidth, layer.offsetHeight]
      if (here >= 0 && acts[here].stop === PROJECTS_STOP) box = freeBox(w, h) ?? box
      if (upright() || squat()) measureSlots(w, h)
      for (const s of Object.values(slots)) Object.assign(s, s.goal)
      acts.forEach((a, n) => {
        a.painted = ''
        a.placed = ''
        if (n === here) place(n, false)
      })
      if (here >= 0) {
        paintAt(here)
        if (alone) notes(acts[here].stop)
      }
      clearTimeout(resting)
      resting = window.setTimeout(rest, 200)
    }
    const resized = new ResizeObserver(() => (layer.offsetWidth !== w || layer.offsetHeight !== h) && resize())
    resized.observe(layer)
    if (upright() || squat()) measureSlots(w, h)
    for (const s of Object.values(slots)) Object.assign(s, s.goal)
    go()
    fit()
    const stops = [onPlace(go), onTexts(fit), onTug(tug)]
    return () => {
      stops.forEach((s) => s())
      layer.removeEventListener('load', arrived, true)
      stopFilm()
      clearTimeout(resting)
      timers.forEach(clearTimeout)
      resized.disconnect()
    }
  }, [alone, contact])

  // Cambió el asunto o llegaron más dibujos: el objeto de la escena puede ser otro.
  const before = useRef(matter)
  useEffect(() => {
    if (before.current === matter) return
    before.current = matter
    swap.current()
  }, [matter])

  return (
    <>
      <div ref={root} className="lite" data-solid={solid || undefined} aria-hidden="true">
        {SKIES.map((_, n) => <canvas key={n} className="lite-sky" width={1} height={1} />)}
        {ACTS.map((_, n) => n !== CONTACT && <Figure key={n} n={n} name={name.current[n]} near={n <= reach} />)}
      </div>
      {contact && createPortal(<div className="lite-hold" aria-hidden="true"><Figure n={CONTACT} name={name.current[CONTACT]} near={reach >= CONTACT} /></div>, contact)}
    </>
  )
}
