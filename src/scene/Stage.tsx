import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { modest } from '../device'
import { arrival, report, useFirst, usePhase, whileCalm } from '../film'
import { usePlace } from '../scroll'
import { getChoices, live } from '../state'
import { Aura } from './Aura'
import { Figures } from './Figures'
import { Gallery } from './Gallery'
import { Hologram } from './Hologram'
import { Notes } from './Notes'
import { Portrait } from './Portrait'
import { firstLevel, levels, Quality } from './Quality'
import { Warmup } from './Warmup'
import { advance, caseAt, ease, FOV, journey, measureSlots, mixMood, mood, moveSphere, placeCamera, PROJECTS_STOP, SCREEN, SECOND_SET, squat } from './path'

/** Cierto mientras una sección de fondo sólido tapa la pantalla entera. */
function useCovered() {
  const [covered, setCovered] = useState(false)
  useEffect(() => {
    const solids = [...document.querySelectorAll('main .solid')]
    const look = () => setCovered(solids.some((el) => {
      const { top, bottom } = el.getBoundingClientRect()
      return top <= 0 && bottom >= document.documentElement.clientHeight
    }))
    look()
    window.addEventListener('scroll', look, { passive: true })
    window.addEventListener('resize', look)
    return () => {
      window.removeEventListener('scroll', look)
      window.removeEventListener('resize', look)
    }
  }, [])
  return covered
}

export function Director() {
  const { scene, camera, size } = useThree()
  const rim = useRef<THREE.DirectionalLight>(null!)
  const key = useRef<THREE.DirectionalLight>(null!)
  const fog = useMemo(() => new THREE.Fog('#06110e', 18, 48), [])
  const background = useMemo(() => new THREE.Color('#06110e'), [])
  const tone = useRef('')
  const frame = useRef(0)
  const lastStop = useRef(-1)
  const [thrifty] = useState(modest)

  useEffect(() => {
    scene.background = background
    scene.fog = fog
  }, [scene, background, fog])

  useFrame((_, delta) => {
    if (frame.current++ % 12 === 0 && (size.width < size.height || squat()) && Math.abs(journey.stop - PROJECTS_STOP) > 0.4) measureSlots(size.width, size.height)
    advance(Math.min(delta, 0.1))
    mixMood()
    moveSphere()
    placeCamera(camera as THREE.PerspectiveCamera, size.width, size.height)
    background.copy(mood.bg)
    fog.color.copy(mood.bg)
    const inCases = Math.abs(journey.stop - PROJECTS_STOP) < 0.5
    const focus = inCases ? SCREEN.first - caseAt() * SCREEN.gap : journey.stop > 5.5 ? SECOND_SET : 0
    fog.near = size.width < size.height ? 30 : 18
    // En teléfonos bajos el objeto se aleja para caber: la niebla retrocede con él.
    if (size.width < size.height) fog.near = Math.max(30, (Math.hypot(camera.position.x, camera.position.y, camera.position.z - focus) + 8) * ease(Math.abs(journey.stop - PROJECTS_STOP), 0.6, 1))
    fog.near += 30 * (1 - ease(journey.stop, 0.3, 0.9))
    fog.far = fog.near + 30
    // En los casos la niebla esconde el resto del pasillo detrás de cada maqueta.
    const hush = 1 - ease(Math.abs(journey.stop - PROJECTS_STOP), 0.1, 0.6)
    fog.near = THREE.MathUtils.lerp(fog.near, 9, hush)
    fog.far = THREE.MathUtils.lerp(fog.far, 15.5, hush)
    key.current.position.set(3.5, 5.5, focus + 5)
    key.current.target.position.set(0, 0, focus)
    key.current.target.updateMatrixWorld()
    // Con la figura quieta la sombra apenas cambia: se rehace uno de cada cuatro cuadros. En movimiento, todos; o uno de cada dos si la gráfica es modesta.
    const { shadow } = key.current
    shadow.autoUpdate = false
    const lively = inCases || journey.stop !== lastStop.current || frame.current < 240
    if (frame.current % (!lively ? 4 : thrifty || size.width < size.height ? 2 : 1) === 0) shadow.needsUpdate = true
    lastStop.current = journey.stop
    rim.current.color.copy(mood.accent)
    rim.current.position.set(-5, 1.5, focus - 4)
    rim.current.target.position.set(0, 0, focus)
    rim.current.target.updateMatrixWorld()

    const { r, g, b } = mood.bg
    const next = 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.24 ? 'light' : 'dark'
    if (next !== tone.current) document.documentElement.dataset.tone = tone.current = next
  }, -1)

  return (
    <>
      <directionalLight ref={key} intensity={2.7} color="#ffe6c2" castShadow shadow-mapSize={window.innerWidth < 760 ? [1024, 1024] : thrifty ? [1536, 1536] : [2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.02}>
        <orthographicCamera attach="shadow-camera" args={[-4, 4, 4, -4, 0.5, 16]} />
      </directionalLight>
      <directionalLight ref={rim} intensity={3.2} />
      <ambientLight intensity={0.25} />
    </>
  )
}

/** Segundos sin movimiento para considerar la escena en reposo. */
const REST = 1.2

/**
 * Dibuja la escena. En una gráfica modesta, cuando todo está quieto y solo queda el vaivén de los objetos, dibuja unos 30 cuadros
 * por segundo en vez de 60: no se nota, y el equipo no se calienta ni gasta batería. Al menor movimiento vuelve a dibujarlos todos.
 */
function Painter() {
  const [thrifty] = useState(modest)
  const f = useRef({ key: '', choices: getChoices(), still: 0, since: 0 }).current
  useFrame(({ gl, scene, camera }, delta) => {
    const key = [journey.stop, journey.project, journey.column, live.pointer.x, live.pointer.y].map((n) => n.toFixed(3)).join()
    const choices = getChoices()
    if (key !== f.key || choices !== f.choices) Object.assign(f, { key, choices, still: 0 })
    else f.still += delta
    f.since += delta
    // La portada lleva video y los casos cuentan su historia: ahí se dibuja siempre.
    const busy = journey.stop < 0.5 || Math.abs(journey.stop - PROJECTS_STOP) < 0.7
    if (thrifty && !busy && f.still > REST && f.since < 0.03) return
    f.since = 0
    gl.render(scene, camera)
  }, 1)
  return null
}

/**
 * Ensaya la escena sin que se vea, tras la espera o mientras él camina: los primeros cuadros suben mallas, texturas y sombras a la gráfica, y la detienen.
 * Termina cuando los cuadros salen seguidos. Si en un buen rato no lo consigue, el equipo no da para el 3D.
 */
function Rehearsal({ onDone, onGiveUp }: { onDone: () => void; onGiveUp: () => void }) {
  const f = useRef({ steady: 0, time: 0, done: false }).current
  useFrame((_, delta) => {
    if (f.done || !arrival.first) return
    f.time += delta
    f.steady = delta < 0.05 ? f.steady + 1 : 0
    if (f.steady < 5 && f.time < 3.5) return
    f.done = true
    if (f.steady < 5) onGiveUp()
    else onDone()
  })
  return null
}

export default function Stage({ onReady, onLost }: { onReady: () => void; onLost: () => void }) {
  const phone = window.innerWidth < 760
  const [steps] = useState(() => levels(phone))
  const [best] = useState(() => firstLevel(steps, phone))
  const [level, setLevel] = useState(best)
  const covered = useCovered()
  const [awake, setAwake] = useState(false)
  const wake = useCallback(() => setAwake(true), [])
  const [settled, setSettled] = useState(false)
  const phase = usePhase()
  const first = useFirst()
  const [rehearsed, setRehearsed] = useState(false)
  const endRehearsal = useCallback(() => {
    setRehearsed(true)
    report('steady')
  }, [])
  // Las maquetas de los casos van las últimas, o un par de escenas antes de hacer falta.
  const [cases, setCases] = useState(false)
  const bringCases = useCallback(() => void whileCalm().then(() => setCases(true)), [])
  const { stop } = usePlace()
  const [farthest, setFarthest] = useState(0)
  if (stop > farthest) setFarthest(stop)
  const start = useCallback(() => {
    onReady()
    setTimeout(() => setSettled(true), 1500)
  }, [onReady])

  // Los equipos justos también dejan el desenfoque de los cristales, que se recalcula en cada cuadro.
  useEffect(() => void document.documentElement.toggleAttribute('data-light', steps[level].light), [steps, level])

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      live.pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      live.pointer.y = 1 - (e.clientY / window.innerHeight) * 2
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [])

  return (
    <Canvas
      shadows="percentage"
      dpr={steps[level].dpr}
      // Mientras él camina, la escena duerme en cuanto está preparada: la tarjeta gráfica es toda para el video.
      frameloop={awake && !covered && (phase === 'open' || (first && !rehearsed)) ? 'always' : 'never'}
      onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', onLost, { once: true })}
      camera={{ fov: FOV, near: 0.1, far: 90, position: [0, 0, 9] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      {settled && <Quality level={level} best={best} last={steps.length - 1} onChange={setLevel} onGiveUp={onLost} />}
      {!rehearsed && <Rehearsal onDone={endRehearsal} onGiveUp={onLost} />}
      <Director />
      <Suspense fallback={null}>
        <Figures onAll={bringCases} />
        <Portrait onShow={start} />
        <Hologram />
        <Aura />
        <Warmup onReady={wake} />
      </Suspense>
      <Suspense fallback={null}>{(cases || farthest > 1) && <Gallery />}</Suspense>
      <Notes />
      <Painter />
    </Canvas>
  )
}
