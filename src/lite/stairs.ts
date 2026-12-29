const HOP = 400
const SIZE = 14
const drop = 'cubic-bezier(0.22, 1, 0.36, 1)'

/**
 * La bola de `Process.tsx` para la versión ligera: el mismo recorrido, calculado una vez y entregado al navegador en una sola animación.
 * Los textos se esconden con estilos (`lite.css`) hasta que el atributo `data-told` los suelta.
 */
export function hopDown(box: HTMLElement) {
  const items = [...box.querySelectorAll<HTMLElement>('li')]
  const ball = box.querySelector<HTMLElement>('.ball')!
  const spots = items.map((li) => ({ x: li.offsetLeft + li.offsetWidth - 40, y: li.offsetTop - SIZE }))
  const frames: Keyframe[] = []
  const at = (x: number, y: number) => frames.push({ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` })
  spots.forEach((to, i) => {
    const from = i ? spots[i - 1] : { x: to.x - 130, y: to.y - 150 }
    const top = Math.min(from.y, to.y) - (i ? 46 : 0)
    for (let k = i ? 1 : 0; k <= 10; k++) {
      const t = k / 10
      // Sube frenando y cae acelerando; el primero solo cae.
      const y = !i ? from.y + (to.y - from.y) * t * t : t < 0.45 ? from.y + (top - from.y) * (1 - (1 - t / 0.45) ** 2) : top + (to.y - top) * ((t - 0.45) / 0.55) ** 2
      at(from.x + (to.x - from.x) * t, y)
    }
  })
  box.dataset.told = ''
  ball.animate([{ ...frames[0], opacity: 1 }, ...frames.slice(1).map((f) => ({ ...f, opacity: 1 }))], { duration: HOP * spots.length, delay: 100 })
  items.forEach((li, i) => {
    const hit = 100 + HOP * (i + 1)
    li.animate({ transform: ['none', 'translateY(7px)', 'translateY(-1px)', 'none'], offset: [0, 0.15, 0.6, 1] }, { duration: 520, delay: hit, easing: 'ease-out' })
    li.querySelectorAll('h3, p').forEach((text, k) => {
      text.animate([{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 500, delay: hit + k * 60, easing: drop, fill: 'backwards' })
    })
  })
  // El último golpe la convierte en un visto bueno.
  const end = 140 + HOP * spots.length
  const done = box.querySelector<SVGElement>('.done')
  done?.animate({ opacity: [0, 1] }, { duration: 1, delay: end, fill: 'backwards' })
  done?.querySelector('circle')?.animate({ transform: ['scale(0.4)', 'scale(1.06)', 'scale(1)'] }, { duration: 400, delay: end, easing: 'ease-out', fill: 'backwards' })
  done?.querySelectorAll('.ray').forEach((ray) => ray.animate({ strokeDasharray: ['0 1', '1 1', '1 1'], strokeDashoffset: [0, 0, -1] }, { duration: 520, delay: end, easing: 'ease-out', fill: 'both' }))
  done?.querySelector('.tick')?.animate({ strokeDashoffset: [1, 0] }, { duration: 300, delay: end + 140, easing: 'ease-out', fill: 'backwards' })
}
