import { motion, type TargetAndTransition } from 'motion/react'
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { person, stops } from '../content'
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

type Span = { left: number; right: number; top: number }
const cut = ({ left, right, top }: Span) => `inset(${top}px ${right}px ${top}px ${left}px round 99px)`

const words = links.map(({ id, name, rest }) => ({ id, text: <>{name}{rest && <span className="island-rest">{rest}</span>}</> }))

/** Dónde está cada enlace dentro de la isla: cambia con el ancho de la pantalla y al llegar la tipografía. */
function useSpans() {
  const nav = useRef<HTMLElement>(null)
  const [spans, setSpans] = useState<Record<string, Span>>({})
  useLayoutEffect(() => {
    const el = nav.current!
    const measure = () => {
      const all = [...el.querySelectorAll('a')].map((a, i) => [links[i].id, { top: a.offsetTop, left: a.offsetLeft, right: el.clientWidth - a.offsetLeft - a.offsetWidth }] as const)
      setSpans(Object.fromEntries(all))
    }
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    for (const a of el.querySelectorAll('a')) watch.observe(a)
    measure()
    return () => watch.disconnect()
  }, [])
  return [nav, spans] as const
}

/**
 * La isla: siempre abierta. La marca de la sección actual es una copia de la lista, ya coloreada, de la que solo se ve un recorte.
 * Al cambiar de sección el recorte se estira hasta la nueva y luego suelta la anterior; el texto y su fondo cambian a la vez.
 */
export function Header() {
  const section = useSection()
  const { stop } = usePlace()
  const [nav, spans] = useSpans()
  const here = under[section] ?? section
  const active = links.some((l) => l.id === here) ? here : ''

  // Se recuerda de dónde viene. En la portada no hay ninguna marcada: ahí la marca se apaga en su sitio.
  const [trail, setTrail] = useState({ from: '', to: '' })
  if (trail.to !== active) setTrail({ from: trail.to, to: active })

  const to = spans[active || trail.from || links[0].id]
  const from = spans[trail.from]
  const travels = !!(active && from && to) && !reducedMotion
  const clip: TargetAndTransition | undefined = to && (travels
    ? {
        // El primer valor es el que tenga en ese instante: si se cambia de idea a mitad de camino, sigue desde ahí.
        clipPath: [null, cut({ top: to.top, left: Math.min(from.left, to.left), right: Math.min(from.right, to.right) }), cut(to)],
        transition: { duration: 0.46, times: [0, 0.42, 1], ease: [[0.23, 1, 0.32, 1], [0.77, 0, 0.175, 1]] },
      }
    : { clipPath: cut(to), transition: { duration: 0 } })

  const accent = active === 'servicios' && stop > 0 && stop < 5 ? stops[stop].accent : stops[0].accent
  return (
    <header className="header">
      <a className="brand" href="#inicio">{person.name}</a>
      <nav ref={nav} className="island" aria-label="Principal" style={{ '--isle': accent } as CSSProperties}>
        {words.map(({ id, text }) => <a key={id} href={`#${id}`} aria-current={id === active ? 'location' : undefined}><span>{text}</span></a>)}
        <motion.div className="island-now" aria-hidden="true" data-on={active ? '' : undefined} initial={{ clipPath: cut({ top: 0, left: 0, right: 0 }) }} animate={clip}>
          {words.map(({ id, text }) => <span key={id}><span>{text}</span></span>)}
        </motion.div>
      </nav>
    </header>
  )
}
