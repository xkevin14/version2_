import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { stops, type Matter } from '../content'
import { arrival, filmLoaded, noScene, report, sceneSteady, whileCalm } from '../film'
import { onPlace } from '../scroll'
import { getChoices, live, reducedMotion, serviceOf } from '../state'
import { dress, finishes, ownFinish, type Finish } from './finishes'
import { cut, polygon } from './kit'
import { loadModel, type Flight, type Model, type Pose } from './models'
import { CAREER_STOP, ease, journey, mood, PROJECTS_STOP, SCREEN, SECOND_SET, travel } from './path'
import { tip } from './poses'
import { preheat } from './preheat'
import { sleepWhenHidden } from './sleep'
import { writing } from './writing'

type Part = Omit<Flight, 'center' | 'dir' | 'axis'> & { node: THREE.Group; inner: THREE.Group; center: THREE.Vector3; dir: THREE.Vector3; axis: THREE.Vector3; own: { material: THREE.MeshStandardMaterial; color: THREE.Color }[] }
type Entry = { id: string; stop: number; matter?: Matter; tilt?: number; group: THREE.Group; parts: Part[]; here: number; ready: boolean }

/** Archivo y parada de cada figura, en el orden en que hacen falta. */
const MODELS: [name: string, stop: number][] = [['balanza', 0], ['casa', 1], ['contrato', 2], ['maletin', 3], ['llave', 4], ['columna', 7], ['escalones', 8], ['equilibrio', 9]]
/** La primera consulta repite la figura del área que elige quien visita. */
const ADVICE = 6
const MATTERS: Matter[] = ['vivienda', 'contratos', 'trabajo', 'herencias']

const place = (o: THREE.Object3D, { position, quaternion, scale }: Pose) => {
  o.position.fromArray(position)
  o.quaternion.fromArray(quaternion)
  o.scale.fromArray(scale)
}

/** Monta una figura; las del área de consulta comparten formas y llevan acabados propios. */
function mount(made: Model, stop: number): Entry[] {
  const assemble = (stop: number, matter?: Matter): Entry => {
    const [group, base] = [new THREE.Group(), new THREE.Group()]
    group.add(base)
    place(base, made.pose)
    group.position.z = stop > PROJECTS_STOP ? SECOND_SET : 0
    group.visible = false
    sleepWhenHidden(group)
    const parts = made.parts.map(({ shapes, pose, center, dir, axis, ...flight }): Part => {
      const [node, inner] = [new THREE.Group(), new THREE.Group()]
      base.add(node)
      node.add(inner)
      place(inner, pose)
      const own: Part['own'] = []
      shapes.forEach((s) => {
        let material: THREE.MeshStandardMaterial = finishes[s.finish as Finish]
        if (matter) own.push({ material: (material = ownFinish(material)), color: material.color.clone() })
        const mesh = new THREE.Mesh(s.geometry, material)
        mesh.matrixAutoUpdate = false
        mesh.castShadow = mesh.receiveShadow = true
        inner.add(mesh)
      })
      return { ...flight, node, inner, own, center: new THREE.Vector3(...center), dir: new THREE.Vector3(...dir), axis: new THREE.Vector3(...axis) }
    })
    return { id: `${stop}${matter ?? ''}`, stop, matter, tilt: made.tilt, group, parts, here: matter === getChoices().matter ? 1 : 0, ready: false }
  }
  return stop >= 1 && stop <= 4 ? [assemble(stop), assemble(ADVICE, MATTERS[stop - 1])] : [assemble(stop)]
}

/** Marcos de latón que la cámara atraviesa al pasar de un caso a otro. */
function frames() {
  const [w, h, t] = [SCREEN.width / 2 + 0.16, SCREEN.height / 2 + 0.16, 0.14]
  const shape = polygon([[-w - t, -h - t], [w + t, -h - t], [w + t, h + t], [-w - t, h + t]])
  shape.holes.push(new THREE.Path([[-w, -h], [-w, h], [w, h], [w, -h]].map(([x, y]) => new THREE.Vector2(x, y))))
  const geometry = cut(shape, 0.3, 0.05)
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3).fill(1), 3))
  const group = new THREE.Group()
  for (let i = 0; i < 4; i++) group.add(new THREE.Mesh(geometry, finishes.gold).translateZ(SCREEN.first - i * SCREEN.gap))
  return group
}

/** Objetos de cada parada: sus partes llegan sueltas, encajan, y al seguir se separan para dar paso al siguiente. */
export function Figures({ onAll }: { onAll: () => void }) {
  const { gl, scene, camera } = useThree()
  const [entries, setEntries] = useState<Entry[]>([])
  useEffect(() => {
    let alive = true
    const bring = async () => {
      const dressed = writing(stops[2].accent).then(dress).then(() => {
        for (const m of Object.values(finishes)) for (const map of [m.map, m.normalMap, m.roughnessMap]) if (map) gl.initTexture(map)
      }, console.error)
      const prepared: Promise<unknown>[] = []
      // Los archivos se adelantan en cuanto el video tiene lo suyo: así, quien baja nada más abrir no se encuentra la escena vacía.
      const gone = new Promise<void>((r) => {
        if (live.goal.stop) return r()
        const off = onPlace(() => (off(), r()))
      })
      const files = new Map<string, Promise<Model>>()
      const fetchModel = (name: string) => files.get(name) ?? files.set(name, loadModel(name)).get(name)!
      void filmLoaded.then(() => MODELS.slice(1, 5).forEach(([name]) => fetchModel(name).catch(() => {})))
      const left = [...MODELS]
      while (left.length) {
        // El primero no espera a nada. Los demás ceden la gráfica hasta que la escena ya se mueve bien, salvo que alguien ya vaya hacia ellos.
        if (left.length < MODELS.length) await Promise.race([sceneSteady, gone])
        // Va antes el de la escena que se está mirando.
        const next = left.length === MODELS.length ? 0 : left.reduce((a, [, s], i) => (Math.abs(s - live.goal.stop) < Math.abs(left[a][1] - live.goal.stop) ? i : a), 0)
        const [[name, stop]] = left.splice(next, 1)
        const [model] = await Promise.all([fetchModel(name), dressed])
        if (stop) await whileCalm()
        if (!alive) return
        const made = mount(model, stop)
        setEntries((old) => [...old, ...made])
        // Se deja ver cuando la gráfica ya lo tiene entero: dibujar antes detendría la página.
        const compiled = made.map((e) => preheat(gl, scene, camera, e.group, e.stop).then(() => void (e.ready = true)))
        prepared.push(...compiled)
        if (stop === 0) void Promise.all(compiled).then(() => report('first'))
      }
      await Promise.all(prepared)
      if (alive) onAll()
    }
    void bring().catch((error) => {
      console.error(error)
      if (alive) noScene()
    })
    return () => {
      alive = false
      setEntries([])
    }
  }, [gl, scene, camera, onAll])

  const gates = useMemo(frames, [])
  const clock = useRef({ time: 0, intro: reducedMotion ? 1 : 0 }).current
  const t = useMemo(() => ({ q: new THREE.Quaternion(), c: new THREE.Vector3() }), [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    if (!reducedMotion) clock.time += dt
    // En el ensayo se dibuja ya armada, para que la gráfica la conozca, sin gastar su llegada.
    const rehearsing = arrival.phase !== 'open'
    if (entries[0]?.ready && !rehearsing) clock.intro = Math.min(1, clock.intro + Math.min(delta, 0.12) / (journey.stop > 0.2 ? 0.5 : 2.2))
    gates.visible = Math.abs(journey.stop - PROJECTS_STOP) < 0.7
    const { matter, papers } = getChoices()

    for (const entry of entries) {
      const { stop, group, parts, tilt, matter: own } = entry
      if (entry.matter) entry.here = reducedMotion ? Number(entry.matter === matter) : THREE.MathUtils.clamp(entry.here + (entry.matter === matter ? dt : -dt) / 0.75, 0, 1)
      const near = 1 - Math.abs(journey.stop - stop)
      const shown = Math.min((near - 0.22) / 0.78, entry.matter ? entry.here : 1, stop === 0 && !rehearsing ? clock.intro : 1)
      group.visible = shown > 0 && entry.ready
      if (!group.visible) continue
      group.position.y = travel(stop)
      group.rotation.y = Math.sin(clock.time * 0.5 + stop) * 0.035 + live.pointer.x * 0.05
      if (tilt !== undefined) tip(parts[3].inner, [parts[4].inner, parts[5].inner], tilt + Math.sin(clock.time * 0.9) * 0.018)
      const far = stop === 0 && clock.intro < 1 ? 4.2 : 2.6

      parts.forEach(({ node, center, dir, axis, turn, delay, stage, own: tinted }, i) => {
        const u = ease(shown * 1.6 - delay * 0.6)
        let size = ease(u, 0, 0.55)
        const away = 1 - u
        node.quaternion.setFromAxisAngle(axis, away * turn)
        node.position.copy(center).addScaledVector(dir, away * far)
        if (stop === CAREER_STOP) {
          // Cada tramo baja girando y se asienta sobre el anterior.
          const down = ease(journey.column - stage)
          node.position.y += (1 - down) * 1.5
          node.quaternion.multiply(t.q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, (1 - down) * 1.4))
          size *= ease(down, 0, 0.35)
        }
        size = Math.max(size, 0.0001)
        node.scale.setScalar(size)
        node.position.sub(t.c.copy(center).multiplyScalar(size).applyQuaternion(node.quaternion))
        if (!own) return
        const ready = papers.length / serviceOf(matter).papers.length
        const rate = reducedMotion ? 1 : 1 - Math.exp(-5 * dt)
        for (const { material, color } of tinted) material.color.lerp((i + 0.5) / parts.length < ready ? mood.accent : color, rate)
      })
    }
  })

  return (
    <>
      {entries.map((e) => <primitive key={e.id} object={e.group} />)}
      <primitive object={gates} />
    </>
  )
}
