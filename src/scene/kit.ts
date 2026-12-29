import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type Vec = [number, number, number]
export type Solid = [geometry: THREE.BufferGeometry, material: THREE.Material, at?: Vec, turn?: Vec | THREE.Quaternion]

/** Azar que siempre sale igual: las vetas y los vuelos no cambian entre visitas. */
export function dice(seed: number) {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

export const box = (w: number, h: number, d: number, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1))
export const rod = (r: number, h: number, n = 48) => new THREE.CylinderGeometry(r, r, h, n)
export const ball = (r: number) => new THREE.SphereGeometry(r, r < 0.07 ? 24 : 40, r < 0.07 ? 16 : 26)
export const ring = (r: number, thick: number, n = 112) => new THREE.TorusGeometry(r, thick, thick > 0.06 ? 24 : 14, n)
/** Pieza torneada. Los puntos van de abajo arriba; los repetidos marcan una arista viva. */
export function turned(profile: [number, number][], n = 104) {
  const parts: THREE.BufferGeometry[] = []
  let run: [number, number][] = []
  const close = () => {
    if (run.length > 1) parts.push(new THREE.LatheGeometry(run.map(([x, y]) => new THREE.Vector2(x, y)), n))
  }
  for (const p of profile) {
    const end = run.at(-1)
    if (end && end[0] === p[0] && end[1] === p[1]) {
      close()
      run = [p]
    } else run.push(p)
  }
  close()
  return parts.length > 1 ? mergeGeometries(parts) : parts[0]
}
export const cut = (outline: THREE.Shape, depth: number, bevel = 0.015, curveSegments = 32) =>
  new THREE.ExtrudeGeometry(outline, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, bevelOffset: -bevel, curveSegments }).translate(0, 0, bevel)
export const polygon = (points: [number, number][]) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))

/** Coordenadas de textura según la cara que mira cada triángulo: la veta conserva su tamaño en todas las piezas. */
function project(g: THREE.BufferGeometry) {
  const { position: p, normal: n } = g.attributes
  const uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i += 3) {
    const axis = [0, 1, 2].map((k) => Math.abs(n.getComponent(i, k) + n.getComponent(i + 1, k) + n.getComponent(i + 2, k)))
    const [a, b] = axis[0] > axis[1] && axis[0] > axis[2] ? [2, 1] : axis[1] > axis[2] ? [0, 2] : [0, 1]
    for (let v = i; v < i + 3; v++) uv.set([p.getComponent(v, a), p.getComponent(v, b)], v * 2)
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
}

/** Une en una malla todo lo que comparte acabado. */
export function solid(parts: Solid[]) {
  const group = new THREE.Group()
  const m = new THREE.Matrix4()
  const cast = dice(parts.length * 131 + 7)
  for (const material of new Set(parts.map((p) => p[1]))) {
    const pieces = parts
      .filter((p) => p[1] === material)
      .map(([geometry, , at = [0, 0, 0], turn = [0, 0, 0]]) => {
        const g = geometry.index ? geometry.toNonIndexed() : geometry.clone()
        for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name)
        g.applyMatrix4((turn instanceof THREE.Quaternion ? m.makeRotationFromQuaternion(turn) : m.makeRotationFromEuler(new THREE.Euler(...turn))).setPosition(...at))
        project(g)
        // Cada pieza sale del horno con su tono.
        const { count } = g.attributes.position
        g.setAttribute('tone', new THREE.BufferAttribute(new Float32Array(count).fill(material.name === 'tile' ? 0.62 + cast() * 0.38 : 1), 1))
        return g
      })
    group.add(new THREE.Mesh(mergeGeometries(pieces), material))
  }
  return group
}
