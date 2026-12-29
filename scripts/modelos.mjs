/**
 * Fabrica los objetos 3D de `src/scene/shapes.ts` y sus texturas, y los deja en `public/models`.
 * Hay que ejecutarlo después de cambiar una forma: npm run modelos
 * Las texturas salen en .png; la página usa .webp (hay que convertirlas con cualquier editor, a calidad 90).
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import { createServer } from 'vite'

const NAMES = ['balanza', 'casa', 'contrato', 'maletin', 'llave', 'columna', 'escalones', 'equilibrio']
const OUT = 'public/models'
mkdirSync(OUT, { recursive: true })
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])
/** Cuánto puede apartarse la malla aligerada de la original, en unidades de la escena (la casa mide 3). */
const ERROR = 0.0016
const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
const { forge, makeGrains } = await vite.ssrLoadModule('/src/scene/forge.ts')

/** Quita los triángulos que no cambian ni la forma, ni el brillo, ni la sombra. */
function lighten({ position, normal, color, index }) {
  const n = position.length / 3
  const traits = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) traits.set([normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2], color[i * 3 + 1]], i * 4)
  return MeshoptSimplifier.simplifyWithAttributes(index, position, 3, traits, 4, [0.012, 0.012, 0.012, 0.03], null, 3, ERROR, ['ErrorAbsolute'])[0]
}

function pack(shape, add) {
  const { finish, position, normal, uv, color } = shape
  const index = lighten(shape)
  const [remap, unique] = MeshoptEncoder.reorderMesh(index, true, true)
  const n = unique
  const [min, max, uvMin, uvMax] = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9], [1e9, 1e9], [-1e9, -1e9]]
  for (let i = 0; i < position.length; i++) [min[i % 3], max[i % 3]] = [Math.min(min[i % 3], position[i]), Math.max(max[i % 3], position[i])]
  for (let i = 0; i < uv.length; i++) [uvMin[i % 2], uvMax[i % 2]] = [Math.min(uvMin[i % 2], uv[i]), Math.max(uvMax[i % 2], uv[i])]
  const step = Math.max(...max.map((x, k) => x - min[k])) / 16383 || 1
  const uvStep = Math.max(...uvMax.map((x, k) => x - uvMin[k])) / 4095 || 1
  const [p, q, t, c] = [new Uint16Array(n * 4), new Int8Array(n * 4), new Uint16Array(n * 2), new Uint8Array(n * 4)]
  for (let i = 0; i < remap.length; i++) {
    const at = remap[i]
    if (at === 0xffffffff) continue
    for (let k = 0; k < 3; k++) {
      p[at * 4 + k] = Math.round((position[i * 3 + k] - min[k]) / step)
      q[at * 4 + k] = Math.round(Math.max(-1, Math.min(1, normal[i * 3 + k])) * 127)
      c[at * 4 + k] = Math.round(Math.min(1, color[i * 3 + k]) * 255)
    }
    c[at * 4 + 3] = 255
    for (let k = 0; k < 2; k++) t[at * 2 + k] = Math.round((uv[i * 2 + k] - uvMin[k]) / uvStep)
  }
  const vertex = (a, stride) => add(MeshoptEncoder.encodeVertexBufferLevel(new Uint8Array(a.buffer), n, stride, 3, 1))
  return {
    finish, vertices: n, indices: index.length, min, step, uvMin, uvStep,
    chunks: { position: vertex(p, 8), normal: vertex(q, 4), uv: vertex(t, 4), color: vertex(c, 4), index: add(MeshoptEncoder.encodeIndexBuffer(new Uint8Array(index.buffer), index.length, 4)) },
  }
}

forge().forEach((figure, i) => {
  const chunks = []
  let [length, vertices, triangles] = [0, 0, 0]
  const add = (bytes) => {
    chunks.push(bytes)
    length += bytes.length
    return [length - bytes.length, bytes.length]
  }
  const head = { ...figure, parts: figure.parts.map((part) => ({ ...part, shapes: part.shapes.map((s) => pack(s, add)) })) }
  for (const s of head.parts.flatMap((p) => p.shapes)) [vertices, triangles] = [vertices + s.vertices, triangles + s.indices / 3]
  const json = Buffer.from(JSON.stringify(head))
  const size = Buffer.alloc(4)
  size.writeUInt32LE(json.length)
  const file = Buffer.concat([size, json, ...chunks])
  writeFileSync(`${OUT}/${NAMES[i]}.bin`, file)
  console.log(NAMES[i].padEnd(11), `${Math.round(triangles / 1000)}k triángulos`, `${Math.round(file.length / 1024)} KB`)
})

function png(size, data) {
  const rows = Buffer.alloc(size * (size * 3 + 1))
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) for (let k = 0; k < 3; k++) rows[y * (size * 3 + 1) + 1 + x * 3 + k] = data[(y * size + x) * 4 + k]
  const chunk = (type, body) => {
    const [head, tail, full] = [Buffer.alloc(4), Buffer.alloc(4), Buffer.concat([Buffer.from(type), body])]
    head.writeUInt32BE(body.length)
    tail.writeUInt32BE(crc32(full))
    return Buffer.concat([head, full, tail])
  }
  const info = Buffer.alloc(13)
  info.writeUInt32BE(size, 0)
  info.writeUInt32BE(size, 4)
  info.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', info), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))])
}
if (process.argv.includes('--texturas')) for (const [name, { size, data }] of Object.entries(makeGrains())) writeFileSync(`${OUT}/${name}.png`, png(size, data))
await vite.close()
process.exit(0)
