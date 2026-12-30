import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { goOn, usePlace } from '../scroll'
import { reducedMotion } from '../state'

/** Cierto cuando la última sección ocupa ya la mitad de la pantalla. */
export function useEnded(last: string) {
  const [ended, setEnded] = useState(false)
  useEffect(() => {
    const end = document.getElementById(last)
    if (!end) return
    const seen = new IntersectionObserver(([e]) => setEnded(e.isIntersecting || e.boundingClientRect.top < 0), { rootMargin: '0px 0px -50% 0px' })
    seen.observe(end)
    return () => seen.disconnect()
  }, [last])
  return ended
}

/** Señal de que la página sigue: tres puntas por las que baja una luz. Sin texto ni fondo, para no estorbar la lectura. */
export function Onward({ ended }: { ended: boolean }) {
  const { stop } = usePlace()
  return (
    <button type="button" className={`onward ${ended ? '' : 'visible'} ${stop ? '' : 'first'}`} aria-label="Ir a la sección siguiente" onClick={goOn}>
      <svg viewBox="0 0 28 34" aria-hidden="true"><path d="M4 4l10 8 10-8" /><path d="M4 13l10 8 10-8" /><path d="M4 22l10 8 10-8" /></svg>
    </button>
  )
}

/**
 * Acompaña desde que se deja la portada, que ya tiene su propio botón, hasta la penúltima sección: la última es la propia consulta.
 * Se acerca al cursor, una luz lo sigue, suelta una onda donde se toca y da un salto al llegar a cada sección.
 */
export function Book({ ended }: { ended: boolean }) {
  const root = useRef<HTMLAnchorElement>(null)
  const light = useRef<HTMLElement>(null)
  const place = usePlace()
  const visible = place.stop > 0 && !ended

  const was = useRef(false)
  useEffect(() => {
    const stays = was.current && visible
    was.current = visible
    if (!stays || reducedMotion) return
    root.current!.querySelector('.button-face')!.animate(
      { transform: ['none', 'translateY(-9px) rotate(-2deg)', 'translateY(0) rotate(1.2deg)', 'translateY(-3px)', 'none'], offset: [0, 0.3, 0.6, 0.8, 1] },
      { duration: 620, delay: 380, easing: 'ease-in-out' },
    )
  }, [place, visible])

  const move = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || reducedMotion) return
    const r = root.current!.getBoundingClientRect()
    const [x, y] = [e.clientX - r.left, e.clientY - r.top]
    light.current!.style.transform = `translate(${x}px, ${y}px)`
    root.current!.style.translate = `${((x / r.width - 0.5) * 12).toFixed(1)}px ${((y / r.height - 0.5) * 8).toFixed(1)}px`
  }
  const leave = () => void (root.current!.style.translate = '')
  const press = (e: PointerEvent) => {
    if (reducedMotion) return
    const surface = root.current!.querySelector('.button-surface')!
    const r = surface.getBoundingClientRect()
    const wave = Object.assign(document.createElement('i'), { className: 'book-wave' })
    Object.assign(wave.style, { left: `${e.clientX - r.left}px`, top: `${e.clientY - r.top}px` })
    surface.append(wave)
    wave.animate({ transform: ['scale(0)', 'scale(1)'], opacity: [0.85, 0] }, { duration: 650, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' }).onfinish = () => wave.remove()
  }

  return (
    <a ref={root} href="#contacto" className={`button plain metal small book ${visible ? 'visible' : ''}`} onPointerMove={move} onPointerLeave={leave} onPointerCancel={leave} onPointerDown={press}>
      <span className="button-face">
        <span className="button-plate" aria-hidden="true">
          <span className="button-surface"><i className="button-metal" /><i ref={light} className="button-light" /><i className="button-glint" /></span>
        </span>
        <span className="button-text">
          <svg className="book-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v14H4zM4 10.500h16M8.500 3.500V7M15.500 3.500V7" /><path className="book-tick" pathLength="1" d="M8.500 15l2.500 2.300 4.500-4.500" /></svg>
          <span className="button-words">Agendar consulta</span>
        </span>
      </span>
    </a>
  )
}
