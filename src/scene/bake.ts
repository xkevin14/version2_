import * as THREE from 'three'

export type Shape = { finish: string; position: Float32Array; normal: Float32Array; uv: Float32Array; color: Float32Array; index: Uint32Array }

/** Parte los triángulos grandes, para poder curvar una lámina. Cada arista se corta por su mitad: no quedan grietas. */
export function refine(g: THREE.BufferGeometry, longest = 0.13) {
  const src = g.index ? g.toNonIndexed() : g
  const [P, N, U] = [src.attributes.position.array, src.attributes.normal.array, src.attributes.uv?.array]
  const [p, n, u]: number[][] = [[], [], []]
  type V = number[]
  const read = (i: number): V => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], U ? U[i * 2] : 0, U ? U[i * 2 + 1] : 0]
  const long = (a: V, b: V) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
  const half = (a: V, b: V) => a.map((x, k) => (x + b[k]) / 2)
  const limit = longest * longest
  const push = (a: V, b: V, c: V) => {
    const [ab, bc, ca] = [long(a, b), long(b, c), long(c, a)]
    if (ab <= limit && bc <= limit && ca <= limit) {
      for (const v of [a, b, c]) {
        p.push(v[0], v[1], v[2])
        const l = Math.hypot(v[3], v[4], v[5]) || 1
        n.push(v[3] / l, v[4] / l, v[5] / l)
        u.push(v[6], v[7])
      }
    } else if (ab >= bc && ab >= ca) {
      const m = half(a, b)
      push(a, m, c)
      push(m, b, c)
    } else if (bc >= ca) {
      const m = half(b, c)
      push(a, b, m)
      push(a, m, c)
    } else {
      const m = half(c, a)
      push(a, b, m)
      push(m, b, c)
    }
  }
  for (let i = 0; i < P.length / 3; i += 3) push(read(i), read(i + 1), read(i + 2))
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  out.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3))
  out.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2))
  return out
}

/** Une los vértices repetidos. */
function weld(g: THREE.BufferGeometry, finish: string): Shape {
  const [P, N, U, C] = [g.attributes.position.array, g.attributes.normal.array, g.attributes.uv.array, g.attributes.color.array]
  const count = P.length / 3
  const size = 2 ** Math.ceil(Math.log2(count * 2 + 1))
  const table = new Int32Array(size).fill(-1)
  const index = new Uint32Array(count)
  const keep: number[] = []
  const q = (i: number, k: number) => (k < 3 ? Math.round(P[i * 3 + k] * 2e4) : k < 6 ? Math.round(N[i * 3 + k - 3] * 90) : k < 8 ? Math.round(U[i * 2 + k - 6] * 4e3) : Math.round(C[i * 3 + 1] * 120))
  for (let i = 0; i < count; i++) {
    let h = 17
    for (let k = 0; k < 9; k++) h = Math.imul(h ^ q(i, k), 16777619)
    let slot = (h ^ (h >>> 15)) & (size - 1)
    for (;;) {
      const at = table[slot]
      if (at < 0) {
        table[slot] = keep.length
        index[i] = keep.length
        keep.push(i)
        break
      }
      let same = true
      for (let k = 0; k < 9 && same; k++) same = q(keep[at], k) === q(i, k)
      if (same) {
        index[i] = at
        break
      }
      slot = (slot + 1) & (size - 1)
    }
  }
  const pick = (from: ArrayLike<number>, n: number) => {
    const out = new Float32Array(keep.length * n)
    keep.forEach((i, at) => {
      for (let k = 0; k < n; k++) out[at * n + k] = from[i * n + k]
    })
    return out
  }
  return { finish, position: pick(P, 3), normal: pick(N, 3), uv: pick(U, 2), color: pick(C, 3), index }
}

/** El cuero gastado llega a ser más claro que su color: se guarda dividido. Su acabado lo compensa (`finishes.ts`). */
const WORN = 1.5
const STEPS = [1.7, 2.7, 4, 6, 9, 13]
const REACH = 17
/** Direcciones repartidas por media esfera, más juntas hacia arriba. */
const RAYS = Array.from({ length: 28 }, (_, i) => {
  const z = Math.sqrt(1 - ((i + 0.5) / 28) * 0.94)
  const r = Math.sqrt(1 - z * z)
  return [Math.cos(i * 2.399963) * r, Math.sin(i * 2.399963) * r, z]
})

/**
 * Sombra propia: cada punto mira alrededor y se oscurece según lo encerrado que está.
 * El objeto entero se reparte en una cuadrícula, y los rayos avanzan por ella a pasos.
 */
export function shade(nodes: THREE.Object3D[]): Shape[][] {
  const meshes: { mesh: THREE.Mesh; part: number; world: Float32Array; facing: Float32Array }[] = []
  const bounds = new THREE.Box3()
  const [a, b, c, normal] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix3()]
  nodes.forEach((node, part) => {
    node.updateMatrixWorld(true)
    node.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      const world = Float32Array.from(o.geometry.attributes.position.array)
      const facing = Float32Array.from(o.geometry.attributes.normal.array)
      normal.getNormalMatrix(o.matrixWorld)
      for (let i = 0; i < world.length; i += 3) {
        a.fromArray(world, i).applyMatrix4(o.matrixWorld).toArray(world, i)
        bounds.expandByPoint(a)
        a.fromArray(facing, i).applyMatrix3(normal).normalize().toArray(facing, i)
      }
      meshes.push({ mesh: o, part, world, facing })
    })
  })
  const n = 116
  const span = bounds.getSize(new THREE.Vector3())
  const cell = Math.max(span.x, span.y, span.z) / (n - 6)
  const origin = bounds.min.clone().subScalar(cell * 3)
  const full = new Uint8Array(n * n * n)
  const at = (x: number, y: number, z: number) => {
    const [i, j, k] = [Math.floor((x - origin.x) / cell), Math.floor((y - origin.y) / cell), Math.floor((z - origin.z) / cell)]
    return i < 0 || j < 0 || k < 0 || i >= n || j >= n || k >= n ? -1 : (k * n + j) * n + i
  }
  for (const { world } of meshes)
    for (let i = 0; i < world.length; i += 9) {
      a.fromArray(world, i)
      b.fromArray(world, i + 3).sub(a)
      c.fromArray(world, i + 6).sub(a)
      const m = Math.max(1, Math.ceil(Math.max(b.length(), c.length()) / (cell * 0.7)))
      for (let s = 0; s <= m; s++) for (let t = 0; t <= m - s; t++) full[at(a.x + (b.x * s + c.x * t) / m, a.y + (b.y * s + c.y * t) / m, a.z + (b.z * s + c.z * t) / m)] = 1
    }
  const closed = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
    // Base cualquiera alrededor de la normal.
    const s = nz >= 0 ? 1 : -1
    const e = -1 / (s + nz)
    const d = nx * ny * e
    const [tx, ty, tz] = [1 + s * nx * nx * e, s * d, -s * nx]
    const [ux, uy, uz] = [d, s + ny * ny * e, -ny]
    let sum = 0
    for (const [p, q, r] of RAYS) {
      const [dx, dy, dz] = [tx * p + ux * q + nx * r, ty * p + uy * q + ny * r, tz * p + uz * q + nz * r]
      for (const step of STEPS) {
        const l = step * cell
        const k = at(x + dx * l, y + dy * l, z + dz * l)
        if (k < 0) break
        if (full[k]) {
          sum += 1 - step / REACH
          break
        }
      }
    }
    return sum / RAYS.length
  }
  const out: Shape[][] = nodes.map(() => [])
  const lights = new Map<string, number>()
  for (const { mesh, part, world, facing } of meshes) {
    const finish = (mesh.material as THREE.Material).name
    const worn = finish === 'hide' || finish === 'band'
    const { position: P, normal: N, uv: U, tone: T } = mesh.geometry.attributes
    /** Cada vértice: lugar y cara propios, textura, lugar y cara en el conjunto, tono. */
    type V = number[]
    const read = (i: number): V => [P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), U.getX(i), U.getY(i), world[i * 3], world[i * 3 + 1], world[i * 3 + 2], facing[i * 3], facing[i * 3 + 1], facing[i * 3 + 2], T ? T.getX(i) : 1]
    const blend = (a: V, b: V, t: number): V => {
      const m = a.map((x, k) => x + (b[k] - x) * t)
      for (const k of [3, 11]) {
        const l = Math.hypot(m[k], m[k + 1], m[k + 2]) || 1
        for (let n = 0; n < 3; n++) m[k + n] /= l
      }
      return m
    }
    const light = (v: V) => {
      const key = [v[8], v[9], v[10]].map((x) => Math.round(x * 1500)).join() + [v[11], v[12], v[13]].map((x) => Math.round(x * 12)).join() + (worn ? 'w' : finish === 'paper' || finish === 'print' ? 'p' : '')
      let l = lights.get(key)
      if (l === undefined) {
        l = Math.max(0.16, 1 - closed(v[8], v[9], v[10], v[11], v[12], v[13]) * 1.15) ** 1.35
        // Los cantos del cuero, donde hay poco material debajo, se gastan y aclaran.
        if (worn) l = Math.min(1, (l * (1 + 0.9 * Math.max(0, 0.6 - closed(v[8], v[9], v[10], -v[11], -v[12], -v[13])))) / WORN)
        // El papel deja pasar luz: su sombra es más suave.
        if (finish === 'paper' || finish === 'print') l = 0.5 + l / 2
        lights.set(key, l)
      }
      return l
    }
    // Una arista se parte solo donde la sombra cambia a lo largo de ella: el detalle va donde se nota.
    const uneven = (a: V, b: V) => {
      const long = Math.hypot(a[8] - b[8], a[9] - b[9], a[10] - b[10])
      if (long < 0.055) return 0
      if (long > 1.2) return long
      const [p, q] = [light(a), light(b)]
      for (const t of [0.5, 0.25, 0.75]) if (Math.abs(light(blend(a, b, t)) - (p + (q - p) * t)) > 0.05) return long
      return 0
    }
    const [p, n, u, c]: number[][] = [[], [], [], []]
    const push = (a: V, b: V, d: V, depth = 0) => {
      const [ab, bd, da] = depth > 9 ? [0, 0, 0] : [uneven(a, b), uneven(b, d), uneven(d, a)]
      if (!ab && !bd && !da) {
        for (const v of [a, b, d]) {
          p.push(v[0], v[1], v[2])
          n.push(v[3], v[4], v[5])
          u.push(v[6], v[7])
          const l = light(v) * v[14]
          // La sombra tira a cálido, como la luz que rebota dentro del objeto.
          c.push(l ** 0.88, l, l ** 1.08)
        }
      } else if (ab >= bd && ab >= da) {
        const m = blend(a, b, 0.5)
        push(a, m, d, depth + 1)
        push(m, b, d, depth + 1)
      } else if (bd >= da) {
        const m = blend(b, d, 0.5)
        push(a, b, m, depth + 1)
        push(a, m, d, depth + 1)
      } else {
        const m = blend(d, a, 0.5)
        push(a, b, m, depth + 1)
        push(m, b, d, depth + 1)
      }
    }
    for (let i = 0; i < P.count; i += 3) push(read(i), read(i + 1), read(i + 2))
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2))
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3))
    mesh.updateMatrix()
    out[part].push(weld(g.applyMatrix4(mesh.matrix), finish))
  }
  return out
}
