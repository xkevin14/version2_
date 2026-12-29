import { AnimatePresence, motion } from 'motion/react'
import { useRef, type KeyboardEvent } from 'react'
import { services, stops, type Service } from '../content'
import { goToScene, usePlace } from '../scroll'
import { chooseMatter, folderStyle } from '../state'
import { Button, Slider } from './Button'
import { Rise } from './Rise'
import { slide } from './slide'

const Folder = ({ s }: { s: Service }) => (
  <>
    <p className="folder-text">{s.text}</p>
    <ul>{s.items.map((x) => <li key={x}>{x}</li>)}</ul>
    <div className="folder-result">
      <h3>Informe por escrito</h3>
      <p>{s.result}</p>
      <Button kind="glass" small href="#prepara" onClick={() => chooseMatter(s.id)}>Documentación requerida</Button>
    </div>
  </>
)

/** Un solo escenario fijo: cada gesto de scroll, o un clic en la pestaña, pasa a la carpeta siguiente. */
export function Services() {
  const root = useRef<HTMLElement>(null)
  const { stop, heading } = usePlace()
  const current = Math.min(3, Math.max(0, stop - 1))
  const s = services[current]

  const go = (i: number) => goToScene(root.current!, i)
  const keys = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = (current + step + 4) % 4
    go(next)
    document.getElementById(`tab-${next}`)!.focus({ preventScroll: true })
  }

  return (
    <section ref={root} id="servicios" className="services" data-stop="1" data-scenes="4" data-each="stop" aria-label="Áreas de práctica">
      {services.map((x, i) => <div key={x.id} id={x.id} className="mark" style={{ top: `${i * 25}%` }} />)}
      <div className="services-view" data-fade style={{ '--accent': stops[current + 1].accent } as React.CSSProperties}>
        <AnimatePresence mode="popLayout" custom={heading}>
          <motion.h2 key={s.id} className="title" custom={heading} variants={slide('34vh', 0.16)} initial="hidden" animate={stop > 0 ? 'shown' : 'hidden'} exit="gone">
            <Rise lines={s.title} delay={0.06} />
          </motion.h2>
        </AnimatePresence>
        <ul className="notes">
          {services.map((x, i) => x.notes.map((n, k) => (
            <li key={n.text} id={`nota-${i}-${k}`} data-left={n.left} aria-hidden={i !== current} style={n.reach ? ({ '--reach': `${n.reach}rem` } as React.CSSProperties) : undefined}><span>{n.text}</span></li>
          )))}
        </ul>
        <div className="folder">
          <div className="tabs" role="tablist" aria-label="Áreas de práctica" onKeyDown={keys}>
            <Slider at={current} className="tab-front" style={folderStyle(s.id)} />
            {services.map((x, i) => (
              <button
                key={x.id}
                id={`tab-${i}`}
                role="tab"
                aria-selected={i === current}
                aria-controls="carpeta"
                tabIndex={i === current ? 0 : -1}
                style={folderStyle(x.id)}
                onClick={() => go(i)}
              >
                <span>{x.short}</span>
              </button>
            ))}
          </div>
          <div id="carpeta" role="tabpanel" aria-labelledby={`tab-${current}`}>
            <AnimatePresence mode="popLayout" initial={false} custom={heading}>
              <motion.div key={s.id} className="folder-body" custom={heading} variants={slide('110%')} initial="hidden" animate="shown" exit="gone">
                <Folder s={s} />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  )
}
