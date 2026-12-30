import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { person, services } from '../content'
import { usePlace } from '../scroll'
import { folderStyle } from '../state'
import { Button } from './Button'

const links = [
  ['Áreas de práctica', '#servicios'],
  ['Casos', '#casos'],
  ['Trayectoria', '#trayectoria'],
  ['Honorarios', '#honorarios'],
]

/** Su botón de consulta solo está en la portada: después acompaña «Agendar consulta» y dos iguales a la vez estorban. */
export function Header() {
  const { stop } = usePlace()
  const [open, setOpen] = useState(false)
  const [over, setOver] = useState('')
  const toggle = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      toggle.current?.focus()
    }
    const wide = window.matchMedia('(min-width: 901px)')
    const reset = () => setOpen(false)
    window.addEventListener('keydown', close)
    wide.addEventListener('change', reset)
    document.documentElement.toggleAttribute('data-menu', true)
    return () => {
      window.removeEventListener('keydown', close)
      wide.removeEventListener('change', reset)
      document.documentElement.toggleAttribute('data-menu', false)
    }
  }, [open])

  return (
    <header className="header" data-past={stop > 0 || undefined}>
      <a className="brand" href="#inicio" onClick={() => setOpen(false)}>{person.name}</a>
      <motion.nav className="links" aria-label="Principal" layoutRoot onPointerLeave={() => setOver('')}>
        {links.map(([label, href]) => (
          <a key={href} href={href} onPointerEnter={() => setOver(href)}>
            <AnimatePresence>
              {over === href && (
                <motion.i
                  className="links-plate"
                  layoutId="enlace"
                  aria-hidden="true"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ layout: { type: 'spring', visualDuration: 0.28, bounce: 0 }, opacity: { duration: 0.15 } }}
                />
              )}
            </AnimatePresence>
            <span>{label}</span>
          </a>
        ))}
      </motion.nav>
      <Button small className="header-cta" href="#contacto">Solicitar consulta</Button>
      <motion.button whileTap={{ scale: 0.94 }} transition={{ duration: 0.12 }} ref={toggle} className="menu-toggle" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
        {open ? 'Cerrar' : 'Menú'}
        <svg viewBox="0 0 20 14" aria-hidden="true">
          <motion.path d="M1 3h18" animate={open ? { rotate: 45, y: 4 } : { rotate: 0, y: 0 }} transition={{ duration: 0.22 }} />
          <motion.path d="M1 11h18" animate={open ? { rotate: -45, y: -4 } : { rotate: 0, y: 0 }} transition={{ duration: 0.22 }} />
        </svg>
      </motion.button>
      <AnimatePresence>
        {open && (
          <motion.div
            id="menu"
            className="menu"
            initial={{ clipPath: 'inset(0 0 100% 0)' }}
            animate={{ clipPath: 'inset(0 0 0% 0)' }}
            exit={{ clipPath: 'inset(0 0 100% 0)', transition: { duration: 0.22, ease: [0.4, 0, 1, 1] } }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          >
            <nav aria-label="Menú">
              {links.map(([label, href]) => <a key={href} href={href} onClick={() => setOpen(false)}>{label}</a>)}
              <a href="#contacto" onClick={() => setOpen(false)}>Solicitar consulta</a>
            </nav>
            <ul className="menu-folders">
              {services.map((s) => (
                <li key={s.id}><a href={`#${s.id}`} style={folderStyle(s.id)} onClick={() => setOpen(false)}>{s.name}</a></li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
