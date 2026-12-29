import { useEffect, useState } from 'react'
import { goOn, usePlace } from '../scroll'

/** Señal de que la página sigue: acompaña al pie desde la portada y se retira al llegar a la última sección. */
export function Onward({ last }: { last: string }) {
  const [ended, setEnded] = useState(false)
  const { stop } = usePlace()
  useEffect(() => {
    const end = document.getElementById(last)
    if (!end) return
    // Cuenta como llegada cuando la última sección ocupa ya la mitad de la pantalla.
    const seen = new IntersectionObserver(([e]) => setEnded(e.isIntersecting || e.boundingClientRect.top < 0), { rootMargin: '0px 0px -50% 0px' })
    seen.observe(end)
    return () => seen.disconnect()
  }, [last])

  return (
    <button type="button" className={`onward ${ended ? '' : 'visible'} ${stop ? '' : 'first'}`} aria-label="Ir a la sección siguiente" onClick={goOn}>
      <i />
      <svg viewBox="0 0 16 9" aria-hidden="true"><path d="M1 1l7 7 7-7" /></svg>
    </button>
  )
}
