import type { Variants } from 'motion/react'

const ease = [0.22, 0.8, 0.3, 1] as const

/** Un texto que viaja con el gesto, con `transform` entero para que lo mueva la gráfica: el que se va sale por donde va la página y el nuevo entra detrás. `by` es la distancia; `fade`, lo que tarda en apagarse; `wait`, lo que espera para encenderse. */
export const slide = (by: string, fade = 0.36, wait = 0): Variants => ({
  hidden: (heading: number) => ({ transform: `translateY(${heading < 0 ? `-${by}` : by})`, opacity: 0 }),
  shown: { transform: `translateY(${by.replace(/[\d.]+/, '0')})`, opacity: 1, transition: { duration: 0.6, ease, opacity: { duration: 0.36 - wait, delay: wait } } },
  gone: (heading: number) => ({ transform: `translateY(${heading < 0 ? by : `-${by}`})`, opacity: 0, transition: { duration: 0.5, ease, opacity: { duration: fade } } }),
})
