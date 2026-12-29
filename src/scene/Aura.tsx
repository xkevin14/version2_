import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { caseAt, ease, journey, mood, PROJECTS_STOP, SCREEN, SECOND_SET } from './path'

/** Centro de la maqueta que se está viendo. */
export const spotlight = { x: 0, y: 0 }

/** Luz del color de cada materia detrás de la figura, con un horizonte que marca el piso. */
export function Aura() {
  const mesh = useRef<THREE.Mesh>(null!)
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { uColor: { value: new THREE.Color() }, uOpacity: { value: 0 } },
        vertexShader: 'varying vec2 vP; void main() { vP = position.xy * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: /* glsl */ `
          uniform vec3 uColor; uniform float uOpacity; varying vec2 vP;
          float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
          void main() {
            float halo = exp(-dot(vP, vP) * 5.5) * 0.85 + exp(-dot(vP, vP) * 22.0) * 0.5;
            float y = (vP.y + 0.3) / 0.006;
            float line = exp(-abs(y)) * exp(-vP.x * vP.x * 5.0) * 0.9;
            float floorLight = step(vP.y, -0.3) * exp((vP.y + 0.3) * 9.0) * exp(-vP.x * vP.x * 7.0) * 0.4;
            float a = (halo + line + floorLight) * uOpacity * smoothstep(1.0, 0.7, length(vP));
            gl_FragColor = vec4(uColor * (1.0 + line * 1.4), clamp(a + (grain(gl_FragCoord.xy) - 0.5) / 180.0, 0.0, 1.0));
            #include <colorspace_fragment>
          }`,
      }),
    [],
  )
  useFrame(({ camera, size }) => {
    const { stop } = journey
    const u = material.uniforms
    const away = Math.abs(stop - PROJECTS_STOP)
    const inCases = away < 0.35
    const k = caseAt()
    u.uOpacity.value = inCases ? (1 - ease(away, 0.1, 0.35)) * (1 - ease(Math.abs(journey.project - k - 0.55), 0.12, 0.4)) : ease(stop, 0.4, 0.95) * ease(away, 0.35, 0.8)
    mesh.current.visible = u.uOpacity.value > 0.01
    if (!mesh.current.visible) return
    u.uColor.value.copy(mood.glow)
    if (inCases) mesh.current.position.set(spotlight.x, spotlight.y, SCREEN.first - k * SCREEN.gap)
    else mesh.current.position.set(0, 0, stop > PROJECTS_STOP ? SECOND_SET : 0)
    mesh.current.quaternion.copy(camera.quaternion)
    mesh.current.translateZ(-4)
    mesh.current.scale.setScalar(inCases && size.width < size.height ? 5.2 : 15)
  })
  return (
    <mesh ref={mesh} material={material} renderOrder={-4} frustumCulled={false}>
      <planeGeometry />
    </mesh>
  )
}
