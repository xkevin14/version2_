import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { PROJECTS_STOP, SECOND_SET, travel } from './path'
import { pinner } from './pins'

/** Las anotaciones siguen a los objetos de la escena. */
export function Notes() {
  const at = useMemo(() => new THREE.Vector3(), [])
  const pin = useMemo(pinner, [])
  useFrame(({ camera, size }) => {
    pin((stop, [x, y, z]) => {
      at.set(x, y + travel(stop), z + (stop > PROJECTS_STOP ? SECOND_SET : 0)).project(camera)
      return [((at.x + 1) / 2) * size.width, ((1 - at.y) / 2) * size.height]
    }, size.width, size.height)
  })
  return null
}
