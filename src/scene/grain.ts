/** Texturas hechas de ruido, que se repiten sin costura. Las dibuja `scripts/modelos.mjs`. */
export type Grain = { size: number; data: Uint8Array<ArrayBuffer> }
export type Grains = Record<'marble' | 'wear' | 'leather' | 'rough', Grain>

const hash = (x: number, y: number, s: number) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Ruido suave, de -1 a 1, que se repite cada `n` celdas. */
function noise(x: number, y: number, n: number, s: number) {
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const [f, g] = [x - i, y - j]
  const [u, v] = [f * f * f * (f * (f * 6 - 15) + 10), g * g * g * (g * (g * 6 - 15) + 10)]
  const wrap = (k: number) => ((k % n) + n) % n
  const at = (a: number, b: number) => hash(wrap(i + a), wrap(j + b), s)
  const low = at(0, 0) + (at(1, 0) - at(0, 0)) * u
  const high = at(0, 1) + (at(1, 1) - at(0, 1)) * u
  return (low + (high - low) * v) * 2 - 1
}
function clouds(x: number, y: number, n: number, octaves: number, s: number) {
  let [sum, power] = [0, 0.5]
  for (let o = 0; o < octaves; o++, power /= 2, n *= 2) sum += noise(x * n, y * n, n, s + o) * power
  return sum
}

const pixels = (size: number, paint: (u: number, v: number, out: number[]) => void): Grain => {
  const data = new Uint8Array(size * size * 4)
  const out = [0, 0, 0]
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      paint(x / size, y / size, out)
      const i = (y * size + x) * 4
      for (let k = 0; k < 3; k++) data[i + k] = Math.max(0, Math.min(255, out[k] * 255))
      data[i + 3] = 255
    }
  return { size, data }
}

/** De alturas a mapa de normales. */
function relief(size: number, strength: number, height: (u: number, v: number) => number): Grain {
  const h = new Float32Array(size * size)
  for (let i = 0; i < h.length; i++) h[i] = height((i % size) / size, Math.floor(i / size) / size)
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)]
  return pixels(size, (u, v, out) => {
    const [x, y] = [Math.round(u * size), Math.round(v * size)]
    const dx = (at(x - 1, y) - at(x + 1, y)) * strength
    const dy = (at(x, y - 1) - at(x, y + 1)) * strength
    const l = Math.hypot(dx, dy, 1)
    out[0] = dx / l / 2 + 0.5
    out[1] = dy / l / 2 + 0.5
    out[2] = 1 / l / 2 + 0.5
  })
}

/** Distancia al borde de la celda más cercana: el poro del cuero. */
function cells(u: number, v: number, n: number) {
  const [x, y] = [u * n, v * n]
  const [i, j] = [Math.floor(x), Math.floor(y)]
  let [a, b] = [9, 9]
  for (let p = -1; p <= 1; p++)
    for (let q = -1; q <= 1; q++) {
      const [ci, cj] = [(((i + p) % n) + n) % n, (((j + q) % n) + n) % n]
      const d = Math.hypot(i + p + hash(ci, cj, 5) - x, j + q + hash(ci, cj, 6) - y)
      if (d < a) [a, b] = [d, a]
      else if (d < b) b = d
    }
  return b - a
}

export function makeGrains(): Grains {
  return {
    marble: pixels(1024, (u, v, out) => {
      const wx = clouds(u, v, 3, 4, 11)
      const wy = clouds(u, v, 3, 4, 23)
      const big = Math.abs(clouds(u + wx * 0.32, v + wy * 0.32, 2, 4, 37))
      const fine = Math.abs(clouds(u + wy * 0.22, v + wx * 0.22, 5, 4, 53))
      const veil = clouds(u + wx * 0.2, v, 3, 3, 71) * 0.5 + 0.5
      const vein = Math.exp(-big * 38) * 0.42 * veil + Math.exp(-fine * 70) * 0.12 + Math.exp(-big * 9) * 0.06
      out[0] = 0.965 - vein * 0.62 - veil * 0.025
      out[1] = 0.95 - vein * 0.63 - veil * 0.027
      out[2] = 0.92 - vein * 0.64 - veil * 0.028
    }),
    wear: pixels(512, (u, v, out) => {
      // Huellas y roces: zonas más mates y rayas muy finas.
      const smudge = clouds(u, v, 4, 5, 91) * 0.5 + 0.5
      const scratch = Math.exp(-Math.abs(noise(u * 6 + v * 3, v * 90, 90, 7)) * 26) * 0.16
      out[0] = out[1] = out[2] = 0.46 + smudge * 0.62 + scratch
    }),
    leather: relief(512, 1.5, (u, v) => Math.min(1, cells(u, v, 46) * 2.4) + clouds(u, v, 6, 4, 13) * 1.1),
    rough: relief(512, 2.2, (u, v) => clouds(u, v, 14, 5, 29)),
  }
}
