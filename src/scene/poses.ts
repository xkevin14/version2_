import type * as THREE from 'three'

export const ARM = 2.4
export const TOP = 2.02
export const DROP = 1.95
/** Inclina el brazo de la balanza: los platos cuelgan siempre a plomo. */
export function tip(beam: THREE.Object3D, pans: THREE.Object3D[], angle: number) {
  beam.position.set(0, TOP, 0)
  beam.rotation.z = angle
  pans.forEach((p, i) => p.position.set((i ? 1 : -1) * ARM * Math.cos(angle), TOP - DROP + (i ? 1 : -1) * ARM * Math.sin(angle), 0))
}
