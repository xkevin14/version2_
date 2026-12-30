import { motion, type TargetAndTransition } from 'motion/react'
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { person, projects, stops } from '../content'
import { usePlace, useSection } from '../scroll'
import { reducedMotion } from '../state'

const links = [
  { id: 'servicios', name: 'Áreas', rest: ' de práctica' },
  { id: 'casos', name: 'Casos' },
  { id: 'trayectoria', name: 'Trayectoria' },
  { id: 'honorarios', name: 'Honorarios' },
]
/** Las secciones que no tienen enlace propio siguen marcando la última que sí lo tiene. */
const under: Record<string, string> = { situaciones: 'servicios', prepara: 'casos', proceso: 'trayectoria' }
/** Primera parada de los casos, justo después de las cuatro áreas. */
const CASES = 5

type Span = { left: number; width: number }
type Mark = { id: string; part: number }

/** Dónde está cada palabra dentro de la isla: cambia con el ancho de la pantalla y al llegar la tipografía. */
function useSpans() {
  const nav = useRef<HTMLElement>(null)
  const [spans, setSpans] = useState<Record<string, Span>>({})
  useLayoutEffect(() => {
    const words = [...nav.current!.querySelectorAll<HTMLElement>('.island-word')]
    const measure = () => setSpans(Object.fromEntries(words.map((w, i) => [links[i].id, { left: w.parentElement!.offsetLeft + w.offsetLeft, width: w.offsetWidth }])))
    const watch = new ResizeObserver(measure)
    for (const el of [nav.current!, ...words]) watch.observe(el)
    measure()
    return () => watch.disconnect()
  }, [])
  return [nav, spans] as const
}

/** La luz mide 100 píxeles y se lleva a su sitio solo con `transform`, que mueve la gráfica. */
const place = ({ left, width }: Span) => ({ x: left, scaleX: width / 100 })

/** De una palabra a otra la luz se estira hasta tocar las dos y luego suelta la primera. */
function travel(from: Span | undefined, to: Span, hops: boolean): TargetAndTransition {
  if (!from || reducedMotion) return { ...place(to), transition: { duration: 0 } }
  const goal = place(to)
  // El primer valor es el que tenga en ese instante: si se cambia de idea a mitad de camino, sigue desde ahí.
  if (!hops) return { x: [null, goal.x], scaleX: [null, goal.scaleX], transition: { duration: 0.5, ease: [0.23, 1, 0.32, 1] } }
  const left = Math.min(from.left, to.left)
  const both = place({ left, width: Math.max(from.left + from.width, to.left + to.width) - left })
  return {
    x: [null, both.x, goal.x],
    scaleX: [null, both.scaleX, goal.scaleX],
    transition: { duration: 0.56, times: [0, 0.4, 1], ease: [[0.23, 1, 0.32, 1], [0.77, 0, 0.175, 1]] },
  }
}

/**
 * La isla: siempre abierta, una escena en miniatura. Toma el color de la sección y una línea de luz viaja hasta su palabra.
 * En las áreas y en los casos, que tienen cuatro escenas, la línea crece un cuarto con cada una.
 */
export function Header() {
  const section = useSection()
  const { stop, scene } = usePlace()
  const [nav, spans] = useSpans()
  const here = under[section] ?? section
  const id = links.some((l) => l.id === here) ? here : ''
  const part = section === 'servicios' ? Math.min(4, Math.max(1, stop)) / 4 : section === 'casos' ? (stop === CASES ? scene + 1 : 1) / 4 : 1

  const [trail, setTrail] = useState<{ from: Mark; to: Mark }>({ from: { id: '', part: 1 }, to: { id: '', part: 1 } })
  if (trail.to.id !== id || trail.to.part !== part) setTrail({ from: trail.to, to: { id, part } })

  // En la portada no hay ninguna marcada: la luz se apaga donde estaba.
  const at = id || trail.from.id || links[0].id
  const [to, from] = [spans[at], spans[trail.from.id]]
  const hops = trail.from.id !== id
  const cut = (s: Span | undefined, p: number) => s && { left: s.left, width: s.width * p }

  const light = section === 'casos' && stop === CASES ? projects[scene].light : stops[section === 'honorarios' ? 0 : stop]
  const on = id ? '' : undefined
  return (
    <header className="header">
      <a className="brand" href="#inicio">{person.name}</a>
      <nav ref={nav} className="island" aria-label="Principal" style={{ '--isle': light.accent, '--isle-bg': light.bg, '--isle-glow': light.glow } as CSSProperties}>
        <span className="island-scene" aria-hidden="true" />
        {links.map(({ id: link, name, rest }, i) => {
          const text = <>{name}{rest && <span className="island-rest">{rest}</span>}</>
          return (
            <a key={link} href={`#${link}`} aria-current={link === id ? 'location' : undefined} style={{ '--i': i } as CSSProperties}>
              <span className="island-word"><span>{text}</span><span aria-hidden="true">{text}</span></span>
            </a>
          )
        })}
        <motion.i className="island-line" aria-hidden="true" data-on={on} initial={false} animate={to && travel(cut(from, trail.from.part), cut(to, id ? part : 1)!, hops)} />
      </nav>
    </header>
  )
}
