import * as THREE from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

export type Pose = { position: number[]; quaternion: number[]; scale: number[] }
export type Flight = { center: number[]; dir: number[]; axis: number[]; turn: number; delay: number; stage: number }
type Chunk = [offset: number, length: number]
type Packed = { finish: string; vertices: number; indices: number; min: number[]; step: number; uvMin: number[]; uvStep: number; chunks: Record<'position' | 'normal' | 'uv' | 'color' | 'index', Chunk> }
export type Model = { tilt?: number; pose: Pose; parts: (Flight & { pose: Pose; shapes: { finish: string; geometry: THREE.BufferGeometry }[] })[] }

/** Lee un objeto de `public/models`, hecho por `scripts/modelos.mjs`: una ficha en JSON y, detrás, las mallas comprimidas. */
export async function loadModel(name: string): Promise<Model> {
  const answer = await fetch(`/models/${name}.bin`)
  if (!answer.ok) throw new Error(`Falta el modelo ${name}`)
  const [file] = await Promise.all([answer.arrayBuffer(), MeshoptDecoder.ready])
  const size = new DataView(file).getUint32(0, true)
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size)))
  const open = (p: Packed) => {
    const bytes = (key: keyof Packed['chunks'], stride: number) => {
      const out = new Uint8Array(p.vertices * stride)
      MeshoptDecoder.decodeVertexBuffer(out, p.vertices, stride, new Uint8Array(file, 4 + size + p.chunks[key][0], p.chunks[key][1]))
      return out
    }
    const [at, uv] = [new Uint16Array(bytes('position', 8).buffer), new Uint16Array(bytes('uv', 4).buffer)]
    const [position, texture] = [new Float32Array(p.vertices * 3), new Float32Array(p.vertices * 2)]
    for (let i = 0; i < p.vertices; i++) {
      for (let k = 0; k < 3; k++) position[i * 3 + k] = p.min[k] + at[i * 4 + k] * p.step
      for (let k = 0; k < 2; k++) texture[i * 2 + k] = p.uvMin[k] + uv[i * 2 + k] * p.uvStep
    }
    const index = new Uint32Array(p.indices)
    MeshoptDecoder.decodeIndexBuffer(new Uint8Array(index.buffer), p.indices, 4, new Uint8Array(file, 4 + size + p.chunks.index[0], p.chunks.index[1]))
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
    geometry.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bytes('normal', 4).buffer), 4, true))
    geometry.setAttribute('uv', new THREE.BufferAttribute(texture, 2))
    geometry.setAttribute('color', new THREE.BufferAttribute(bytes('color', 4), 4, true))
    geometry.setIndex(new THREE.BufferAttribute(index, 1))
    return { finish: p.finish, geometry }
  }
  return { ...head, parts: head.parts.map((part: { shapes: Packed[] }) => ({ ...part, shapes: part.shapes.map(open) })) }
}
