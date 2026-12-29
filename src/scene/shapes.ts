import * as THREE from 'three'
import { refine } from './bake'
import { finishes } from './finishes'
import { ball, box, cut, dice, polygon, ring, rod, solid, turned, type Solid, type Vec } from './kit'
import { ARM, DROP, tip, TOP } from './poses'
import { PAGE } from './writing'

const { stone, plaster, gold, ink, paper, tile, paint, glass, fold: corner, wax, ribbon: silk, hide, band, thread, enamel, tread, lamp } = finishes

/** Objeto hecho de sus partes reales, que llegan volando y encajan. */
export type Part = { node: THREE.Group; center: number[]; dir: number[]; axis: number[]; turn: number; delay: number; stage: number }
export type Figure = { group: THREE.Group; parts: Part[]; tilt?: number }

const v = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z)
const up = v(0, 1)
const HALF = Math.PI / 2

/** Prepara el vuelo de cada parte. `stage` es el tramo al que pertenece, solo en la columna. */
function figure(nodes: THREE.Group[], stages: number[] = []): Figure {
  const group = new THREE.Group()
  const r = dice(nodes.length * 97 + 5)
  const parts = nodes.map((node, i) => {
    group.add(node)
    const bounds = new THREE.Box3().setFromObject(node)
    const center = bounds.getCenter(v(0, 0))
    // Cada parte sale hacia su propio lado, con algo de azar.
    const dir = center.clone().multiplyScalar(0.5).add(v(r() - 0.5, r() - 0.35, r() - 0.3)).normalize()
    // Las partes grandes giran menos: dan la vuelta con el peso que les toca.
    const turn = 2.6 / Math.max(1, bounds.getSize(v(0, 0)).length())
    return { node, center: center.toArray(), dir: dir.toArray(), axis: v(r() - 0.5, r() - 0.5, r() - 0.5).normalize().toArray(), turn, delay: nodes.length > 1 ? i / (nodes.length - 1) : 0, stage: stages[i] ?? 0 }
  })
  return { group, parts }
}

/** Varilla entre dos puntos. */
function bar(a: THREE.Vector3, b: THREE.Vector3, r: number, material: THREE.Material): Solid {
  const q = new THREE.Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize())
  return [rod(r, a.distanceTo(b), 20), material, a.clone().lerp(b, 0.5).toArray() as Vec, q]
}

/** Balanza. Con inclinación, un plato pesa más; sin ella, queda en equilibrio. */
function balance(tilt: number, size: number, foot: number, lower = 0): Figure {
  const [arm, top, drop] = [ARM, TOP, DROP]
  const base = solid([
    [turned([[0, -0.24], [0.94, -0.24], [0.97, -0.21], [0.97, -0.1], [0.94, -0.07], [0.94, -0.07], [0.78, -0.07], [0.78, -0.07], [0.78, 0.02], [0.75, 0.05], [0.5, 0.07], [0.36, 0.12], [0.26, 0.22], [0.2, 0.34], [0, 0.34]]), stone, [0, foot, 0]],
    [ring(0.86, 0.035), gold, [0, foot - 0.06, 0], [HALF, 0, 0]],
    [ring(0.21, 0.035), gold, [0, foot + 0.33, 0], [HALF, 0, 0]],
  ])
  const [a, b] = [foot + 0.34, 1.78]
  const mid = (a + b) / 2
  const shaft = solid([
    [turned([[0.115, a], [0.15, a + 0.12], [0.135, mid - 0.18], [0.12, mid - 0.13]]), stone],
    [turned([[0.12, mid + 0.13], [0.13, mid + 0.18], [0.1, b - 0.1], [0.085, b]]), stone],
    [turned([[0.12, mid - 0.13], [0.16, mid - 0.1], [0.16, mid - 0.07], [0.12, mid - 0.05], [0.19, mid], [0.12, mid + 0.05], [0.16, mid + 0.07], [0.16, mid + 0.1], [0.12, mid + 0.13]]), gold],
  ])
  const crown = solid([
    [turned([[0.085, 1.76], [0.15, 1.79], [0.15, 1.83], [0.09, 1.87], [0.09, 2.2], [0.14, 2.26], [0.14, 2.29], [0.05, 2.34], [0.05, 2.38], [0.11, 2.44], [0.13, 2.51], [0.1, 2.58], [0.04, 2.63], [0.0, 2.74]]), gold],
    [rod(0.2, 0.36, 64), gold, [0, top, 0], [HALF, 0, 0]],
    [rod(0.12, 0.42, 64), stone, [0, top, 0], [HALF, 0, 0]],
  ])
  // El brazo se afina hacia las puntas y se arquea en el centro.
  const line = (x: number) => 0.1 * (1 - (x / arm) ** 2)
  const half = (x: number) => 0.055 + 0.075 * (1 - Math.abs(x) / arm)
  const xs = Array.from({ length: 41 }, (_, i) => (i / 20 - 1) * arm)
  const beam = solid([
    [cut(polygon([...xs.map((x): [number, number] => [x, line(x) + half(x)]), ...xs.toReversed().map((x): [number, number] => [x, line(x) - half(x)])]), 0.15, 0.025), gold, [0, 0, -0.075]],
    ...[-1, 1].flatMap((s): Solid[] => [[ball(0.095), gold, [s * arm, 0, 0]], [ring(0.07, 0.02, 48), gold, [s * arm, -0.13, 0], [0, HALF, 0]]]),
  ])
  const heavy = tilt ? 1 : 0
  const weight = (r: number, h: number, y: number): Solid[] => [
    [turned([[0, 0], [r - 0.015, 0], [r, 0.015], [r, h - 0.02], [r - 0.02, h], [r * 0.4, h + 0.01], [0, h + 0.01]], 96), stone, [0, y, 0]],
    [ring(r, 0.014, 96), gold, [0, y + h * 0.5, 0], [HALF, 0, 0]],
  ]
  const pans = [-1, 1].map((s) => {
    const load: Solid[] = heavy && s > 0
      ? [...weight(0.34, 0.24, -0.02), ...weight(0.26, 0.2, 0.23), ...weight(0.18, 0.16, 0.44), [ball(0.07), gold, [0, 0.66, 0]]]
      : [...weight(0.27, 0.2, -0.02), ...(heavy ? [] : weight(0.2, 0.16, 0.19)), [ball(0.06), gold, [0, heavy ? 0.24 : 0.41, 0]]]
    return solid([
      [turned([[0, -0.1], [0.3, -0.09], [0.55, -0.03], [0.7, 0.075], [0.735, 0.085], [0.735, 0.105], [0.7, 0.11], [0.54, 0.01], [0.3, -0.045], [0, -0.055]]), gold],
      ...Array.from({ length: 3 }, (_, i): Solid[] => {
        const t = (i / 3) * Math.PI * 2 + Math.PI / 6
        const end = v(Math.cos(t) * 0.7, 0.1, Math.sin(t) * 0.7)
        return [bar(end, v(0, drop - 0.2), 0.017, gold), [ball(0.04), gold, end.toArray() as Vec]]
      }).flat(),
      [ball(0.05), gold, [0, drop - 0.2, 0]],
      ...load,
    ])
  })
  tip(beam, pans, tilt)
  const fig = figure([base, shaft, crown, beam, ...pans])
  fig.group.scale.setScalar(size)
  fig.group.position.y = -lower * size
  return { ...fig, tilt }
}

function house(): Figure {
  const [hw, hd, y0, eave, pitch] = [1.32, 0.8, -1.5, 0.06, 0.72]
  const thick = 0.1
  const wall = (door: boolean) => {
    const s = polygon([[-hw, y0], [hw, y0], [hw, eave], [0, eave + hw * pitch], [-hw, eave]])
    const hole = (x: number, y: number, w: number, h: number) => s.holes.push(new THREE.Path([[x - w / 2, y], [x - w / 2, y + h], [x + w / 2, y + h], [x + w / 2, y]].map(([a, b]) => new THREE.Vector2(a, b))))
    for (const x of door ? [-0.8, 0.8] : [-0.8, 0, 0.8]) hole(x, -1.0, 0.5, 0.6)
    if (door) hole(0, y0 + 0.02, 0.56, 1.1)
    const round = new THREE.Path()
    round.absarc(0, 0.46, 0.17, 0, Math.PI * 2, true)
    s.holes.push(round)
    return cut(s, thick, 0.012, 48)
  }
  const pane = (x: number, y: number, z: number, turn = 0): Solid[] => {
    const q = new THREE.Quaternion().setFromAxisAngle(up, turn)
    const at = (dx: number, dy: number, dz: number): Vec => v(dx, dy, dz).applyQuaternion(q).add(v(x, y, z)).toArray()
    return [
      [box(0.5, 0.6, 0.02, 0.004), glass, at(0, 0, -0.05), q],
      ...[-0.26, 0.26].map((dx): Solid => [box(0.055, 0.66, 0.07, 0.012), plaster, at(dx, 0, 0.02), q]),
      ...[-0.31, 0.31].map((dy): Solid => [box(0.575, 0.055, 0.07, 0.012), plaster, at(0, dy, 0.02), q]),
      [box(0.03, 0.6, 0.04, 0.008), plaster, at(0, 0, -0.02), q],
      [box(0.5, 0.03, 0.04, 0.008), plaster, at(0, 0.06, -0.02), q],
      [box(0.68, 0.05, 0.15, 0.015), gold, at(0, -0.36, 0.05), q],
    ]
  }
  const ground = solid([
    [box(3.0, 0.14, 1.96, 0.035), stone, [0, y0 - 0.07, 0]],
    [box(0.9, 0.09, 0.42, 0.025), stone, [0, y0 - 0.09, 1.12]],
    [box(3.02, 0.03, 1.98, 0.012), gold, [0, y0 - 0.145, 0]],
  ])
  const front = solid([[wall(true), plaster, [0, 0, hd - thick]], [ring(0.18, 0.028, 64), gold, [0, 0.46, hd]], [rod(0.165, 0.02, 64), glass, [0, 0.46, hd - 0.05], [HALF, 0, 0]]])
  const back = solid([[wall(false), plaster, [0, 0, -hd]], ...[-0.8, 0, 0.8].flatMap((x) => pane(x, -0.7, -hd, Math.PI))])
  const sides = [-1, 1].map((s) => solid([
    [box(thick, eave - y0, hd * 2 - thick * 2 + 0.02, 0.01), plaster, [s * (hw - thick / 2), (eave + y0) / 2, 0]],
    ...pane(s * (hw + 0.045), -0.7, 0, s * HALF),
  ]))
  const windows = [-0.8, 0.8].map((x) => solid(pane(x, -0.7, hd - 0.01)))
  const door = solid([
    [box(0.54, 1.08, 0.07, 0.015), paint, [0, y0 + 0.56, hd - 0.04]],
    ...[0.32, 0.8].map((y): Solid => [box(0.36, y > 0.5 ? 0.42 : 0.3, 0.03, 0.014), paint, [0, y0 + y, hd]]),
    ...[-0.31, 0.31].map((x): Solid => [box(0.07, 1.16, 0.1, 0.018), plaster, [x, y0 + 0.58, hd + 0.01]]),
    [box(0.76, 0.09, 0.14, 0.02), plaster, [0, y0 + 1.18, hd + 0.02]],
    [ball(0.035), gold, [0.19, y0 + 0.55, hd + 0.05]],
  ])
  const angle = Math.atan(pitch)
  const [eaves, long] = [0.2, (hw + 0.2) / Math.cos(angle)]
  const roofs = [-1, 1].map((s) => {
    const q = new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), -s * angle)
    const along = v(s * Math.cos(angle), -Math.sin(angle))
    const out = v(s * Math.sin(angle), Math.cos(angle))
    const ridge = v(0, eave + hw * pitch)
    const at = (d: number, h: number, z = 0): Vec => ridge.clone().addScaledVector(along, d).addScaledVector(out, h).setZ(z).toArray()
    const lie = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), HALF))
    const n = 13
    const wide = (hd * 2 + eaves * 2) / n
    return solid([
      [box(long, 0.07, hd * 2 + eaves * 2, 0.02), plaster, at(long / 2, 0.035), q],
      ...Array.from({ length: n }, (_, i) => [0, 1, 2, 3].map((k): Solid => {
        const d = long / 4
        // Tejas curvas: cada hilera monta sobre la de abajo.
        return [new THREE.CylinderGeometry(wide * (s > 0 ? 0.5 : 0.56), wide * (s > 0 ? 0.56 : 0.5), d + 0.05, 20), tile, at((k + 0.5) * d, 0.07 - k * 0.004, (i - (n - 1) / 2) * wide), lie]
      })).flat(),
      [rod(0.035, hd * 2 + eaves * 2, 24), gold, at(long + 0.02, 0.0), [HALF, 0, 0]],
    ])
  })
  const cap = solid([[new THREE.CapsuleGeometry(0.1, hd * 2 + eaves * 2 - 0.12, 12, 40), tile, [0, eave + hw * pitch + 0.13, 0], [HALF, 0, 0]]])
  const chimney = solid([
    [box(0.3, 0.8, 0.34, 0.02), plaster, [0.72, 0.92, -0.3]],
    [box(0.4, 0.08, 0.44, 0.02), stone, [0.72, 1.34, -0.3]],
    [turned([[0.09, 0], [0.09, 0.14], [0.11, 0.16], [0.11, 0.18], [0.07, 0.18]], 48), tile, [0.72, 1.38, -0.3]],
  ])
  return figure([ground, back, ...sides, front, ...windows, door, ...roofs, cap, chimney])
}

function contract(): Figure {
  const { w, h, x, fold } = PAGE
  const [l, r, t, b] = [x - w / 2, x + w / 2, h / 2, -h / 2]
  const outline = () => polygon([[l, b], [r, b], [r, t - fold], [r - fold, t], [l, t]])
  // Las hojas no son láminas rígidas: se levantan un poco por los lados.
  const curl = (g: THREE.BufferGeometry, power: number) => {
    const out = refine(g, 0.2)
    const { position: p, normal: n } = out.attributes
    for (let i = 0; i < p.count; i++) {
      const [a, c] = [(p.getX(i) - x) / (w / 2), p.getY(i) / (h / 2)]
      const rise = (Math.max(0, Math.abs(a) - 0.25) / 0.75) ** 2 * (0.55 + 0.45 * c * (a < 0 ? -1 : 1))
      const slope = (2 * Math.max(0, Math.abs(a) - 0.25) / 0.5625) * Math.sign(a) * (0.55 + 0.45 * c * (a < 0 ? -1 : 1)) * (power / (w / 2))
      p.setZ(i, p.getZ(i) + rise * power)
      const m = v(n.getX(i) - slope * n.getZ(i), n.getY(i), n.getZ(i)).normalize()
      n.setXYZ(i, m.x, m.y, m.z)
    }
    return out
  }
  const sheet = (z: number, lean: number, power: number): Solid => [curl(cut(outline(), 0.022, 0.005), power), paper, [0, 0, z], [0, 0, lean]]
  const under = [-1, 1].map((s) => solid([sheet(-0.05 + s * 0.02, s * 0.035, s < 0 ? 0.03 : 0.09)]))
  const page = solid([sheet(0, 0, 0.12), [curl(cut(polygon([[r - fold, t], [r, t - fold], [r - fold, t - fold]]), 0.016, 0.004), 0.17), corner, [-0.004, -0.004, 0.028]]])
  const face = new THREE.ShapeGeometry(outline())
  const { position, uv } = face.attributes
  for (let i = 0; i < position.count; i++) uv.setXY(i, (position.getX(i) - l) / w, (position.getY(i) - b) / h)
  const print = new THREE.Mesh(curl(face, 0.12), finishes.print)
  print.position.z = 0.0245
  page.add(print)

  // Lacre: el borde se derrama desigual alrededor del sello.
  const edge = new THREE.Shape(Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2
    const d = 0.35 + Math.sin(a * 3 + 1) * 0.014 + Math.sin(a * 7) * 0.012 + Math.sin(a * 11 + 2) * 0.006
    return new THREE.Vector2(Math.cos(a) * d, Math.sin(a) * d)
  }))
  const ribbon = (turn: number): Solid => [cut(polygon([[-0.09, 0], [0.09, 0], [0.09, -0.72], [0, -0.62], [-0.09, -0.72]]), 0.014, 0.004), silk, [0, 0, -0.012], [0, 0, turn]]
  const seal = solid([
    ribbon(0.28), ribbon(-0.22),
    [cut(edge, 0.1, 0.035), wax],
    [turned([[0.27, 0.098], [0.262, 0.112], [0.25, 0.112], [0.24, 0.1]], 96), wax, [0, 0, 0], [HALF, 0, 0]],
    // Una balanza en relieve.
    [box(0.02, 0.26, 0.03, 0.008), wax, [0, 0, 0.1]], [box(0.26, 0.02, 0.03, 0.008), wax, [0, 0.1, 0.1]], [box(0.14, 0.022, 0.03, 0.008), wax, [0, -0.13, 0.1]],
    ...[-0.12, 0.12].map((dx): Solid => [new THREE.CapsuleGeometry(0.018, 0.07, 6, 16), wax, [dx, 0.01, 0.105], [0, 0, HALF]]),
  ])
  seal.position.set(0.62, -1.28, 0.03)

  const a = v(0.15, -1.0, 0.08)
  const dir = v(1.6, 1.75, 0.72).normalize()
  const lie = new THREE.Quaternion().setFromUnitVectors(up, dir)
  const pen = solid([
    [turned([[0.0, 0], [0.012, 0.015], [0.05, 0.2], [0.068, 0.32], [0.068, 0.36]], 48), gold],
    [turned([[0.068, 0.34], [0.085, 0.5], [0.105, 0.72], [0.105, 0.72]], 96), ink],
    [turned([[0.105, 0.72], [0.122, 0.73], [0.122, 0.78], [0.115, 0.79]], 96), gold],
    [turned([[0.115, 0.79], [0.13, 1.1], [0.13, 1.5], [0.128, 1.5]], 96), ink],
    [turned([[0.128, 1.5], [0.145, 1.51], [0.145, 1.6], [0.138, 1.61]], 96), gold],
    [turned([[0.138, 1.61], [0.14, 1.9], [0.125, 2.35], [0.11, 2.42]], 96), ink],
    [turned([[0.11, 2.42], [0.114, 2.43], [0.1, 2.5], [0.05, 2.54], [0, 2.55]], 96), gold],
    [new THREE.CapsuleGeometry(0.02, 0.62, 8, 20), gold, [0, 2.02, 0.175], [0.03, 0, 0]],
    [ball(0.034), gold, [0, 1.7, 0.17]],
  ])
  pen.quaternion.copy(lie).multiply(new THREE.Quaternion().setFromAxisAngle(up, 0.5))
  pen.position.copy(a)
  return figure([...under, page, seal, pen])
}

function briefcase(): Figure {
  const [w, h, d, y] = [3.2, 1.95, 0.92, -0.27]
  const [top, bottom] = [y + h / 2, y - h / 2]
  // Costura: un cordón fino que sigue el contorno.
  const seam = (hw: number, hh: number, r: number, cy: number, z: number): Solid => {
    const path = new THREE.CurvePath<THREE.Vector3>()
    const c: THREE.Vector3[] = []
    for (const [sx, sy, from] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]])
      for (let i = 0; i <= 6; i++) {
        const t = (from + i / 6) * HALF
        c.push(v(sx * (hw - r) + Math.cos(t) * r, cy + sy * (hh - r) + Math.sin(t) * r, z))
      }
    c.push(c[0])
    for (let i = 1; i < c.length; i++) if (c[i].distanceTo(c[i - 1]) > 1e-4) path.add(new THREE.LineCurve3(c[i - 1], c[i]))
    return [new THREE.TubeGeometry(path as unknown as THREE.Curve<THREE.Vector3>, 220, 0.011, 8, false), thread]
  }
  const body = solid([
    [box(w, h, d, 0.13), hide, [0, y, 0]],
    ...[-1, 1].flatMap((s): Solid[] => [seam(w / 2 - 0.12, h / 2 - 0.12, 0.12, y, s * (d / 2 + 0.002))]),
    [box(w + 0.02, 0.07, d - 0.2, 0.03), band, [0, y + 0.2, 0]],
  ])
  const flap = new THREE.Shape()
  const [fw, fh] = [w / 2 - 0.02, 1.08]
  flap.moveTo(-fw, 0)
  flap.lineTo(-fw, -fh + 0.34)
  flap.quadraticCurveTo(-fw, -fh, -fw + 0.36, -fh)
  flap.lineTo(fw - 0.36, -fh)
  flap.quadraticCurveTo(fw, -fh, fw, -fh + 0.34)
  flap.lineTo(fw, 0)
  const lid = solid([
    [cut(flap, 0.07, 0.022, 48), hide, [0, top - 0.04, d / 2]],
    [box(w - 0.03, 0.08, d + 0.1, 0.035), hide, [0, top + 0.005, 0.025]],
  ])
  const straps = [-0.76, 0.76].map((x) => solid([
    [box(0.25, 1.52, 0.045, 0.02), band, [x, top - 0.74, d / 2 + 0.09]],
    [box(0.25, 0.045, d + 0.16, 0.02), band, [x, top + 0.055, 0.03]],
    ...[-0.1, 0.1].map((dx): Solid => [rod(0.008, 1.4, 8), thread, [x + dx, top - 0.74, d / 2 + 0.113]]),
    [box(0.25, 0.1, 0.05, 0.02), band, [x, y - 0.34, d / 2 + 0.115]],
  ]))
  const buckle = (x: number) => {
    const s = polygon([[-0.2, -0.17], [0.2, -0.17], [0.2, 0.17], [-0.2, 0.17]])
    s.holes.push(new THREE.Path([[-0.145, -0.115], [-0.145, 0.115], [0.145, 0.115], [0.145, -0.115]].map(([a, b]) => new THREE.Vector2(a, b))))
    return solid([
      [cut(s, 0.06, 0.018), gold, [x, y - 0.1, d / 2 + 0.105]],
      [new THREE.CapsuleGeometry(0.02, 0.24, 8, 20), gold, [x, y - 0.06, d / 2 + 0.165], [0.05, 0, 0]],
    ])
  }
  const buckles = [-0.76, 0.76].map(buckle)
  const lock = solid([
    [box(0.42, 0.34, 0.07, 0.035), gold, [0, top - 1.04, d / 2 + 0.09]],
    [rod(0.055, 0.03, 40), ink, [0, top - 1.01, d / 2 + 0.122], [HALF, 0, 0]],
    [box(0.035, 0.12, 0.03, 0.01), ink, [0, top - 1.07, d / 2 + 0.122]],
  ])
  const arch = new THREE.CatmullRomCurve3([v(-0.52, 0), v(-0.5, 0.25), v(-0.34, 0.42), v(0, 0.47), v(0.34, 0.42), v(0.5, 0.25), v(0.52, 0)])
  const grip = new THREE.CatmullRomCurve3(arch.getSpacedPoints(40).slice(11, 30))
  const handle = solid([
    [new THREE.TubeGeometry(arch, 120, 0.055, 24), band, [0, top + 0.08, 0]],
    [new THREE.TubeGeometry(grip, 80, 0.082, 28), hide, [0, top + 0.08, 0]],
    ...[-0.52, 0.52].flatMap((x): Solid[] => [[box(0.26, 0.05, 0.24, 0.02), gold, [x, top + 0.065, 0]], [ring(0.075, 0.024, 48), gold, [x, top + 0.13, 0], [0, 0, 0]]]),
  ])
  const corners = solid([-1, 1].flatMap((sx) => [-1, 1].map((sz): Solid => [box(0.3, 0.3, 0.2, 0.09), gold, [sx * (w / 2 - 0.13), bottom + 0.13, sz * (d / 2 - 0.08)]])))
  return figure([body, corners, lid, ...straps, ...buckles, lock, handle])
}

function key(): Figure {
  const petal = (a: number): Solid => [ring(0.235, 0.05, 80), gold, [Math.cos(a) * 0.3, 1.35 + Math.sin(a) * 0.3, 0]]
  const bow = solid([
    [ring(0.74, 0.115, 160), gold, [0, 1.35, 0]],
    [ring(0.74, 0.05, 160), enamel, [0, 1.35, 0.082]],
    [ring(0.74, 0.05, 160), enamel, [0, 1.35, -0.082]],
    petal(HALF), petal(HALF + (Math.PI * 2) / 3), petal(HALF + (Math.PI * 4) / 3),
    [ball(0.11), enamel, [0, 1.35, 0]],
    [ring(0.115, 0.03, 64), gold, [0, 1.35, 0]],
    [ball(0.1), gold, [0, 2.2, 0]],
  ])
  const collar = solid([
    [turned([[0.12, 0.02], [0.2, 0.05], [0.22, 0.1], [0.2, 0.15], [0.14, 0.18], [0.14, 0.2], [0.25, 0.25], [0.28, 0.32], [0.25, 0.39], [0.14, 0.44], [0.14, 0.46], [0.2, 0.5], [0.2, 0.56], [0.12, 0.62]]), gold],
    [ring(0.275, 0.022), enamel, [0, 0.32, 0], [HALF, 0, 0]],
  ])
  const stem = solid([
    [turned([[0.115, -1.12], [0.115, -1.0], [0.125, -0.05], [0.1, 0.05]]), gold],
    [turned([[0.115, -1.22], [0.165, -1.19], [0.165, -1.13], [0.115, -1.1]]), gold],
    [turned([[0.115, -1.2], [0.115, -2.12], [0.15, -2.15], [0.15, -2.21], [0.09, -2.26], [0, -2.28]].toReversed() as [number, number][]), gold],
  ])
  const teeth = cut(polygon([[0.06, -1.3], [0.74, -1.3], [0.74, -1.56], [0.5, -1.56], [0.5, -1.66], [0.78, -1.66], [0.78, -2.06], [0.56, -2.06], [0.56, -1.86], [0.42, -1.86], [0.42, -2.06], [0.06, -2.06]]), 0.17, 0.028)
  const bit = solid([
    [teeth, gold, [0, 0, -0.085]],
    [box(0.2, 0.09, 0.19, 0.02), enamel, [0.26, -1.48, 0]],
    [rod(0.05, 0.19, 40), enamel, [0.26, -1.72, 0], [HALF, 0, 0]],
  ])
  const fig = figure([stem, collar, bow, bit])
  fig.group.rotation.z = -0.75
  return fig
}

/** Fuste acanalado: las estrías se cierran antes de llegar a los extremos. */
function fluted(y0: number, y1: number, r0: number, r1: number, open: [boolean, boolean]) {
  const [n, rows, flutes] = [220, 18, 20]
  const at: number[] = [], index: number[] = []
  for (let j = 0; j <= rows; j++) {
    const t = j / rows
    const ends = Math.min(open[0] ? 1 : THREE.MathUtils.smoothstep(t, 0.03, 0.12), open[1] ? 1 : 1 - THREE.MathUtils.smoothstep(t, 0.88, 0.97))
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      const wave = Math.abs(((i / n) * flutes) % 1 - 0.5) * 2
      const hollow = Math.sqrt(Math.max(0, 1 - (wave / 0.82) ** 2)) * 0.042 * ends
      const r = THREE.MathUtils.lerp(r0, r1, t) - hollow
      at.push(Math.cos(a) * r, THREE.MathUtils.lerp(y0, y1, t), Math.sin(a) * r)
      if (j < rows) {
        const [p, q] = [j * n + i, j * n + ((i + 1) % n)]
        index.push(p, p + n, q, q, p + n, q + n)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

/** Columna de tribunal en cuatro tramos: base, dos mitades del fuste y capitel. */
function column(): Figure {
  const base = solid([
    [box(1.84, 0.26, 1.84, 0.03), stone, [0, -1.72, 0]],
    [box(1.86, 0.035, 1.86, 0.012), gold, [0, -1.575, 0]],
    [box(1.44, 0.2, 1.44, 0.03), stone, [0, -1.46, 0]],
    [turned([[0.5, -1.36], [0.64, -1.36], [0.7, -1.31], [0.7, -1.27], [0.64, -1.22], [0.57, -1.21], [0.55, -1.18], [0.57, -1.15], [0.6, -1.14], [0.6, -1.14], [0.5, -1.14]]), stone],
    [ring(0.565, 0.035), gold, [0, -1.165, 0], [HALF, 0, 0]],
  ])
  const lower = solid([[fluted(-1.14, 0.06, 0.51, 0.485, [false, true]), stone]])
  const upper = solid([
    [ring(0.475, 0.045), gold, [0, 0.1, 0], [HALF, 0, 0]],
    [fluted(0.06, 1.4, 0.485, 0.44, [true, false]), stone],
  ])
  const spiral = (s: number, z: number): Solid[] => {
    const turns = 2.6
    const points = Array.from({ length: 90 }, (_, i) => {
      const t = i / 89
      const a = HALF - s * t * turns * Math.PI * 2
      const r = 0.29 * (1 - t) ** 0.85 + 0.035
      return v(s * 0.62 + Math.cos(a) * r, 1.5 + Math.sin(a) * r, z)
    })
    return [
      [new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 190, 0.036, 12), stone],
      [ball(0.062), gold, [s * 0.62, 1.5, z]],
    ]
  }
  const capital = solid([
    [turned([[0.44, 1.38], [0.5, 1.4], [0.5, 1.46], [0.45, 1.48], [0.5, 1.56], [0.6, 1.66], [0.64, 1.7], [0, 1.7]]), stone],
    [ring(0.495, 0.03), gold, [0, 1.43, 0], [HALF, 0, 0]],
    ...[-1, 1].flatMap((s): Solid[] => [
      [rod(0.27, 1.06, 64), stone, [s * 0.62, 1.5, 0], [HALF, 0, 0]],
      ...spiral(s, 0.55), ...spiral(s, -0.55),
    ]),
    [box(1.3, 0.1, 1.12, 0.03), stone, [0, 1.74, 0]],
    [box(1.62, 0.16, 1.5, 0.035), stone, [0, 1.87, 0]],
    [box(1.64, 0.03, 1.52, 0.01), gold, [0, 1.8, 0]],
  ])
  const fig = figure([base, lower, upper, capital], [0, 1, 2, 3])
  // El pie queda sobre la línea de luz del piso.
  fig.group.scale.setScalar(0.95)
  fig.group.position.y = 0.14
  return fig
}

function stairs(): Figure {
  const [run, rise, deep, x0, y0] = [1.08, 0.81, 1.62, -2.16, -1.55]
  return figure(Array.from({ length: 4 }, (_, i) => {
    const h = (i + 1) * rise
    const x = x0 + (i + 0.5) * run
    return solid([
      [box(run - 0.012, h - 0.09, deep, 0.025), stone, [x, y0 + (h - 0.09) / 2, 0]],
      [box(run + 0.07, 0.09, deep + 0.09, 0.03), tread, [x - 0.03, y0 + h - 0.045, 0]],
      [box(0.012, 0.022, deep - 0.12, 0.005), lamp, [x - run / 2, y0 + h - 0.115, 0]],
      [box(0.62, 0.02, 0.012, 0.005), gold, [x, y0 + h - 0.2, deep / 2 + 0.003]],
    ])
  }))
}

/** Las figuras de la escena, en el orden en que hacen falta. */
export const plan: { build: () => Figure }[] = [
  { build: () => balance(-0.17, 1, -2.2) }, { build: house }, { build: contract }, { build: briefcase }, { build: key }, { build: column }, { build: stairs }, { build: () => balance(0, 0.82, -1.15, 0.5) },
]
