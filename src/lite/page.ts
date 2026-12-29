import { SplitText } from 'gsap/SplitText'
import { reducedMotion } from '../state'

/** Ancho del texto de una línea, que suele ser menor que el de su columna. */
export function textWidth(line: Element) {
  const range = document.createRange()
  const walk = document.createTreeWalker(line, NodeFilter.SHOW_TEXT)
  let [left, right] = [Infinity, -Infinity]
  while (walk.nextNode()) {
    range.selectNodeContents(walk.currentNode)
    const box = range.getBoundingClientRect()
    if (!box.width) continue
    left = Math.min(left, box.left)
    right = Math.max(right, box.right)
  }
  return Math.max(0, right - left)
}

const bar = () => document.querySelector<HTMLElement>('.header')
/** La cabecera toma el color de la sección lisa que tiene debajo. Se escribe en ella y no en la página, que habría que recalcular entera. */
export function barOver(el: HTMLElement | null) {
  const header = bar()
  if (!header) return
  header.toggleAttribute('data-over-solid', !!el)
  if (!el) return
  const { backgroundColor, color } = getComputedStyle(el)
  header.style.setProperty('--bar', backgroundColor)
  header.style.setProperty('--bar-fg', color)
}
export const barAway = (on: boolean) => bar()?.toggleAttribute('data-at-contact', on)

const out = 'cubic-bezier(0.22, 1, 0.36, 1)'
/** Lo que en la versión 3D hace ScrollTrigger midiendo en cada cuadro, aquí con avisos del navegador y animaciones que mueve la gráfica. */
export function livePage() {
  let watchers: IntersectionObserver[] = []
  /** Vigila la franja de la cabecera, `at` píxeles por debajo del borde. */
  const strip = (at: number, tell: (list: IntersectionObserverEntry[]) => void, targets: Iterable<Element>) => {
    const watcher = new IntersectionObserver(tell, { rootMargin: `-${at}px 0px -${Math.max(0, window.innerHeight - at - 2)}px 0px` })
    for (const el of targets) watcher.observe(el)
    watchers.push(watcher)
  }
  const look = () => {
    watchers.forEach((x) => x.disconnect())
    watchers = []
    const over = new Set<Element>()
    strip(36, (list) => {
      for (const e of list) if (e.isIntersecting) over.add(e.target)
      else over.delete(e.target)
      barOver(([...over][0] as HTMLElement) ?? null)
    }, document.querySelectorAll('.solid'))
    strip(80, (list) => void barAway(list.at(-1)!.isIntersecting), document.querySelectorAll('#contacto'))
  }
  look()
  window.addEventListener('resize', look)

  const shown = new WeakSet<Element>()
  const splits: SplitText[] = []
  const seen = new IntersectionObserver((list) => {
    for (const { isIntersecting, target } of list) {
      if (!isIntersecting) continue
      seen.unobserve(target)
      shown.add(target)
      rise(target)
    }
  }, { rootMargin: '0px 0px -12% 0px' })
  /** Una línea se dibuja, el texto sale de detrás y la línea se recoge. */
  const rise = (title: Element) => {
    title.querySelectorAll<HTMLElement>('.line').forEach((text, i) => {
      const delay = 240 + i * 80
      text.style.transform = ''
      text.animate({ transform: ['translateY(108%)', 'translateY(0%)'] }, { duration: 550, delay, easing: out, fill: 'backwards' })
      const rule = Object.assign(document.createElement('i'), { className: 'rise-line' })
      rule.style.width = `${textWidth(text)}px`
      text.parentElement!.append(rule)
      rule.animate({ transform: ['translateX(-101%)', 'translateX(0%)', 'translateX(0%)', 'translateX(101%)'], opacity: [1, 1, 1, 0], offset: [0, 0.32, 0.6, 1] }, { duration: 950, delay: delay - 80, easing: out, fill: 'both' }).onfinish = () => rule.remove()
    })
  }
  if (!reducedMotion)
    document.querySelectorAll('[data-reveal]').forEach((title) => {
      splits.push(SplitText.create(title, {
        type: 'lines', mask: 'lines', linesClass: 'line', autoSplit: true,
        onSplit: (split) => {
          if (shown.has(title)) return
          for (const text of split.lines) (text as HTMLElement).style.transform = 'translateY(108%)'
          seen.observe(title)
        },
      }))
    })
  return () => {
    window.removeEventListener('resize', look)
    for (const watcher of [...watchers, seen]) watcher.disconnect()
    splits.forEach((s) => s.revert())
  }
}
