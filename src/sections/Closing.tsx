import { motion, useInView, useMotionValue, useSpring, useTransform } from 'motion/react'
import { useRef, useState, type PointerEvent } from 'react'
import { channels, person, services, type Channel, type Matter } from '../content'
import { folderStyle, reducedMotion } from '../state'

const matterIcons: Record<Matter, string[]> = {
  vivienda: ['M4 14.500 16 5l12 9.500', 'M7.500 12.500V27h17V12.500', 'M13 27v-8h6v8'],
  contratos: ['M8 4h11l6 6v18H8z', 'M19 4v6h6', 'M12 15h9M12 19.500h9M12 24h4.500'],
  trabajo: ['M4 11h24v15H4z', 'M12 11V6.500h8V11', 'M4 17.500c8 3.500 16 3.500 24 0', 'M16 18v3.500'],
  herencias: ['M11 21a6 6 0 1 1 0-12 6 6 0 0 1 0 12z', 'M17 15h11v5', 'M23 15v4'],
}

const channelIcons: Record<Channel, string[]> = {
  whatsapp: ['M4.500 27.500 6.400 21.600a11.500 11.500 0 1 1 4.200 4.100z', 'M12.200 10.700c-1.700 1-1.500 3.700 1.400 6.600s5.700 3.100 6.600 1.400l-2.600-1.900-1.500 1.100c-1.200-.6-2.200-1.600-2.800-2.800l1.100-1.500z'],
  linkedin: ['M7 4h18a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z', 'M10 14v8.500M10 9.600v.1', 'M15 22.500V14M15 17.800c0-4.800 7-5 7 0v4.700'],
  instagram: ['M10.500 4h11A6.500 6.500 0 0 1 28 10.500v11a6.500 6.500 0 0 1-6.500 6.500h-11A6.500 6.500 0 0 1 4 21.500v-11A6.500 6.500 0 0 1 10.500 4z', 'M16 21.200a5.200 5.200 0 1 1 0-10.400 5.200 5.200 0 0 1 0 10.400z', 'M22.700 9.200v.1'],
  correo: ['M4 7.500h24v17H4z', 'm4.500 8.500 11.500 9 11.500-9'],
  ubicacion: ['M16 28.500C10 21.500 7 17 7 13a9 9 0 0 1 18 0c0 4-3 8.500-9 15.500z', 'M16 16.400a3.400 3.400 0 1 1 0-6.800 3.400 3.400 0 0 1 0 6.800z'],
}

const draw = {
  hidden: { pathLength: 0, opacity: 0 },
  shown: (i: number) => ({ pathLength: 1, opacity: 1, transition: { pathLength: { duration: 0.7, delay: i * 0.07, ease: [0.22, 1, 0.36, 1] }, opacity: { duration: 0.01, delay: i * 0.07 } } as const }),
}

function Icon({ paths, order }: { paths: string[]; order: number }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      {paths.map((d, i) => <motion.path key={d} d={d} variants={draw} custom={order + i} />)}
    </svg>
  )
}

/** Sello del abogado: la A sostiene una balanza que se inclina hacia el cursor. */
function Emblem({ seen }: { seen: boolean }) {
  const [px, py] = [useMotionValue(0), useMotionValue(0)]
  const [x, y] = [useSpring(px, { visualDuration: 0.5, bounce: 0.35 }), useSpring(py, { visualDuration: 0.4, bounce: 0 })]
  const beam = useTransform(x, [-1, 1], [-11, 11])
  const level = useTransform(beam, (v) => -v)
  const rotateY = useTransform(x, [-1, 1], [-22, 22])
  const rotateX = useTransform(y, [-1, 1], [18, -18])
  const move = (e: PointerEvent<HTMLElement>) => {
    if (reducedMotion || e.pointerType !== 'mouse') return
    const r = e.currentTarget.getBoundingClientRect()
    px.set(((e.clientX - r.left) / r.width) * 2 - 1)
    py.set(((e.clientY - r.top) / r.height) * 2 - 1)
  }
  const rest = () => {
    px.set(0)
    py.set(0)
  }
  return (
    <motion.a href="#inicio" className="emblem" aria-label={`${person.name}, volver al inicio`} onPointerMove={move} onPointerLeave={rest} whileTap={{ scale: 0.97 }}>
      <motion.svg viewBox="0 0 160 160" aria-hidden="true" style={{ rotateX, rotateY, transformPerspective: 700 }}>
        <defs>
          <linearGradient id="laton" gradientUnits="userSpaceOnUse" x1="14" y1="14" x2="146" y2="146">
            <stop offset="0" stopColor="#fff0c9" /><stop offset="0.35" stopColor="#d9a64f" /><stop offset="0.6" stopColor="#f7dc9f" /><stop offset="1" stopColor="#a87428" />
          </linearGradient>
        </defs>
        <motion.g className="emblem-teeth" initial={{ rotate: -50 }} animate={seen ? { rotate: 0 } : undefined} transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}>
          {Array.from({ length: 48 }, (_, i) => <path key={i} d="M80 4v7" transform={`rotate(${i * 7.5} 80 80)`} />)}
        </motion.g>
        <motion.circle cx="80" cy="80" r="66" variants={draw} custom={0} />
        <motion.path d="M80 32 49 118M80 32l31 86M41 118h17M102 118h17" strokeWidth="6" variants={draw} custom={2} />
        <motion.g style={{ rotate: beam, transformOrigin: '80px 62px', transformBox: 'view-box' }}>
          <motion.path d="M34 62h92" strokeWidth="4" variants={draw} custom={5} />
          {[34, 126].map((cx) => (
            <motion.g key={cx} style={{ rotate: level, transformOrigin: `${cx}px 62px`, transformBox: 'view-box' }}>
              <motion.path d={`M${cx} 62 ${cx - 11} 84M${cx} 62l11 22`} strokeWidth="1.600" variants={draw} custom={7} />
              <motion.path d={`M${cx - 14} 84h28a14 11 0 0 1-28 0z`} className="emblem-pan" variants={{ hidden: { opacity: 0 }, shown: { opacity: 1, transition: { delay: 0.75, duration: 0.3 } } }} />
            </motion.g>
          ))}
        </motion.g>
        <motion.circle cx="80" cy="62" r="5" className="emblem-pan" variants={{ hidden: { scale: 0 }, shown: { scale: 1, transition: { delay: 0.5, type: 'spring', visualDuration: 0.4, bounce: 0.4 } } }} />
      </motion.svg>
    </motion.a>
  )
}

/** Cierre de la página: sello, áreas y canales de contacto. */
export function Closing() {
  const root = useRef<HTMLElement>(null)
  const seen = useInView(root, { once: true, amount: 0.35 })
  const [asked, setAsked] = useState<string | null>(null)
  return (
    <motion.footer ref={root} className="closing" initial="hidden" animate={seen ? 'shown' : 'hidden'}>
      <div className="closing-brand">
        <Emblem seen={seen} />
        <p>{person.name}</p>
      </div>
      <nav className="closing-areas" aria-label="Áreas de práctica">
        {services.map((s, i) => (
          <motion.a key={s.id} href={`#${s.id}`} aria-label={s.name} style={folderStyle(s.id)} whileTap={{ scale: 0.98 }}>
            <Icon paths={matterIcons[s.id]} order={i * 2} />
            <span>{s.short}</span>
          </motion.a>
        ))}
      </nav>
      <div className="closing-channels">
        <ul>
          {channels.map((c, i) => {
            const coin = (
              <>
                <motion.span className="coin" variants={{ hidden: { rotateY: -180, scale: 0.4, opacity: 0 }, shown: { rotateY: 0, scale: 1, opacity: 1, transition: { type: 'spring', visualDuration: 0.6, bounce: 0.25, delay: 0.15 + i * 0.07 } }, on: { rotateY: 360, transition: { type: 'spring', visualDuration: 0.6, bounce: 0.15 } } }}>
                  <Icon paths={channelIcons[c.id]} order={4 + i} />
                </motion.span>
                <span>{c.name}</span>
              </>
            )
            return (
              <li key={c.id}>
                {c.href
                  ? <motion.a href={c.href} target="_blank" rel="noreferrer" whileHover="on" whileFocus="on" whileTap={{ scale: 0.94 }}>{coin}</motion.a>
                  : <motion.button type="button" onClick={() => setAsked(c.name)} whileHover="on" whileFocus="on" whileTap={{ scale: 0.94 }}>{coin}</motion.button>}
              </li>
            )
          })}
        </ul>
        <p role="status">{asked && `${asked}: enlace disponible próximamente.`}</p>
      </div>
      <div className="closing-end">
        <a href="#inicio">Volver al inicio</a>
      </div>
    </motion.footer>
  )
}
