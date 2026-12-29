import { AnimatePresence, motion, useInView, useMotionValue, useSpring, useTransform, type MotionStyle } from 'motion/react'
import { useRef, type CSSProperties, type PointerEvent } from 'react'
import { reducedMotion, useFlat } from '../state'

const FOLLOW = { visualDuration: 0.22, bounce: 0 }
const PRESS = { type: 'spring', visualDuration: 0.12, bounce: 0 } as const
const face = { rest: { y: 0, scale: 1 }, down: (depth: number) => ({ y: depth, scale: 0.985 }) }
const roll = (from: string, to: string) => ({
  rest: { y: from },
  on: (i: number) => ({ y: to, transition: { type: 'spring', visualDuration: 0.3, bounce: 0, delay: i * 0.05 } as const }),
})
const leaving = roll('0%', '-115%')
const arriving = roll('115%', '0%')

type Props = {
  children: string
  /** `metal`, la placa de latón de la acción principal; `glass`, el cristal de las demás. */
  kind?: 'metal' | 'glass'
  small?: boolean
  /** Marca de confirmación, dibujada delante del texto. */
  done?: boolean
  href?: string
  onClick?: () => void
  label?: string
  className?: string
  style?: CSSProperties
}

/** La misma placa sin el seguimiento del cursor: en un equipo lento, montar cada botón animado costaba más que toda la escena. */
function Plate({ children, kind = 'metal', small, done, href, onClick, label, className = '', style }: Props) {
  const Tag = (href ? 'a' : 'button') as 'a'
  return (
    <Tag href={href} aria-label={label} className={`button plain ${kind} ${small ? 'small' : ''} ${className}`} onClick={onClick} style={style}>
      <span className="button-face">
        <span className="button-plate" aria-hidden="true">
          <span className="button-surface">{kind === 'metal' && <i className="button-metal" />}</span>
        </span>
        <span className="button-text">
          {done && <svg viewBox="0 0 20 16" aria-hidden="true"><path d="M2 9l5.500 5L18 2" /></svg>}
          <span className="button-words">{children}</span>
        </span>
      </span>
    </Tag>
  )
}

export const Button = (props: Props) => (useFlat() ? <Plate {...props} /> : <Lively {...props} />)

/** Botón con volumen: se acerca al cursor, la luz lo recorre y se hunde al pulsarlo. Se inclina la placa y no el texto, que perdería nitidez. */
function Lively({ children, kind = 'metal', small, done, href, onClick, label, className = '', style }: Props) {
  const root = useRef<HTMLElement>(null)
  const box = useRef<DOMRect>(null)
  const seen = useInView(root, { once: true, amount: 0.9 })

  const [lightX, lightY] = [useMotionValue(0), useMotionValue(0)]
  const [goalX, goalY, goalLit] = [useMotionValue(0), useMotionValue(0), useMotionValue(0)]
  const [px, py, lit] = [useSpring(goalX, FOLLOW), useSpring(goalY, FOLLOW), useSpring(goalLit, FOLLOW)]
  const x = useTransform(px, [-1, 1], [-7, 7])
  const y = useTransform(py, [-1, 1], [-4, 4])
  const rotateX = useTransform(py, [-1, 1], [13, -13])
  const rotateY = useTransform(px, [-1, 1], [-9, 9])
  const shine = useTransform(px, [-1, 1], ['14%', '-14%'])

  const move = (e: PointerEvent) => {
    const r = box.current
    if (!r) return
    lightX.set(e.clientX - r.left)
    lightY.set(e.clientY - r.top)
    if (reducedMotion || e.pointerType !== 'mouse') return
    goalX.set(Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1)))
    goalY.set(Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1)))
  }
  const enter = (e: PointerEvent) => {
    box.current = root.current!.getBoundingClientRect()
    goalLit.set(1)
    move(e)
  }
  const leave = () => {
    goalX.set(0)
    goalY.set(0)
    goalLit.set(0)
  }

  const Tag = (href ? motion.a : motion.button) as typeof motion.a
  return (
    <Tag
      ref={root as React.Ref<HTMLAnchorElement>}
      href={href}
      aria-label={label}
      className={`button ${kind} ${small ? 'small' : ''} ${className}`}
      onClick={onClick}
      onPointerEnter={enter}
      onPointerMove={move}
      onPointerLeave={leave}
      onPointerCancel={leave}
      initial="rest"
      animate="rest"
      whileHover="on"
      whileFocus="on"
      whileTap="down"
      style={{ ...(style as MotionStyle), x, y }}
    >
      <motion.span className="button-face" variants={face} custom={kind === 'metal' ? 4 : 1} transition={PRESS}>
        <motion.span className="button-plate" aria-hidden="true" style={{ rotateX, rotateY, transformPerspective: 520 }}>
          <span className="button-surface">
            {kind === 'metal' && <motion.i className="button-metal" style={{ x: shine }} />}
            <motion.i className="button-light" style={{ x: lightX, y: lightY, opacity: lit }} />
            {kind === 'metal' && (
              <motion.i className="button-glint" initial={{ x: '-140%' }} animate={seen ? { x: '520%' } : undefined} transition={{ duration: 1.1, delay: 0.9, ease: [0.4, 0, 0.2, 1] }} />
            )}
          </span>
          <span className="button-edge"><motion.i className="button-light" style={{ x: lightX, y: lightY, opacity: lit }} /></span>
        </motion.span>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={children}
            className="button-text"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            {done && (
              <svg viewBox="0 0 20 16" aria-hidden="true">
                <motion.path d="M2 9l5.500 5L18 2" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.32, delay: 0.08, ease: [0.22, 1, 0.36, 1] }} />
              </svg>
            )}
            <span className="hidden">{children}</span>
            <span className="button-words" aria-hidden="true">
              {children.split(' ').map((word, i) => (
                <span key={i} className="button-word">
                  <motion.span custom={i} variants={leaving}>{word}</motion.span>
                  <motion.span custom={i} variants={arriving}>{word}</motion.span>
                </span>
              ))}
            </span>
          </motion.span>
        </AnimatePresence>
      </motion.span>
    </Tag>
  )
}

/** Marcador que se desliza hasta la opción elegida. Sus medidas y su paso están en los estilos. */
export const Slider = ({ at, className, style }: { at: number; className: string; style?: CSSProperties }) => (
  <i className={`slider ${className}`} aria-hidden="true" style={{ ...style, transform: `translateX(calc(${at} * (100% + var(--step))))` }} />
)
