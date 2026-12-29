import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { projects } from '../content'
import { report, whileCalm } from '../film'
import { live, reducedMotion, softMotion } from '../state'
import { spotlight } from './Aura'
import { caseBuilders, type Model } from './cases'
import { preheat } from './preheat'
import { sleepWhenHidden } from './sleep'
import { caseAt, coverDistance, ease, freeBox, journey, PROJECTS_STOP, SCREEN, SPAN } from './path'

const at = new THREE.Vector3()

/** Los cuatro casos son maquetas en vivo: se ajustan al hueco que dejan los textos y cuentan su historia al llegar. */
export function Gallery() {
  const { gl, scene, camera } = useThree()
  const [models, setModels] = useState<Model[]>([])
  // De una en una, con un respiro entre medias, para no frenar el video de la entrada.
  useEffect(() => {
    // La última que se montó queda lista en la gráfica antes de seguir con otra.
    const last = models.at(-1)
    const ready = last ? preheat(gl, scene, camera, last.group, PROJECTS_STOP) : Promise.resolve()
    if (models.length === caseBuilders.length) return void ready.then(() => report('rest'))
    let alive = true
    const id = setTimeout(async () => {
      await ready
      await whileCalm()
      if (!alive) return
      const made = caseBuilders[models.length]()
      sleepWhenHidden(made.group)
      setModels([...models, made])
    }, 90)
    return () => {
      alive = false
      clearTimeout(id)
    }
  }, [models, gl, scene, camera])
  const root = useRef<THREE.Group>(null!)
  const state = useMemo(() => ({ seen: false, frame: 0, time: 0, told: [0, 0, 0, 0], box: { x: 0, y: 0, w: 1, h: 1 }, chip: { w: 0, h: 0 }, goal: null as ReturnType<typeof freeBox> }), [])

  useFrame(({ size: { width: w, height: h }, camera }, delta) => {
    const visible = journey.stop > 4.3 && journey.stop < 5.7
    root.current.visible = visible
    if (!visible && !state.seen) return
    state.seen = visible
    const chip = document.getElementById('cifra')
    if (!visible) {
      if (chip) chip.style.opacity = '0'
      state.told.fill(0)
      return
    }
    const dt = Math.min(delta, 0.05)
    if (!reducedMotion) state.time += dt
    if (state.frame++ % 20 === 0) {
      const first = !state.goal
      if (chip) state.chip = { w: chip.offsetWidth, h: chip.offsetHeight }
      state.goal = freeBox(w, h) ?? state.goal ?? (w > h ? { x: w * 0.42, y: 76, w: w * 0.58, h: h - 150 } : { x: 0, y: 64, w, h: h * 0.42 })
      if (first) Object.assign(state.box, state.goal)
    }
    for (const key of ['x', 'y', 'w', 'h'] as const) state.box[key] = THREE.MathUtils.damp(state.box[key], state.goal![key], 9, dt)
    const { box } = state
    const now = caseAt()
    const unit = (SPAN * coverDistance(w / h) * 0.95) / h
    const near = 1 - Math.abs(journey.stop - PROJECTS_STOP) / 0.7

    models.forEach((model, i) => {
      const u = journey.project - i
      const { group, size: [mw, mh, middle], turn } = model
      // El siguiente asoma desde el fondo; el anterior sube para dejar pasar a la cámara.
      group.visible = u > -0.75 && u < 0.97
      if (!group.visible) {
        state.told[i] = 0
        return
      }
      if (reducedMotion) state.told[i] = 1
      else if (i === now && u > 0.26 && near > 0.72) state.told[i] = Math.min(1, state.told[i] + dt / model.seconds)
      const scale = Math.min((box.w * unit * 0.8) / mw, (box.h * unit * 0.79) / mh)
      const leave = ease(u, 0.56, 0.96)
      // La que se va sube y la que llega entra desde abajo: el mismo sentido que el gesto.
      const climb = reducedMotion || softMotion ? 0 : (leave - (1 - ease(u, -0.42, 0.12))) * h * unit
      group.scale.setScalar(scale)
      group.position.set(
        (box.x + box.w / 2 - w / 2) * unit,
        (h / 2 - box.y - box.h / 2) * unit - (middle - 0.12) * scale + climb,
        SCREEN.first - i * SCREEN.gap,
      )
      if (i === now) Object.assign(spotlight, { x: group.position.x, y: group.position.y + middle * scale })
      const calm = reducedMotion ? 0 : 1
      group.rotation.set(0.2 - live.pointer.y * 0.08, turn + live.pointer.x * 0.34 + Math.sin(state.time * 0.55 + i) * 0.07 * calm + (1 - ease(u, 0, 0.45)) * 0.9 * calm, 0)
      model.play(state.told[i], state.time)

      if (i !== now || !chip) return
      const count = THREE.MathUtils.smoothstep(state.told[i], ...model.count)
      const { from, to } = projects[i].figure
      const number = String(Math.round(THREE.MathUtils.lerp(from, to, count)))
      const b = chip.querySelector('b')!
      if (b.textContent !== number) b.textContent = number
      // El rótulo ya es del caso siguiente en cuanto cambia la escena: la cifra anterior se retira antes.
      chip.style.opacity = live.goal.scene !== i ? '0' : String(ease(state.told[i], model.count[0] - 0.05, model.count[0] + 0.06) * (1 - leave) * ease(near, 0.8, 0.95))
      group.updateWorldMatrix(true, false)
      at.set(...model.label).applyMatrix4(group.matrixWorld).project(camera)
      const [x, y] = [((at.x + 1) / 2) * w, ((1 - at.y) / 2) * h]
      chip.style.transform = `translate(${Math.min(x, w - state.chip.w - 12)}px, ${Math.max(y, box.y + state.chip.h / 2 + 4)}px) translateY(-50%)`
    })
  })

  return <group ref={root}>{models.map((m, i) => <primitive key={projects[i].id} object={m.group} />)}</group>
}
