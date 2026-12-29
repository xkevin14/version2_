import { useSyncExternalStore, type CSSProperties } from 'react'
import { services, type Matter } from './content'

/** Valores que cambian en cada fotograma. Fuera de React para no volver a pintar la interfaz. */
export const live = {
  /** Escena a la que va la página: parada del recorrido y número dentro de ella. */
  goal: { stop: 0, scene: 0 },
  /** Lo que el dedo lleva arrastrado hacia la escena siguiente, como fracción de una pantalla. */
  pull: { on: false, stop: 0, project: 0 },
  pointer: { x: 0, y: 0 },
}

const page = document.documentElement.classList
/** La persona pidió menos movimiento: todo aparece ya en su sitio. Lo decide `index.html`. */
export const reducedMotion = page.contains('quieto')
/** Windows con los «Efectos de animación» apagados, casi siempre para ir más rápido: hay video y animaciones, sin grandes desplazamientos. */
export const softMotion = page.contains('suave')

/** Cierto cuando solo está la versión ligera: ahí el programa fija el destino y el movimiento lo hace el navegador por su cuenta. */
let flat = false
const flatListeners = new Set<() => void>()
export const isFlat = () => flat
export function setFlat(on: boolean) {
  document.documentElement.toggleAttribute('data-flat', on)
  if (flat === on) return
  flat = on
  flatListeners.forEach((l) => l())
}
export const useFlat = () => useSyncExternalStore((l) => (flatListeners.add(l), () => void flatListeners.delete(l)), isFlat)

type Choices = { matter: Matter; situation: string; papers: string[] }
let choices: Choices = { matter: 'vivienda', situation: '', papers: [] }
const listeners = new Set<() => void>()

export const getChoices = () => choices
export function choose(next: Partial<Choices>) {
  choices = { ...choices, ...next }
  listeners.forEach((l) => l())
}
/** Cambiar de asunto vacía los papeles marcados, que son distintos en cada uno. */
export const chooseMatter = (matter: Matter, situation = '') =>
  choose({ matter, situation, papers: matter === choices.matter ? choices.papers : [] })

export const useChoices = () =>
  useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), getChoices)

/** Color de la carpeta de una materia y el del texto que va encima. */
export const folderStyle = (id: Matter) =>
  ({ '--folder': serviceOf(id).color, '--on': id === 'contratos' ? 'var(--ink)' : 'var(--paper)' }) as CSSProperties

export const serviceOf = (id: Matter) => services.find((s) => s.id === id)!

