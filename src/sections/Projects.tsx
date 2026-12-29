import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { projects } from '../content'
import { growFrom } from '../morph'
import { goToScene, usePlace } from '../scroll'
import { reducedMotion } from '../state'
import { Button, Slider } from './Button'
import { Rise } from './Rise'
import { slide } from './slide'

const STOP = 5
/** Lo que se queda el título en grande la primera vez, en milisegundos. */
const PRESENT = 1150

export function Projects() {
  const root = useRef<HTMLElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const { stop, scene, heading } = usePlace()
  const inside = stop === STOP
  const current = inside ? scene : stop < STOP ? 0 : 3
  const project = projects[current]
  // El título se presenta en grande una sola vez; si la persona sigue avanzando, no la hace esperar.
  const [presented, setPresented] = useState(reducedMotion)
  useEffect(() => {
    if (!inside || presented) return
    const id = setTimeout(() => setPresented(true), scene > 0 ? 0 : PRESENT)
    return () => clearTimeout(id)
  }, [inside, presented, scene])

  const open = () => {
    dialog.current!.showModal()
    growFrom(card.current, dialog.current!, true)
  }

  const sheet = (
    <dialog ref={dialog} className="sheet" aria-labelledby="ficha" onClose={() => growFrom(card.current, dialog.current!, false)} onClick={(e) => e.target === dialog.current && dialog.current.close()}>
      <img src={`/work/${project.id}.webp`} alt={project.alt} width={1920} height={1200} />
      <div className="sheet-copy">
        <p className="kind">{project.kind}</p>
        <h3 id="ficha">{project.name}</h3>
        <p>{project.focus}</p>
        <ul>{project.made.map((m) => <li key={m}>{m}</li>)}</ul>
        <form method="dialog"><Button small>Cerrar</Button></form>
      </div>
    </dialog>
  )

  return (
    <section ref={root} id="casos" className="projects" data-stop="5" data-scenes="4" aria-labelledby="casos-titulo">
      <div className="sticky project-view" data-pinned={inside}>
        <motion.h2 id="casos-titulo" className="cases-title" data-small={presented} initial="hidden" animate={inside ? 'shown' : 'hidden'}>
          <Rise lines={['Casos', 'resueltos']} />
          <span className="cases-count" aria-hidden="true">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.b key={current} initial={{ opacity: 0, y: '60%' }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: '-60%' }} transition={{ duration: 0.25 }}>{current + 1}</motion.b>
            </AnimatePresence>
            {' '}de {projects.length}
          </span>
        </motion.h2>
        <p id="cifra" className="figure" aria-hidden="true"><b /><span>{project.figure.label}</span></p>
        <AnimatePresence custom={heading}>
          {inside && presented && (
            <motion.div
              key={project.id}
              className="project-copy"
              custom={heading}
              variants={slide('32vh', 0.18, 0.16)}
              initial="hidden"
              animate="shown"
              exit="gone"
            >
              <h3><Rise lines={[project.name]} delay={0.1} /></h3>
              <div ref={card} className="project-card">
                <p>{project.line}</p>
                <p className="project-end">{project.end}</p>
                <Button kind="glass" small onClick={open}>Ver actuación</Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <nav className="project-nav" data-fade aria-label="Elegir caso">
          <Slider at={current} className="project-mark" />
          {projects.map((p, i) => (
            <button key={p.id} aria-current={i === current} onClick={() => goToScene(root.current!, i)}>{p.short}</button>
          ))}
        </nav>
      </div>
      {projects.map((p, i) => <div key={p.id} className="mark" style={{ top: `${i * 25}%` }} />)}
      {sheet}
    </section>
  )
}
