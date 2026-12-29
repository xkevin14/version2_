import '@fontsource-variable/hanken-grotesk'
import '@fontsource/marcellus'
import { Canvas, useThree } from '@react-three/fiber'
import { Suspense, useState } from 'react'
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import { projects } from '../../src/content'
import { caseBuilders } from '../../src/scene/cases'
import { Figures } from '../../src/scene/Figures'
import { finishes } from '../../src/scene/finishes'
import { Hologram } from '../../src/scene/Hologram'
import { coverDistance, FOV, journey, restPose, SCREEN, travel } from '../../src/scene/path'
import { Director } from '../../src/scene/Stage'
import { Warmup } from '../../src/scene/Warmup'
import { live } from '../../src/state'
import { pack } from './pack'

/** Lado del cuadro, en unidades de la escena: deja sitio a las piezas sueltas. */
const SIDE = 7
const CASE = { w: 7, h: 6.2 }
const ASPECT = 16 / 9
/** Pasos de cada animación y ancho con el que se dibujan: casi el que tienen en una pantalla de 1080 líneas. */
const STEPS = { figure: 28, case: 60 }
const WIDE = { figure: 832, case: 980 }
const FIGURES = [['casa', 1], ['contrato', 2], ['maletin', 3], ['llave', 4], ['columna', 7], ['escalones', 8], ['equilibrio', 9]] as const

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const canvas = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h })
const url = (c: HTMLCanvasElement, quality: number) => c.toDataURL('image/webp', quality)

const packed = (frames: ImageData[]) => {
  const { film, sheet } = pack(frames)
  // Copia a tres cuartos para pantallas pequeñas y equipos con poca memoria (`src/lite/films.ts`).
  const medium = canvas(sheet.width * 0.75, sheet.height * 0.75)
  const g = medium.getContext('2d')!
  g.imageSmoothingQuality = 'high'
  g.drawImage(sheet, 0, 0, medium.width, medium.height)
  return { film: url(sheet, 0.86), medium: url(medium, 0.86), steps: film, size: `${sheet.width}x${sheet.height}` }
}

function Studio() {
  const { gl, scene, camera: c, advance, setSize } = useThree()
  const camera = c as THREE.PerspectiveCamera
  const at = new THREE.Vector3()
  const target = new THREE.Vector3()

  const hide = (keep: (o: THREE.Object3D) => boolean) => {
    const was = scene.children.map((o) => [o, o.visible] as const)
    for (const o of scene.children) if (!(o as THREE.Light).isLight && !keep(o)) o.visible = false
    return () => was.forEach(([o, v]) => (o.visible = v))
  }
  /** Dibuja en el lienzo `to`, con el fondo transparente, un cuadro de `w` por `h` unidades. */
  const shoot = (to: HTMLCanvasElement, x: number, y: number, pw: number, ph: number, w: number, h: number) => {
    const distance = camera.position.distanceTo(target)
    camera.clearViewOffset()
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(h / 2 / distance))
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    camera.lookAt(target)
    camera.updateMatrixWorld()
    const { background, fog } = scene
    scene.background = scene.fog = null
    gl.setClearColor(0, 0)
    scene.traverse((o) => { const l = o as THREE.DirectionalLight; if (l.isDirectionalLight && l.castShadow) l.shadow.needsUpdate = true })
    gl.render(scene, camera)
    Object.assign(scene, { background, fog })
    const g = to.getContext('2d')!
    g.imageSmoothingQuality = 'high'
    g.drawImage(gl.domElement, x, y, pw, ph)
  }
  const size = (w: number, h: number) => {
    setSize(w, h)
    gl.setPixelRatio(2)
    gl.setSize(w, h)
  }
  let clock = 1
  const step = (stop: number, project = 0, column = 4) => {
    Object.assign(journey, { stop, project, column })
    Object.assign(live.goal, { stop, scene: project })
    advance(clock)
  }
  const figure = (stop: number) => {
    restPose(stop, ASPECT, camera.position, target)
    for (const o of scene.children) if (o.type === 'Group' && Math.abs(o.position.y - travel(stop)) < 1e-6) o.position.y = 0
    return hide((o) => o.type === 'Group' && o.visible && !o.userData.sphere)
  }

  Object.assign(window, {
    async draw(name: string) {
      const found = FIGURES.find(([n]) => n === name)
      if (found) {
        const [, stop] = found
        if (finishes.print.map) finishes.print.map.needsUpdate = true
        size(1100, 1100)
        // La columna no llega en piezas: sube tramo a tramo.
        const grows = name === 'columna'
        const cell = WIDE.figure
        const still = canvas(1100, 1100)
        const frames: ImageData[] = []
        const last = STEPS.figure - 1
        for (let i = 0; i <= last; i++) {
          const p = i / last
          const shown = 0.05 + 0.95 * p
          step(grows ? stop : stop - (1 - (0.22 + 0.78 * shown)), 0, grows ? 1 + 3 * p : 4)
          const back = figure(stop)
          const one = canvas(cell, cell)
          shoot(one, 0, 0, cell, cell, SIDE, SIDE)
          frames.push(one.getContext('2d')!.getImageData(0, 0, cell, cell))
          if (i === last) shoot(still, 0, 0, 1100, 1100, SIDE, SIDE)
          back()
        }
        return { ...packed(frames), still: url(still, 0.92) }
      }
      const sphere = /^esfera-(\d)$/.exec(name)
      if (sphere) {
        const stop = +sphere[1]
        size(1000, 1000)
        // La esfera se va llenando de signos.
        for (let i = 0; i < 30; i++) {
          step(stop)
          clock += 0.1
        }
        step(stop)
        restPose(stop, ASPECT, camera.position, target)
        const back = hide((o) => !!o.userData.sphere)
        const raw = canvas(1000, 1000)
        // Es luz que se suma: se dibuja sobre negro y el brillo pasa a ser la transparencia.
        gl.domElement.style.background = '#000'
        shoot(raw, 0, 0, 1000, 1000, SIDE + 0.6, SIDE + 0.6)
        back()
        const g = raw.getContext('2d')!
        const pixels = g.getImageData(0, 0, 1000, 1000)
        for (let i = 0; i < pixels.data.length; i += 4) {
          const d = pixels.data
          const a = d[i + 3] / 255
          const [r, gr, b] = [d[i] * a, d[i + 1] * a, d[i + 2] * a]
          const top = Math.max(r, gr, b, 0.001)
          d.set([(r / top) * 255, (gr / top) * 255, (b / top) * 255, top], i)
        }
        g.putImageData(pixels, 0, 0)
        return { still: url(raw, 0.8) }
      }
      const k = projects.findIndex((p) => p.id === name)
      const model = caseBuilders[k]()
      const { group, size: [w, h, middle], turn } = model
      scene.add(group)
      size(1400, 1240)
      const [cw, ch] = [WIDE.case, (WIDE.case * CASE.h) / CASE.w]
      const still = canvas(1400, 1240)
      const frames: ImageData[] = []
      const last = STEPS.case - 1
      for (let i = 0; i <= last; i++) {
        step(5, k + 0.55)
        group.position.set(0, 0.12 - middle, SCREEN.first - k * SCREEN.gap)
        group.rotation.set(0.2, turn, 0)
        model.play(i / last, 0)
        target.set(0, -0.28, group.position.z)
        camera.position.set(0, -0.28, group.position.z + coverDistance(ASPECT) * 0.95)
        const back = hide((o) => o === group)
        group.visible = true
        const one = canvas(cw, ch)
        shoot(one, 0, 0, cw, ch, CASE.w, CASE.h)
        frames.push(one.getContext('2d')!.getImageData(0, 0, cw, ch))
        if (i === last) shoot(still, 0, 0, 1400, 1240, CASE.w, CASE.h)
        back()
      }
      group.updateWorldMatrix(true, false)
      at.set(...model.label).applyMatrix4(group.matrixWorld).project(camera)
      scene.remove(group)
      const round = (x: number) => Math.round(x * 1000) / 1000
      return { ...packed(frames), still: url(still, 0.92), facts: { id: name, w, h, label: [round((at.x + 1) / 2), round((1 - at.y) / 2)], count: model.count, seconds: model.seconds } }
    },
  })
  return null
}

/** Fuera de `Page`: si cambiara en cada pintada, las figuras se volverían a cargar. */
const announce = () => void wait(1500).then(() => document.fonts.ready).then(() => (document.title = 'listo'))

function Page() {
  const [awake, setAwake] = useState(false)
  return (
    <Canvas shadows="percentage" dpr={2} frameloop="never" camera={{ fov: FOV, near: 0.1, far: 90, position: [0, 0, 9] }} gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}>
      <Director />
      <Suspense fallback={null}>
        <Figures onAll={announce} />
        <group userData={{ sphere: true }}><Hologram /></group>
        <Warmup onReady={() => setAwake(true)} />
      </Suspense>
      {awake && <Studio />}
    </Canvas>
  )
}
createRoot(document.getElementById('root')!).render(<Page />)
