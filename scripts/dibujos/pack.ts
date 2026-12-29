/** Un paso de una animación: sobre qué se dibuja (0, nada; 1, el dibujo final) y qué recortes lleva encima. */
type Patch = [sx: number, sy: number, w: number, h: number, x: number, y: number]
export type Film = { w: number; h: number; frames: [base: 0 | 1, ...Patch[]][] }

/** Lado de la cuadrícula con la que se buscan los cambios. */
const TILE = 16
/** Diferencia de color, de 0 a 255, que ya se nota. */
const NOTICE = 7
const WIDTH = 4080
/** Imagen de verdad que rodea a cada recorte: al comprimir, el borde se mezcla con lo que tiene al lado y dejaría un marco. */
const EDGE = TILE / 2

type Box = { x: number; y: number; w: number; h: number }

/** Zonas en las que un paso se distingue de otra imagen, o de nada. */
function changes(a: ImageData, b: ImageData | null): Box[] {
  const [cols, rows] = [Math.ceil(a.width / TILE), Math.ceil(a.height / TILE)]
  const dirty = new Uint8Array(cols * rows)
  for (let y = 0; y < a.height; y++)
    for (let x = 0; x < a.width; x++) {
      const i = (y * a.width + x) * 4
      const [p, q] = [a.data[i + 3], b ? b.data[i + 3] : 0]
      let far = Math.abs(p - q) > NOTICE
      for (let k = 0; b && !far && k < 3; k++) far = Math.abs(a.data[i + k] * p - b.data[i + k] * q) > NOTICE * 255
      if (far) dirty[Math.floor(y / TILE) * cols + Math.floor(x / TILE)] = 1
    }
  // Un margen alrededor: el borde del recorte cae donde las dos imágenes ya son iguales, y no se nota.
  const wide = new Uint8Array(dirty.length)
  dirty.forEach((d, i) => {
    if (!d) return
    const [x, y] = [i % cols, Math.floor(i / cols)]
    for (let v = Math.max(0, y - 1); v <= Math.min(rows - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(cols - 1, x + 1); u++) wide[v * cols + u] = 1
  })
  const boxes: Box[] = []
  for (let i = 0; i < wide.length; i++) {
    if (wide[i] !== 1) continue
    let [x0, y0, x1, y1] = [cols, rows, 0, 0]
    const stack = [i]
    wide[i] = 2
    while (stack.length) {
      const j = stack.pop()!
      const [x, y] = [j % cols, Math.floor(j / cols)]
      ;[x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)]
      for (const [u, v] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) if (u >= 0 && v >= 0 && u < cols && v < rows && wide[v * cols + u] === 1) stack.push((wide[v * cols + u] = 2, v * cols + u))
    }
    boxes.push({ x: x0 * TILE, y: y0 * TILE, w: (x1 - x0 + 1) * TILE, h: (y1 - y0 + 1) * TILE })
  }
  // Dos recortes que se pisan se dibujarían dos veces, y lo transparente quedaría doble.
  for (let again = true; again; ) {
    again = false
    for (let i = 0; i < boxes.length && !again; i++)
      for (let j = i + 1; j < boxes.length && !again; j++) {
        const [p, q] = [boxes[i], boxes[j]]
        if (p.x >= q.x + q.w || q.x >= p.x + p.w || p.y >= q.y + q.h || q.y >= p.y + p.h) continue
        const [x, y] = [Math.min(p.x, q.x), Math.min(p.y, q.y)]
        boxes[i] = { x, y, w: Math.max(p.x + p.w, q.x + q.w) - x, h: Math.max(p.y + p.h, q.y + q.h) - y }
        boxes.splice(j, 1)
        again = true
      }
  }
  return boxes.map((b) => ({ ...b, w: Math.min(b.w, a.width - b.x), h: Math.min(b.h, a.height - b.y) }))
}

const area = (boxes: Box[]) => boxes.reduce((sum, b) => sum + b.w * b.h, 0)

/** Reúne en una sola imagen lo que cambia en cada paso; lo repetido va una vez. */
export function pack(frames: ImageData[]): { film: Film; sheet: HTMLCanvasElement } {
  const last = frames.at(-1)!
  type Piece = { from: ImageData; box: Box; at: [number, number] }
  const pieces: Piece[] = []
  const known = new Map<string, Piece>()
  const plan = frames.map((frame) => {
    const [alone, over] = [changes(frame, null), changes(frame, last)]
    const base = area(over) < area(alone) ? 1 : 0
    return { base: base as 0 | 1, parts: (base ? over : alone).map((box) => {
      let print = 5381
      for (let y = box.y; y < box.y + box.h; y++) for (let x = box.x; x < box.x + box.w; x++) {
        const i = (y * frame.width + x) * 4
        print = (Math.imul(print, 33) ^ (frame.data[i] | (frame.data[i + 1] << 8) | (frame.data[i + 2] << 16) | (frame.data[i + 3] << 24))) | 0
      }
      const key = [box.x, box.y, box.w, box.h, print].join()
      const piece = known.get(key) ?? { from: frame, box, at: [0, 0] as [number, number] }
      if (!known.has(key)) pieces.push((known.set(key, piece), piece))
      return piece
    }) }
  })
  // Por filas, de la pieza más alta a la más baja.
  let [x, y, tall] = [TILE, TILE, 0]
  for (const p of [...pieces].sort((a, b) => b.box.h - a.box.h)) {
    if (x + p.box.w > WIDTH) [x, y, tall] = [TILE, y + tall, 0]
    p.at = [x, y]
    x += p.box.w + TILE
    tall = Math.max(tall, p.box.h + TILE)
  }
  const sheet = Object.assign(document.createElement('canvas'), { width: WIDTH, height: y + tall })
  const g = sheet.getContext('2d')!
  for (const { from, box, at } of pieces) g.putImageData(from, at[0] - box.x, at[1] - box.y, box.x - EDGE, box.y - EDGE, box.w + EDGE * 2, box.h + EDGE * 2)
  return { sheet, film: { w: last.width, h: last.height, frames: plan.map(({ base, parts }) => [base, ...parts.map(({ box, at }): Patch => [at[0], at[1], box.w, box.h, box.x, box.y])]) } }
}
