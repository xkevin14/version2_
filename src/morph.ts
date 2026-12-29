import { reducedMotion } from './state'

const move = 'cubic-bezier(0.77, 0, 0.175, 1)'
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
let busy = false

const cut = (r: DOMRect, round: number) =>
  `inset(${r.top}px ${document.documentElement.clientWidth - r.right}px ${window.innerHeight - r.bottom}px ${r.left}px round ${round}px)`

function jump(id: string) {
  if (window.location.hash === `#${id}`) document.getElementById(id)!.scrollIntoView()
  else window.location.hash = id
}

/** La fila elegida crece hasta llenar la pantalla y se recoge en el bloc de papeles de la escena siguiente. */
export async function openFolder(row: HTMLElement, text: HTMLElement, go: () => void) {
  if (reducedMotion || busy) {
    go()
    return jump('prepara')
  }
  busy = true
  const { backgroundColor, color, fontSize } = getComputedStyle(text)
  const folder = getComputedStyle(row).getPropertyValue('--folder')
  const at = text.getBoundingClientRect()
  const cover = document.createElement('div')
  cover.className = 'cover'
  cover.ariaHidden = 'true'
  Object.assign(cover.style, { background: folder || backgroundColor, color: getComputedStyle(row).getPropertyValue('--on') || color })
  const words = document.createElement('p')
  words.textContent = text.textContent
  Object.assign(words.style, { left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px`, fontSize })
  cover.append(words)
  document.body.append(cover)
  try {
    const full = 'inset(0px 0px 0px 0px round 0px)'
    const middle = `translate(0, ${window.innerHeight * 0.44 - at.top}px)`
    words.animate({ transform: ['none', middle] }, { duration: 380, easing: move, fill: 'forwards' })
    await cover.animate({ clipPath: [cut(row.getBoundingClientRect(), 0), full] }, { duration: 380, easing: move, fill: 'forwards' }).finished
    go()
    jump('prepara')
    // Tapa el salto mientras la escena 3D llega a su sitio.
    await wait(340)
    const sheet = document.querySelector('.pad-sheet')!.getBoundingClientRect()
    const target = document.querySelector('.pad-situation')?.getBoundingClientRect() ?? sheet
    words.animate({ transform: [middle, `translate(${target.left - at.left}px, ${target.top + 14 - at.top}px) scale(0.62)`], opacity: [1, 1, 0] }, { duration: 420, easing: move, fill: 'forwards' })
    await cover.animate({ clipPath: [full, cut(sheet, 14)] }, { duration: 420, easing: move, fill: 'forwards' }).finished
    await cover.animate({ opacity: [1, 0] }, { duration: 240, easing: 'ease-out', fill: 'forwards' }).finished
  } finally {
    cover.remove()
    busy = false
  }
}

/** La tarjeta del caso se estira hasta convertirse en la ficha, y al cerrar vuelve a su sitio. */
export function growFrom(card: HTMLElement | null, sheet: HTMLDialogElement, opening: boolean) {
  if (reducedMotion || !card) return
  const [from, to] = [card.getBoundingClientRect(), { left: (window.innerWidth - sheet.offsetWidth) / 2, top: (window.innerHeight - sheet.offsetHeight) / 2 }]
  if (!sheet.offsetWidth) return
  const small = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / sheet.offsetWidth}, ${from.height / sheet.offsetHeight})`
  const frames = [{ transform: small, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }]
  sheet.animate(opening ? frames : frames.reverse(), { duration: opening ? 460 : 260, easing: opening ? 'cubic-bezier(0.32, 0.72, 0, 1)' : 'cubic-bezier(0.23, 1, 0.32, 1)' })
  if (opening) for (const el of sheet.children) el.animate({ opacity: [0, 0, 1] }, { duration: 420, easing: 'ease-out' })
}
