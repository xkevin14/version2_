import * as THREE from 'three'
import { stops } from '../content'

/** Acabados de los objetos principales. Las formas se fabrican aparte y los piden por su nombre. */
const make = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o })
const metal = { metalness: 1, envMapIntensity: 1.2 }
export const finishes = {
  stone: make({ color: '#fffaf0', roughness: 0.42, envMapIntensity: 0.8 }),
  plaster: make({ color: '#efe5d3', roughness: 0.86, envMapIntensity: 0.8 }),
  gold: make({ color: '#d9a349', roughness: 0.42, ...metal }),
  ink: make({ color: '#0b1312', roughness: 0.24, envMapIntensity: 1.1 }),
  paper: make({ color: '#f6eedc', roughness: 0.92, envMapIntensity: 0.8 }),
  print: make({ roughness: 0.92, envMapIntensity: 0.8 }),
  tile: make({ color: '#b5502f', roughness: 0.78, envMapIntensity: 0.8 }),
  paint: make({ color: '#8f2f22', roughness: 0.5 }),
  glass: make({ color: '#1a1310', roughness: 0.04, emissive: '#ff9a3d', emissiveIntensity: 0.16, envMapIntensity: 1.7 }),
  fold: make({ color: '#e3bf73', roughness: 0.85 }),
  wax: make({ color: '#8e1f17', roughness: 0.34 }),
  ribbon: make({ color: '#9b2219', roughness: 0.62 }),
  // El cuero va 1.5 veces más claro: así lo espera su sombra guardada (`bake.ts`).
  hide: make({ color: '#7c4322', roughness: 0.66, envMapIntensity: 0.9 }),
  band: make({ color: '#532c14', roughness: 0.62, envMapIntensity: 0.9 }),
  thread: make({ color: '#dcb985', roughness: 0.8 }),
  enamel: make({ color: '#0c6b4b', roughness: 0.22, envMapIntensity: 1.1 }),
  tread: make({ color: stops[8].accent, roughness: 0.36 }),
  lamp: make({ color: '#ffffff', roughness: 0.4, emissive: stops[8].accent, emissiveIntensity: 1.3 }),
}
export type Finish = keyof typeof finishes

let studio: THREE.Texture | null = null
const copies: THREE.MeshStandardMaterial[] = []
const all = () => [...Object.values(finishes), ...copies]

/** Mismo estudio de luces para todos, en cuanto está listo. */
export function lightWith(texture: THREE.Texture) {
  studio = texture
  for (const m of all()) {
    m.envMap = studio
    m.needsUpdate = true
  }
}

/** Copia propia de un acabado, para poder teñir una sola parte. */
export function ownFinish(m: THREE.MeshStandardMaterial) {
  const copy = m.clone()
  copies.push(copy)
  return copy
}

/** Viste los acabados con sus texturas (`public/models`). */
export async function dress(print: THREE.Texture) {
  const loader = new THREE.TextureLoader()
  const load = async (name: string, scale: number, color = false) => {
    const t = await loader.loadAsync(`/models/${name}.webp`)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 8
    t.repeat.setScalar(scale)
    if (color) t.colorSpace = THREE.SRGBColorSpace
    return t
  }
  const [marble, wear, pebble, rough] = await Promise.all([load('marble', 0.4, true), load('wear', 0.55), load('leather', 1.1), load('rough', 0.9)])
  const f = finishes
  const bumps = (m: THREE.MeshStandardMaterial, normalMap: THREE.Texture, strength: number) => {
    m.normalMap = normalMap
    m.normalScale.setScalar(strength)
  }
  f.stone.map = marble
  for (const m of [f.gold, f.stone, f.ink, f.paint, f.wax, f.enamel, f.tread, f.hide, f.band]) m.roughnessMap = wear
  bumps(f.hide, pebble, 0.75)
  bumps(f.band, pebble, 0.5)
  bumps(f.plaster, rough, 0.5)
  bumps(f.tile, rough, 0.9)
  bumps(f.wax, rough, 0.35)
  bumps(f.paper, rough, 0.16)
  bumps(f.ribbon, rough, 0.3)
  f.print.map = print
  for (const m of all()) m.needsUpdate = true
}
