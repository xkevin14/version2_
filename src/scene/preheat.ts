import * as THREE from 'three'
import { whileCalm } from '../film'
import { live } from '../state'
import { journey } from './track'

const nextFrame = () => new Promise<void>((done) => {
  // Con la pestaña oculta no hay cuadros: se sigue igual, por reloj.
  if (document.hidden) setTimeout(done, 50)
  else requestAnimationFrame(() => done())
})
/** Cierto mientras la página viaja de una escena a otra. */
const moving = () => live.pull.on || Math.abs(journey.stop - live.goal.stop) > 0.002

let turn: Promise<unknown> = Promise.resolve()

/**
 * Deja un objeto listo en la gráfica antes de que haga falta: programas, mallas, texturas y sombra.
 * Compilar no basta: hasta que algo se dibuja por primera vez, sus mallas no se suben, y ese primer cuadro detenía el viaje.
 * Aquí se dibuja de verdad, recortado a un solo punto, con la página quieta y de uno en uno.
 */
export function preheat(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, group: THREE.Object3D, stop: number) {
  const run = async () => {
    await gl.compileAsync(group, camera, scene).catch(() => {})
    await whileCalm()
    await nextFrame()
    // Si ya es su turno en la página no se espera: llegaría tarde.
    for (let i = 0; i < 600 && (!group.parent || (moving() && Math.abs(live.goal.stop - stop) > 0.5)); i++) await nextFrame()
    if (!group.parent) return
    const changed: [THREE.Object3D, boolean][] = []
    const set = (o: THREE.Object3D, visible: boolean) => {
      changed.push([o, o.visible])
      o.visible = visible
    }
    const loose: THREE.Object3D[] = []
    const lights: THREE.DirectionalLight[] = []
    const path = new Set<THREE.Object3D>()
    for (let o: THREE.Object3D | null = group; o && o !== scene; o = o.parent) path.add(o)
    scene.traverse((o) => {
      const l = o as THREE.DirectionalLight
      if (l.isDirectionalLight && l.castShadow) lights.push(l)
    })
    try {
      for (const o of scene.children) if (!(o as THREE.Light).isLight && !path.has(o)) set(o, false)
      for (const o of path) set(o, true)
      group.traverse((o) => {
        if (!o.visible) set(o, true)
        if (o.frustumCulled) loose.push(o)
        o.frustumCulled = false
      })
      for (const l of lights) l.shadow.needsUpdate = true
      gl.setScissor(0, 0, 1, 1)
      gl.setScissorTest(true)
      gl.render(scene, camera)
    } finally {
      gl.setScissorTest(false)
      for (const [o, visible] of changed.reverse()) o.visible = visible
      for (const o of loose) o.frustumCulled = true
      // La sombra guardada es ahora la de este objeto: el cuadro siguiente la rehace.
      for (const l of lights) l.shadow.needsUpdate = true
    }
  }
  const mine = turn.then(run).catch(console.error)
  turn = mine
  return mine
}
