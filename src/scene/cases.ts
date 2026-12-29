import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Maqueta de un caso. `play` la coloca en el momento `p` de su historia, de 0 a 1. */
export type Model = {
  group: THREE.Group
  /** Ancho y alto que ocupa, y altura de su centro. */
  size: [w: number, h: number, middle: number]
  turn: number
  /** Punto junto al que se lee la cifra. */
  label: [number, number, number]
  /** Tramo de la historia en el que avanza la cifra. */
  count: [from: number, to: number]
  seconds: number
  play: (p: number, time: number) => void
}

type Vec = [number, number, number]
type Part = [geometry: THREE.BufferGeometry, material: THREE.Material, at?: Vec, turn?: Vec]

const ease = THREE.MathUtils.smoothstep
const mix = THREE.MathUtils.lerp
/** Llega con un rebote corto. */
const pop = (x: number, a: number, b: number) => {
  const u = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1) - 1
  return 1 + 2.2 * u * u * u + 1.2 * u * u
}

const matte = (color: string, roughness = 0.68, glow = 0) => new THREE.MeshStandardMaterial({ color, roughness, envMapIntensity: 2.1, emissive: color, emissiveIntensity: glow })
const clay = matte('#f6ecda', 0.74, 0.16)
const brass = new THREE.MeshStandardMaterial({ color: '#e0ab4e', roughness: 0.3, metalness: 0.72 })
const dark = matte('#10201c', 0.32)
const leaf = matte('#4d7a52', 0.9)

const box = (w: number, h: number, d: number, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1))
const rod = (r: number, h: number, n = 40) => new THREE.CylinderGeometry(r, r, h, n)
const ball = (r: number) => new THREE.SphereGeometry(r, 28, 18)

/** Une en una sola malla todo lo que comparte material: menos trabajo por cuadro. */
function solid(parts: Part[]) {
  const group = new THREE.Group()
  const m = new THREE.Matrix4()
  for (const material of new Set(parts.map((p) => p[1]))) {
    const pieces = parts
      .filter((p) => p[1] === material)
      .map(([geometry, , at = [0, 0, 0], turn = [0, 0, 0]]) => {
        const g = geometry.index ? geometry.toNonIndexed() : geometry.clone()
        for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name)
        return g.applyMatrix4(m.makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(...at))
      })
    const mesh = new THREE.Mesh(mergeGeometries(pieces), material)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
  }
  return group
}

function plinth(radius: number, color: string): THREE.Group {
  return solid([
    [new THREE.CylinderGeometry(radius, radius + 0.04, 0.2, 96), matte(color, 0.6), [0, -0.1, 0]],
    [new THREE.TorusGeometry(radius + 0.03, 0.035, 10, 120), brass, [0, -0.04, 0], [Math.PI / 2, 0, 0]],
  ])
}

/** La casa se divide y ocho monedas pasan de un heredero al otro. */
function herencia(): Model {
  const group = new THREE.Group()
  const roof = matte('#a8442a', 0.6)
  const inside = matte('#d59a3a', 0.7)
  group.add(plinth(2.45, '#4a3312'))
  const halves = [-1, 1].map((s) => {
    const outline = new THREE.Shape([[0, 0], [s * 1.35, 0], [s * 1.35, 1.5], [0, 2.55]].map(([x, y]) => new THREE.Vector2(x, y)))
    const slope = Math.atan2(1.05, 1.35)
    const parts: Part[] = [
      [new THREE.ExtrudeGeometry(outline, { depth: 2, bevelEnabled: false }), clay, [0, 0, -1]],
      [box(0.02, 2.36, 1.86, 0.005), inside, [-s * 0.004, 1.2, 0]],
      [box(1.92, 0.13, 2.36, 0.04), roof, [s * 0.79, 2.03, 0], [0, 0, -s * slope]],
      [box(0.5, 0.56, 0.08), dark, [s * 0.8, 0.98, 1]],
      [box(0.62, 0.07, 0.18), brass, [s * 0.8, 0.66, 1.03]],
      [box(0.04, 0.56, 0.1, 0.01), clay, [s * 0.8, 0.98, 1.01]],
      [box(0.3, 0.95, 0.08, 0.02), roof, [s * 0.17, 0.48, 1]],
      s > 0 ? [box(0.32, 0.8, 0.36), clay, [0.86, 2.35, -0.3]] : [ball(0.04), brass, [-0.09, 0.5, 1.06]],
    ]
    const half = solid(parts)
    group.add(half)
    return half
  })
  group.add(solid([[-2, -0.75, 0.36], [2, -0.85, 0.42], [-1.72, -1.4, 0.26]].flatMap(([x, z, r]): Part[] => [[rod(0.04, 0.4, 12), brass, [x, 0.2, z]], [ball(r), leaf, [x, 0.3 + r, z]]])))
  const coin = [[rod(0.2, 0.06), brass], [new THREE.TorusGeometry(0.17, 0.014, 8, 40), brass, [0, 0.03, 0], [Math.PI / 2, 0, 0]]] as Part[]
  const coins = Array.from({ length: 8 }, () => {
    const c = solid(coin)
    group.add(c)
    return c
  })
  return {
    group, size: [5, 3.9, 1.12], turn: -0.3, label: [1.62, 0.3, 1.6], count: [0.34, 0.96], seconds: 3,
    play(p, time) {
      const open = pop(p, 0, 0.3)
      halves.forEach((h, i) => {
        const s = i ? 1 : -1
        h.position.x = s * open * 0.44
        h.rotation.y = -s * open * 0.2
      })
      coins.forEach((c, i) => {
        const start = 0.28 + i * 0.075
        const u = ease(p, start, start + 0.16)
        c.visible = p > start
        c.scale.setScalar(ease(p, start, start + 0.04))
        c.position.set(mix(-1.2, 1.2, u), mix(0.05, 0.04 + i * 0.066, u) + Math.sin(u * Math.PI) * 0.95, 1.55)
        c.rotation.set(u * Math.PI * 2, (i * 0.4) + Math.sin(time * 0.6 + i) * 0.04, 0)
      })
    },
  }
}

/** Renglones del contrato: altura, inicio y ancho. El de la cláusula es el octavo. */
const CLAUSE = 7
const rows = Array.from({ length: 15 }, (_, i) => new THREE.Vector4(1.42 - i * 0.205, -1.12, i === 0 || i === 5 ? 1 : i % 5 === 4 ? 1.35 : 2.24, i === 0 || i === 5 ? 0.036 : i === CLAUSE ? 0.045 : 0.02))

/** La lupa recorre el contrato, encuentra la cláusula y esta se sustituye. */
function clausula(): Model {
  const group = new THREE.Group()
  const page = new THREE.Group()
  group.add(page)
  const paper = matte('#fbf3e3', 0.86, 0.3)
  const ink = matte('#4a4540', 0.8)
  const red = matte('#d8452e', 0.6)
  page.add(solid([[-0.16, -0.12], [-0.06, -0.06], [0, 0]].map(([r, z]): Part => [box(2.9, 3.9, 0.035, 0.012), paper, [z * 1.6, 0, z], [0, 0, -r]])))
  page.add(solid([
    ...rows.filter((_, i) => i !== CLAUSE).map((l): Part => [new THREE.BoxGeometry(l.z, l.w * 2, 0.008), ink, [l.y + l.z / 2, l.x, 0.02]]),
    [new THREE.BoxGeometry(0.95, 0.014, 0.008), ink, [-0.64, -1.66, 0.02]],
  ]))
  const line = (material: THREE.Material) => {
    const g = new THREE.BoxGeometry(1, 0.09, 0.012).translate(0.5, 0, 0)
    const mesh = new THREE.Mesh(g, material)
    mesh.position.set(rows[CLAUSE].y, rows[CLAUSE].x, 0.022)
    page.add(mesh)
    return mesh
  }
  const [old, fresh] = [line(red), line(brass)]
  const seal = solid([
    [rod(0.3, 0.07), brass, [0, 0, 0], [Math.PI / 2, 0, 0]],
    ...Array.from({ length: 16 }, (_, i): Part => [rod(0.06, 0.07, 12), brass, [Math.cos(i * Math.PI / 8) * 0.3, Math.sin(i * Math.PI / 8) * 0.3, 0], [Math.PI / 2, 0, 0]]),
    [new THREE.TorusGeometry(0.2, 0.016, 8, 48), clay, [0, 0, 0.04]],
  ])
  seal.position.set(0.92, -1.5, 0.05)
  page.add(seal)

  const glass = new THREE.ShaderMaterial({
    uniforms: { uRows: { value: rows }, uAt: { value: new THREE.Vector2() }, uSwap: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform vec4 uRows[15]; uniform vec2 uAt; uniform float uSwap; varying vec2 vP;
      void main() {
        float r = length(vP) / 0.66;
        // Aumenta el centro y se curva hacia el borde, como una lente.
        vec2 p = uAt + vP * mix(0.56, 0.82, r * r);
        vec3 c = vec3(0.9, 0.82, 0.69);
        for (int i = 0; i < 15; i++) {
          vec4 l = uRows[i];
          float soft = 0.006;
          float inside = smoothstep(l.w + soft, l.w - soft, abs(p.y - l.x)) * smoothstep(-soft, soft, p.x - l.y) * smoothstep(-soft, soft, l.y + l.z - p.x);
          vec3 ink = i == ${CLAUSE} ? (p.x < l.y + l.z * uSwap ? vec3(0.72, 0.42, 0.07) : vec3(0.7, 0.06, 0.03)) : vec3(0.075, 0.06, 0.05);
          c = mix(c, ink, inside);
        }
        c *= 1.0 - 0.5 * smoothstep(0.72, 1.0, r);
        c += vec3(1.0, 0.95, 0.85) * 0.4 * smoothstep(0.2, 0.0, abs(length(vP - vec2(0.13, -0.13)) - 0.7)) * smoothstep(0.1, 0.6, -vP.x + vP.y);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  })
  const lens = solid([
    [new THREE.TorusGeometry(0.7, 0.075, 20, 80), brass],
    [rod(0.07, 0.3, 24), brass, [0.6, -0.6, 0], [0, 0, Math.PI / 4]],
    [new THREE.CapsuleGeometry(0.115, 0.85, 8, 28), dark, [1.06, -1.06, 0], [0, 0, Math.PI / 4]],
    [rod(0.125, 0.07, 28), brass, [0.77, -0.77, 0], [0, 0, Math.PI / 4]],
  ])
  lens.add(new THREE.Mesh(new THREE.CircleGeometry(0.68, 64), glass))
  page.add(lens)
  return {
    group, size: [4.1, 4.3, 0], turn: -0.34, label: [1.32, 1.72, 0.1], count: [0.52, 0.86], seconds: 3.2,
    play(p, time) {
      const down = ease(p, 0.06, 0.46)
      const along = ease(p, 0.52, 0.86)
      const x = mix(0.7, -0.62, down) + Math.sin(down * Math.PI * 3) * 0.32 + along * 1.05
      const y = mix(1.5, rows[CLAUSE].x, down) + Math.sin(time * 0.9) * 0.015
      lens.position.set(x, y, 0.42)
      lens.rotation.z = Math.sin(time * 0.7) * 0.02
      glass.uniforms.uAt.value.set(x, y)
      const swap = ease(p, 0.54, 0.86)
      glass.uniforms.uSwap.value = swap
      const w = rows[CLAUSE].z
      fresh.scale.x = Math.max(0.001, w * swap)
      old.scale.x = Math.max(0.001, w * (1 - swap))
      old.position.x = rows[CLAUSE].y + w * swap
      const stamp = ease(p, 0.86, 1)
      seal.visible = stamp > 0
      seal.scale.setScalar(mix(1.9, 1, stamp))
      seal.position.z = mix(0.9, 0.05, stamp)
      page.position.y = Math.sin(time * 0.8) * 0.03
    },
  }
}

function sign(word: string, on: boolean) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 1024, height: 192 })
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  const draw = () => {
    const c = canvas.getContext('2d')!
    c.fillStyle = on ? '#e9bd66' : '#1b2a27'
    c.fillRect(0, 0, 1024, 192)
    c.fillStyle = on ? '#14211d' : '#a9b5ac'
    c.font = "132px Marcellus, serif"
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(word, 512, 102)
    texture.needsUpdate = true
  }
  draw()
  document.fonts.load('132px Marcellus').then(draw, () => {})
  return new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.44), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.5 }))
}

/** El comercio enciende la vitrina, despliega el toldo y abre la puerta. */
function local(): Model {
  const group = new THREE.Group()
  const red = matte('#b4472a', 0.58)
  const lit = new THREE.MeshStandardMaterial({ color: '#5a4a34', roughness: 0.4, emissive: '#ffb765', emissiveIntensity: 0 })
  group.add(plinth(2.75, '#123a3c'))
  const frame = (x: number, y: number, w: number, h: number): Part => [box(w, h, 0.12, 0.015), dark, [x, y, 0.75]]
  group.add(solid([
    [box(4.1, 2.75, 1.5, 0.06), clay, [0, 1.38, -0.05]],
    [box(4.4, 0.17, 1.8, 0.04), red, [0, 2.8, -0.05]],
    [box(2.2, 1.25, 0.05, 0.01), lit, [-0.7, 1.05, 0.71]],
    [box(0.82, 1.6, 0.03, 0.01), lit, [1.25, 0.84, 0.7]],
    frame(-1.83, 1.05, 0.07, 1.36), frame(-0.7, 1.05, 0.07, 1.36), frame(0.43, 1.05, 0.07, 1.36), frame(-0.7, 0.39, 2.33, 0.07), frame(-0.7, 1.71, 2.33, 0.07),
    [box(2.5, 0.3, 0.16, 0.02), red, [-0.7, 0.2, 0.8]],
    ...[-1.5, -1.1, -0.3, 0.1].flatMap((x, i): Part[] => {
      const r = [0.13, 0.17, 0.15, 0.12][i]
      return [[new THREE.LatheGeometry([[0, 0], [r * 0.6, 0], [r, r * 0.9], [r * 0.5, r * 1.8], [r * 0.66, r * 2.2]].map(([a, b]) => new THREE.Vector2(a, b)), 28), [brass, clay, red, leaf][i], [x, 0.43, 0.84]]]
    }),
    ...[-1.95, 1.98].flatMap((x): Part[] => [[rod(0.19, 0.32, 28), brass, [x, 0.16, 1.05]], [ball(0.32), leaf, [x, 0.6, 1.05]]]),
  ]))
  const door = solid([
    [box(0.8, 1.6, 0.07, 0.02), red, [0.4, 0, 0]],
    [box(0.52, 0.85, 0.08, 0.02), dark, [0.4, 0.24, 0]],
    [ball(0.05), brass, [0.7, -0.15, 0.07]],
  ])
  door.position.set(0.85, 0.84, 0.75)
  group.add(door)
  const board = new THREE.Group()
  const [shut, open] = [sign('Cerrado', false), sign('Abierto', true)]
  shut.position.z = 0.045
  open.position.z = -0.045
  open.rotation.x = Math.PI
  board.add(solid([[box(2.72, 0.54, 0.07, 0.02), brass]]), shut, open)
  board.position.set(0, 2.45, 0.86)
  group.add(board)
  const strips = Array.from({ length: 10 }, (_, i) => {
    const m = i % 2 ? red : clay
    const s = solid([[box(0.41, 0.05, 0.95, 0.015), m, [0, 0, 0.475]], [new THREE.CylinderGeometry(0.205, 0.205, 0.045, 28), m, [0, -0.06, 0.95], [Math.PI / 2, 0, 0]]])
    s.position.set(-1.85 + i * 0.411, 2.12, 0.72)
    group.add(s)
    return s
  })
  return {
    group, size: [5.5, 4.1, 1.22], turn: -0.34, label: [1.7, 3.45, 0.2], count: [0.06, 0.62], seconds: 2.6,
    play(p, time) {
      strips.forEach((s, i) => (s.rotation.x = mix(1.5, 0.46, pop(p, 0.12 + i * 0.045, 0.42 + i * 0.045)) + Math.sin(time * 1.4 + i * 0.6) * 0.012))
      lit.emissiveIntensity = ease(p, 0.02, 0.3) * 1.25
      board.rotation.x = Math.PI * ease(p, 0.4, 0.72)
      door.rotation.y = -1.15 * ease(p, 0.6, 1)
    },
  }
}

/** Las sillas se acercan, cuatro actas llegan a la mesa y la última se firma. */
function acuerdo(): Model {
  const group = new THREE.Group()
  const red = matte('#b4472a', 0.55)
  const paper = matte('#fbf6ea', 0.85, 0.3)
  group.add(plinth(2.75, '#5a221c'))
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(1.75, 96),
    new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vP; void main() { vP = position.xy / 1.75; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 vP; void main() { gl_FragColor = vec4(mix(vec3(0.86, 0.2, 0.09), vec3(1.0, 0.66, 0.36), smoothstep(-0.9, 0.8, vP.y)), 1.0);\n#include <colorspace_fragment>\n}',
    }),
  )
  sun.position.z = -2.2
  group.add(sun)
  group.add(solid([
    [rod(0.95, 0.08, 80), clay, [0, 1.12, 0]],
    [rod(0.075, 1.05, 24), brass, [0, 0.56, 0]],
    [rod(0.45, 0.06, 48), brass, [0, 0.03, 0]],
  ]))
  const chairs = [-1, 1].map((s) => {
    const m = s < 0 ? clay : red
    const c = solid([
      [box(0.92, 0.13, 0.92, 0.055), m, [0, 0.74, 0]],
      [box(0.12, 0.95, 0.92, 0.055), m, [0.45, 1.34, 0], [0, 0, -0.13]],
      ...[-0.37, 0.37].flatMap((x) => [-0.37, 0.37].map((z): Part => [rod(0.035, 0.72, 16), brass, [x, 0.36, z]])),
    ])
    group.add(c)
    return c
  })
  const acts = Array.from({ length: 4 }, (_, i) => {
    const a = solid([[box(0.5, 0.014, 0.68, 0.004), paper], ...[0, 1, 2, 3].map((n): Part => [new THREE.BoxGeometry(n === 3 ? 0.2 : 0.36, 0.004, 0.02), dark, [n === 3 ? -0.08 : 0, 0.009, -0.22 + n * 0.1]])])
    a.rotation.y = [0.35, -0.2, 0.12, 0][i]
    group.add(a)
    return a
  })
  const pen = solid([[rod(0.022, 0.46, 16), dark, [0, 0.29, 0]], [new THREE.ConeGeometry(0.022, 0.07, 16), brass, [0, 0.035, 0], [Math.PI, 0, 0]], [rod(0.025, 0.05, 16), brass, [0, 0.2, 0]]])
  group.add(pen)
  return {
    group, size: [5.5, 4.6, 1.5], turn: 0, label: [1.45, 3.1, -1], count: [0.28, 0.74], seconds: 3,
    play(p, time) {
      sun.position.y = mix(0.4, 2.15, ease(p, 0, 0.7))
      const near = pop(p, 0, 0.34)
      chairs.forEach((c, i) => {
        const s = i ? 1 : -1
        c.position.set(s * mix(2.25, 1.55, near), 0, 0.12)
        c.rotation.y = (i ? 0 : Math.PI) + s * mix(0.95, 0.2, near)
      })
      acts.forEach((a, i) => {
        const u = ease(p, 0.26 + i * 0.12, 0.42 + i * 0.12)
        a.visible = u > 0
        a.position.set((1 - u) * (i % 2 ? 1.1 : -1.1), 1.17 + i * 0.016 + (1 - u) * 1.3, 0.12)
        a.rotation.z = (1 - u) * (i % 2 ? -0.8 : 0.8)
      })
      const come = ease(p, 0.7, 0.82)
      const write = ease(p, 0.82, 0.96)
      const busy = write > 0 && write < 1 ? 1 : 0
      pen.position.set(mix(0.75, -0.1 + write * 0.24, come), mix(1.95, 1.235, come) + busy * Math.abs(Math.sin(time * 26)) * 0.012, mix(0.5, 0.34, come) + busy * Math.sin(time * 22) * 0.03)
      pen.rotation.set(0.5, 0, -0.55)
    },
  }
}

/** En el orden de `projects`. */
export const caseBuilders = [herencia, clausula, local, acuerdo]
