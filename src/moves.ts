import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { barAway, barOver, textWidth } from './lite/page'
import { reducedMotion } from './state'

// Las animaciones de GSAP van aparte porque solo las usa la versión 3D: la ligera no las baja ni las pone en marcha.
gsap.registerPlugin(ScrollTrigger, SplitText)

/** Cabecera, fundidos y titulares ligados al desplazamiento. Devuelve cómo deshacerlos. */
export function followScroll(root: HTMLElement) {
  const all = gsap.context(() => {
    gsap.utils.toArray<HTMLElement>('.solid').forEach((el) => {
      ScrollTrigger.create({ trigger: el, start: 'top 36px', end: 'bottom 36px', onToggle: (self) => barOver(self.isActive ? el : null) })
    })
    ScrollTrigger.create({ trigger: '#contacto', start: 'top 80px', end: '+=99999', onToggle: (self) => barAway(self.isActive) })
    if (reducedMotion) return
    gsap.utils.toArray<HTMLElement>('[data-fade]').forEach((el) => {
      const section = el.closest('section')!
      gsap.fromTo(
        el,
        { autoAlpha: 1 },
        { autoAlpha: 0, ease: 'none', immediateRender: false, scrollTrigger: { trigger: section, start: 'bottom 88%', end: 'bottom 52%', scrub: true } },
      )
    })
    gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
      SplitText.create(el, {
        type: 'lines',
        mask: 'lines',
        linesClass: 'line',
        autoSplit: true,
        // Una línea se dibuja, el texto sale de detrás y la línea se recoge.
        onSplit: (split) => {
          const rules = split.masks.map((mask, i) => {
            const rule = mask.appendChild(document.createElement('i'))
            rule.className = 'rise-line'
            rule.style.width = `${textWidth(split.lines[i])}px`
            return rule
          })
          return gsap
            .timeline({ delay: 0.05, scrollTrigger: { trigger: el, start: 'top 88%', once: true } })
            .fromTo(rules, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.32, ease: 'power3.out', stagger: 0.08 })
            .from(split.lines, { yPercent: 108, duration: 0.55, ease: 'power4.out', stagger: 0.08 }, 0.08)
            .to(rules, { clipPath: 'inset(0% 0% 0% 100%)', duration: 0.5, ease: 'power3.inOut', stagger: 0.08 }, 0.5)
        },
      })
    })
  }, root)
  return () => all.revert()
}

const HOP = 0.4
/** Prepara la escalera de «Metodología». `play` suelta la bola y `undo` lo deja como estaba. */
export function hopStairs(list: HTMLElement) {
  let play = () => {}
  const all = gsap.context(() => {
    const items = gsap.utils.toArray<HTMLElement>('li', list)
    const texts = items.map((li) => li.querySelectorAll('h3, p'))
    gsap.set(texts.flatMap((t) => [...t]), { opacity: 0, y: 16 })
    gsap.set('.done', { opacity: 0 })
    play = () => all.add(() => {
      const size = 14
      const spots = items.map((li) => ({ x: li.offsetLeft + li.offsetWidth - 40, y: li.offsetTop - size }))
      const tl = gsap.timeline({ delay: 0.1 })
      tl.set('.ball', { x: spots[0].x - 130, y: spots[0].y - 150, opacity: 1 })
      spots.forEach((to, i) => {
        const start = i * HOP
        const from = i ? spots[i - 1] : { x: to.x - 130, y: to.y - 150 }
        const top = Math.min(from.y, to.y) - (i ? 46 : 0)
        tl.to('.ball', { x: to.x, duration: HOP, ease: 'none' }, start)
        if (i) tl.to('.ball', { y: top, duration: HOP * 0.45, ease: 'power2.out' }, start)
        tl.to('.ball', { y: to.y, duration: HOP * (i ? 0.55 : 1), ease: 'power2.in' }, start + (i ? HOP * 0.45 : 0))
        // El peldaño cede con el golpe y suelta su texto.
        tl.to(items[i], { y: 7, duration: 0.08, ease: 'power2.out' }, start + HOP)
        tl.to(items[i], { y: 0, duration: 0.5, ease: 'back.out(2.5)' }, start + HOP + 0.08)
        tl.to(texts[i], { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out', stagger: 0.06 }, start + HOP)
      })
      const end = spots.length * HOP
      tl.set('.ball', { opacity: 0 }, end + 0.04)
        .set('.done', { opacity: 1 }, end + 0.04)
        .from('.done circle', { scale: 0.4, svgOrigin: '32 32', duration: 0.4, ease: 'back.out(2)' }, end + 0.04)
        .fromTo('.done .ray', { strokeDasharray: '0 1', strokeDashoffset: 0 }, { strokeDasharray: '1 1', duration: 0.22, ease: 'power2.out' }, end + 0.04)
        .to('.done .ray', { strokeDashoffset: -1, duration: 0.3, ease: 'power2.out' }, end + 0.26)
        .from('.done .tick', { strokeDashoffset: 1, duration: 0.3, ease: 'power2.out' }, end + 0.18)
    })
  }, list)
  return { play: () => play(), undo: () => all.revert() }
}
