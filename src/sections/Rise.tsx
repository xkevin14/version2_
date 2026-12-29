import { motion } from 'motion/react'

const out = [0.22, 1, 0.36, 1] as const

/**
 * Titular que sale de una línea: la línea se dibuja, la frase sube desde detrás y la línea se recoge.
 * El padre, un elemento de Motion, manda con las variantes `hidden` y `shown`.
 */
export const Rise = ({ lines, delay = 0 }: { lines: readonly string[]; delay?: number }) => (
  <>
    {lines.map((line, i) => {
      const start = delay + i * 0.08
      return (
        <span key={line} className={`rise ${i ? 'tone' : 'first'}`}>
          <motion.span className="rise-text" variants={{ hidden: { transform: 'translateY(120%)' }, shown: { transform: 'translateY(0%)', transition: { duration: 0.5, delay: start + 0.08, ease: out } } }}>
            {line}{' '}
          </motion.span>
          <motion.i
            className="rise-line"
            aria-hidden="true"
            variants={{
              hidden: { transform: 'translateX(-101%)' },
              shown: {
                transform: ['translateX(-101%)', 'translateX(0%)', 'translateX(0%)', 'translateX(101%)'],
                transition: { duration: 0.85, delay: start, times: [0, 0.32, 0.62, 1], ease: out },
              },
            }}
          />
        </span>
      )
    })}
  </>
)
