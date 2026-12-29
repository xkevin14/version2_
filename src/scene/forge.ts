import { shade } from './bake'
import { finishes } from './finishes'
import { plan } from './shapes'

export { makeGrains } from './grain'

/** Fabrica los objetos con su sombra propia. Lo usa `scripts/modelos.mjs`; la página carga el resultado ya hecho. */
export function forge() {
  for (const [name, m] of Object.entries(finishes)) m.name = name
  return plan.map(({ build }) => {
    const { group, parts, tilt } = build()
    const pose = (o: typeof group) => ({ position: o.position.toArray(), quaternion: o.quaternion.toArray(), scale: o.scale.toArray() })
    const shapes = shade(parts.map((p) => p.node))
    return { tilt, pose: pose(group), parts: parts.map(({ node, ...flight }, n) => ({ ...flight, pose: pose(node), shapes: shapes[n] })) }
  })
}
