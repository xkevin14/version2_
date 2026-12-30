import { MotionConfig } from 'motion/react'
import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { needsLite, rememberLite } from './device'
import { arrival, filmLoaded, usePhase } from './film'
import { Lite } from './lite/Lite'
import { livePage } from './lite/page'
import { loadMoves } from './loadMoves'
import { rehearsePaint } from './rehearse'
import { startScroll } from './scroll'
import { reducedMotion, setFlat, softMotion, useFlat } from './state'
import { Header } from './sections/Header'
import { Hero } from './sections/Hero'
import { Services } from './sections/Services'
import { Projects } from './sections/Projects'
import { Prepare } from './sections/Prepare'
import { Process } from './sections/Process'
import { Career } from './sections/Career'
import { Fees } from './sections/Fees'
import { Situations } from './sections/Situations'
import { Contact } from './sections/Contact'
import { Book, Onward, useEnded } from './sections/Onward'

const lite = needsLite()
// Antes del primer dibujo, para no montar los textos dos veces.
if (lite) setFlat(true)
// Se pide de inmediato, y no cuando React termina de pintar. La versión ligera no baja el motor 3D.
const scene = lite ? null : import('./scene/Stage')
scene?.catch(() => {})
if (!lite) void loadMoves()
const Stage = lazy(() => scene ?? import('./scene/Stage'))
/** Lo que se le espera a la escena 3D una vez descargado el video, en milisegundos. */
const PATIENCE = 8000

class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  componentDidCatch() {
    this.props.onError()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

export default function App() {
  const root = useRef<HTMLDivElement>(null)
  const [light, setLight] = useState(lite)
  /** La escena 3D sigue puesta hasta que la ligera, debajo, tiene sus dibujos. */
  const [heavy, setHeavy] = useState(!lite)
  const dropScene = useCallback(() => setHeavy(false), [])
  const [ready, setReady] = useState(false)
  const onReady = useCallback(() => setReady(true), [])
  /** El 3D falló o va a tirones: sigue la versión ligera, en el mismo sitio de la página. */
  const onError = useCallback(() => {
    rememberLite()
    setLight(true)
  }, [])

  // La escena ya muestra el video: se retira el de `index.html`.
  useEffect(() => {
    if (ready && heavy) document.getElementById('entrada')?.classList.add('lista')
  }, [ready, heavy])

  // Un equipo que tarda tanto en preparar la escena tampoco la movería bien. No se recuerda: pudo estar ocupado con otra cosa.
  useEffect(() => {
    if (light) return
    let id = 0
    // Se cuenta desde que el motor 3D ya bajó: una conexión lenta no es un equipo lento.
    void Promise.all([filmLoaded, scene?.catch(() => {})]).then(() => {
      id = window.setTimeout(() => !arrival.steady && setLight(true), PATIENCE)
    })
    return () => clearTimeout(id)
  }, [light])

  useEffect(() => {
    return startScroll()
  }, [])

  const ended = useEnded('contacto')
  const flat = useFlat()
  useEffect(() => (flat ? livePage() : loadMoves((moves) => moves.followScroll(root.current!))), [flat])

  // Después de lo anterior, para que las copias lleven ya los titulares partidos en líneas.
  const waiting = usePhase() === 'wait'
  useEffect(() => (waiting && !lite ? loadMoves(rehearsePaint) : undefined), [waiting])

  return (
    <MotionConfig reducedMotion={reducedMotion || softMotion ? 'always' : 'never'}>
      <div ref={root} data-ready={ready}>
        <a className="skip" href="#casos">Saltar a los casos</a>
        {light && <Lite alone={!heavy} onReady={dropScene} />}
        {heavy && (
          <div className="stage" aria-hidden="true">
            <SceneBoundary onError={onError}>
              <Suspense fallback={null}>
                <Stage onReady={onReady} onLost={onError} />
              </Suspense>
            </SceneBoundary>
          </div>
        )}
        <Header />
        <main>
          <Hero />
          <Services />
          <Situations />
          <Projects />
          <Prepare />
          <Career />
          <Process />
          <Fees />
          <Contact />
        </main>
        <Onward ended={ended} />
        <Book ended={ended} />
      </div>
    </MotionConfig>
  )
}
