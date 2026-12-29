import { useEffect, useRef } from 'react'
import { steps, stops } from '../content'
import { hopDown } from '../lite/stairs'
import { loadMoves } from '../loadMoves'
import { reducedMotion, useFlat } from '../state'
import { TwoTone } from './TwoTone'

const rays = Array.from({ length: 10 }, (_, i) => i * 36)

/** Movimientos encadenados: la bola salta de peldaño en peldaño y cada golpe hace aparecer el paso. El último la convierte en un visto bueno. */
export function Process() {
  const stairs = useRef<HTMLDivElement>(null)
  const flat = useFlat()

  useEffect(() => {
    if (reducedMotion) return
    const list = stairs.current!
    /** Llama una vez, cuando la escalera ya se ve. */
    const once = (play: () => void) => {
      const seen = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return
        seen.disconnect()
        play()
      }, { threshold: 0.6 })
      seen.observe(list)
      return () => seen.disconnect()
    }
    if (flat) return once(() => hopDown(list))
    return loadMoves((moves) => {
      const { play, undo } = moves.hopStairs(list)
      const forget = once(play)
      return () => {
        forget()
        undo()
      }
    })
  }, [flat])

  return (
    <section className="track process" data-stop="8" aria-labelledby="proceso" style={{ '--bg': stops[8].bg, '--accent': stops[8].accent } as React.CSSProperties}>
      <div className="sticky process-view" data-fade>
        <h2 id="proceso" className="title" data-reveal><TwoTone lines={['Metodología', 'de trabajo']} /></h2>
        <div ref={stairs} className="stairs-box">
          <ol className="stairs">
            {steps.map((s, i) => (
              <li key={s.name}>
                <h3>{s.name}</h3>
                <p>{s.text}</p>
                {i === steps.length - 1 && (
                  <svg className="done" viewBox="0 0 64 64" aria-hidden="true">
                    {rays.map((a) => <path key={a} className="ray" d="M32 11V3" pathLength="1" transform={`rotate(${a} 32 32)`} />)}
                    <circle cx="32" cy="32" r="15" />
                    <path className="tick" d="M25 32.500l5 5 9.500-10.500" pathLength="1" />
                  </svg>
                )}
              </li>
            ))}
          </ol>
          <i className="ball" aria-hidden="true" />
        </div>
      </div>
    </section>
  )
}
