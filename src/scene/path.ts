import * as THREE from 'three'
import { projects, stops } from '../content'
import { live, reducedMotion } from '../state'
import { coverDistance, ease, journey, LAST, passed, PROJECTS_STOP, restDistance, SCREEN, shots, slots, SPAN } from './track'

export * from './track'

/** Posición del segundo escenario, tras el túnel. */
export const SECOND_SET = SCREEN.first - SCREEN.gap * 4

/** Reloj de la entrada del abogado, en segundos. */
export const entrance = { time: reducedMotion ? 9 : 0 }

/** Mientras él entra, la esfera cruza por detrás hasta su sitio. */
export function moveSphere() {
  shots[0].x = THREE.MathUtils.lerp(0.04, 0.37, ease(entrance.time, 0.1, 2.3))
}

/** Profundidad de la cámara dentro del túnel: se acerca, contempla y atraviesa cada pantalla. */
function corridorZ(p: number, aspect: number) {
  const k = Math.min(3, Math.floor(Math.max(0, p)))
  const u = Math.min(1, Math.max(0, p - k))
  const screen = SCREEN.first - k * SCREEN.gap
  const cover = coverDistance(aspect)
  const start = screen + cover + 9
  if (u < 0.34) return THREE.MathUtils.lerp(start, screen + cover, ease(u / 0.34))
  if (u < 0.76) return THREE.MathUtils.lerp(screen + cover, screen + cover * 0.9, (u - 0.34) / 0.42)
  return THREE.MathUtils.lerp(screen + cover * 0.9, start - SCREEN.gap, ease((u - 0.76) / 0.24))
}

const a = new THREE.Vector3()
const b = new THREE.Vector3()
const ta = new THREE.Vector3()
const tb = new THREE.Vector3()

function orbit(i: number, aspect: number, pos: THREE.Vector3, target: THREE.Vector3) {
  if (i === PROJECTS_STOP) {
    const z = corridorZ(journey.project, aspect)
    pos.set(live.pointer.x * 0.12, live.pointer.y * 0.08, z)
    target.set(0, 0, z - 10)
    return
  }
  restPose(i, aspect, pos, target, live.pointer.x * 0.12, live.pointer.y * 0.07)
}

/** Posición de la cámara en una parada, antes de seguir al cursor. */
export function restPose(i: number, aspect: number, pos: THREE.Vector3, target: THREE.Vector3, turn = 0, rise = 0) {
  const { az, el } = shots[i]
  const angle = az + turn
  const lift = el - rise
  target.set(0, 0, i > PROJECTS_STOP ? SECOND_SET : 0)
  pos.set(Math.sin(angle) * Math.cos(lift), Math.sin(lift), Math.cos(angle) * Math.cos(lift)).multiplyScalar(restDistance(i, aspect)).add(target)
}

let lift = 6
/** Altura de lo que pertenece a una parada: sube una pantalla entera al irse y llega desde abajo, como la página. */
export const travel = (stop: number) => passed(stop) * lift

export function placeCamera(camera: THREE.PerspectiveCamera, w: number, h: number) {
  const aspect = w / h
  const i = Math.min(LAST, Math.floor(journey.stop))
  const f = ease(journey.stop - i)
  orbit(i, aspect, a, ta)
  orbit(i + 1, aspect, b, tb)
  camera.position.lerpVectors(a, b, f)
  camera.lookAt(ta.lerp(tb, f))
  lift = Math.min(12, SPAN * camera.position.distanceTo(ta)) * 0.92
  const [s, t] = [shots[i], shots[i + 1]]
  const inTunnel = 1 - Math.min(1, Math.abs(journey.stop - PROJECTS_STOP))
  const x = aspect >= 1 ? THREE.MathUtils.lerp(s.x, t.x, f) : THREE.MathUtils.lerp(s.tall?.[2] ?? 0, t.tall?.[2] ?? 0, f)
  const y = aspect >= 1 ? THREE.MathUtils.lerp(s.y, t.y, f) : THREE.MathUtils.lerp(slots[i]?.y ?? s.tall?.[0] ?? 0.23, slots[i + 1]?.y ?? t.tall?.[0] ?? 0.23, f) * (1 - ease(inTunnel))
  // En el cierre, la balanza sube con la página en vez de quedarse detrás del texto.
  const past = journey.stop > LAST + 0.4 ? Math.max(0, -(document.getElementById('contacto')?.getBoundingClientRect().top ?? 0)) : 0
  camera.setViewOffset(w, h, -x * w, y * h + past, w, h)
}

const paint = (s: { bg: string; accent: string; glow: string }) => ({ bg: new THREE.Color(s.bg), accent: new THREE.Color(s.accent), glow: new THREE.Color(s.glow) })
const palette = stops.map(paint)
const casePalette = projects.map((p) => paint(p.light))
export const mood = { bg: palette[0].bg.clone(), accent: palette[0].accent.clone(), glow: palette[0].glow.clone() }

export function mixMood() {
  const i = Math.min(LAST, Math.floor(journey.stop))
  const f = ease(journey.stop - i, 0.25, 0.75)
  // Dentro de los casos, cada uno trae su propia luz.
  const k = THREE.MathUtils.clamp(Math.floor(journey.project - 0.55), 0, 2)
  const n = ease(journey.project - 0.55 - k, 0.2, 0.7)
  for (const key of ['bg', 'accent', 'glow'] as const) palette[PROJECTS_STOP][key].lerpColors(casePalette[k][key], casePalette[k + 1][key], n)
  mood.bg.lerpColors(palette[i].bg, palette[i + 1].bg, f)
  mood.accent.lerpColors(palette[i].accent, palette[i + 1].accent, f)
  mood.glow.lerpColors(palette[i].glow, palette[i + 1].glow, f)
}
