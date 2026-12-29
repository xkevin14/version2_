import { createPortal, invalidate, useThree } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { lightWith } from './finishes'

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Espera a que la tarjeta gráfica termine de compilar, preguntando sin detenerla. */
async function compiled(gl: THREE.WebGLRenderer) {
  const programs = () => (gl.info.programs ?? []) as unknown as { isReady: () => boolean }[]
  for (const end = performance.now() + 6000; performance.now() < end && !programs().every((p) => p.isReady()); ) await pause(16)
}

type PanelProps = { ring?: boolean; intensity: number; color: string; position: [number, number, number]; scale: number | [number, number, number] }
/** Panel de luz que se refleja en las maquetas. */
const Panel = ({ ring, intensity, color, position, scale }: PanelProps) => (
  <mesh position={position} scale={scale} ref={(mesh) => void mesh?.lookAt(0, 0, 0)}>
    {ring ? <ringGeometry args={[0.25, 0.5, 64]} /> : <planeGeometry />}
    <meshBasicMaterial toneMapped={false} side={THREE.DoubleSide} color={new THREE.Color(color).multiplyScalar(intensity)} />
  </mesh>
)

/** Estudio de los objetos principales: fondo en degradado y ventanas de luz con caída, para que el latón y el mármol tengan qué reflejar. */
function studio() {
  const scene = new THREE.Scene()
  const add = (geometry: THREE.BufferGeometry, fragment: string, side: THREE.Side, at = [0, 0, 0], scale = [1, 1, 1]) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      side, toneMapped: false, depthWrite: side !== THREE.BackSide,
      vertexShader: 'varying vec3 vP; varying vec2 vUv; void main() { vP = normalize(position); vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vP; varying vec2 vUv; void main() { ${fragment} }`,
    }))
    mesh.position.set(at[0], at[1], at[2])
    mesh.scale.set(scale[0], scale[1], scale[2])
    mesh.lookAt(0, 0, 0)
    scene.add(mesh)
  }
  add(new THREE.SphereGeometry(20, 48, 32), 'float h = vP.y * 0.5 + 0.5; gl_FragColor = vec4(mix(vec3(0.05, 0.045, 0.04), vec3(0.42, 0.44, 0.46), smoothstep(0.15, 0.95, h)) + vec3(0.2, 0.15, 0.09) * exp(-pow((vP.y + 0.05) / 0.16, 2.0)), 1.0);', THREE.BackSide)
  const window = (color: string, power: number) => `vec2 e = smoothstep(vec2(0.0), vec2(0.09), min(vUv, 1.0 - vUv)); gl_FragColor = vec4(vec3(${color}) * ${power.toFixed(2)} * e.x * e.y * mix(0.65, 1.0, vUv.y), 1.0);`
  const plane = new THREE.PlaneGeometry()
  add(plane, window('1.0, 0.92, 0.8', 6), THREE.DoubleSide, [5, 6, 5], [6, 4, 1])
  add(plane, window('0.8, 0.92, 1.0', 3), THREE.DoubleSide, [-8, 2, 3], [2.4, 9, 1])
  add(plane, window('1.0, 0.97, 0.92', 2.6), THREE.DoubleSide, [8, 0, -2], [1.4, 9, 1])
  add(plane, window('1.0, 0.95, 0.88', 2), THREE.DoubleSide, [0, 9, -2], [9, 2, 1])
  return scene
}

/**
 * Prepara la escena sin congelar la página, para que el video de la entrada siga corriendo.
 * Dibujar con un programa a medio compilar detiene al navegador entero: aquí primero se encargan todos,
 * se espera a que estén y solo entonces se empieza a dibujar.
 */
export function Warmup({ onReady }: { onReady: () => void }) {
  const { gl, scene, camera } = useThree()
  const [lights] = useState(() => new THREE.Scene())
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const reflections = new THREE.PMREMGenerator(gl)
    const reflect = () => reflections.fromScene(lights, 0, 0.1, 1000, { size: 128 })
    const room = studio()
    const shine = () => reflections.fromScene(room, 0, 0.1, 100, { size: 256 })
    const prepare = async () => {
      // Ensayo: recorre los mismos pasos, pero encarga los programas en vez de dibujar.
      const render = gl.render
      gl.render = (s, c) => void gl.compile(s, c)
      try {
        reflect().dispose()
        shine().dispose()
      } finally {
        gl.render = render
      }
      await compiled(gl)
      scene.environment = reflect().texture
      lightWith(shine().texture)
      gl.compile(scene, camera)
      await compiled(gl)
    }
    prepare()
      .catch(console.error)
      .finally(() => {
        onReady()
        requestAnimationFrame(() => invalidate())
      })
  }, [gl, scene, camera, lights, onReady])

  return createPortal(
    <>
      <Panel intensity={2.2} color="#ffe9cc" position={[4, 5, 3]} scale={[5, 3, 1]} />
      <Panel intensity={0.9} color="#a9c8d8" position={[-6, 1, 2]} scale={[2, 7, 1]} />
      <Panel ring intensity={1.3} color="#ffffff" position={[0, -5, 3]} scale={3} />
      <Panel intensity={0.5} color="#ffffff" position={[0, 0, -7]} scale={[12, 4, 1]} />
    </>,
    lights,
  )
}
