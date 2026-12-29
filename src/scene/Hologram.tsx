import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { arrival } from '../film'
import { reducedMotion } from '../state'
import { ease, journey, mood } from './path'

const RADIUS = 3.15
const COUNT = 760
/** En la portada la esfera se ve pequeña: con el grosor normal, los anillos miden menos de un píxel y salen a trozos. */
const THICKER = window.innerWidth < 760 ? 0.007 : 0.003
/** La esfera está escrita: cada punto es un signo de los que llevan los contratos. Solo los que se leen bien en pequeño. */
const SIGNS = ['§', '¶', '&', '%', '·']

function signs() {
  const size = 96
  const c = document.createElement('canvas')
  c.width = size * SIGNS.length
  c.height = size
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  SIGNS.forEach((s, i) => {
    g.font = `600 78px 'Hanken Grotesk Variable', sans-serif`
    if (s === '·') {
      g.beginPath()
      g.arc(size * (i + 0.5), size / 2, 11.5, 0, Math.PI * 2)
      g.fill()
    }
    else g.fillText(s, size * (i + 0.5), size / 2)
  })
  const map = new THREE.CanvasTexture(c)
  map.generateMipmaps = true
  map.minFilter = THREE.LinearMipmapLinearFilter
  return map
}

const vertexShader = /* glsl */ `
  uniform float uTime, uGrow, uScale, uFront;
  attribute float sign, order;
  varying float vSign, vFace, vPulse;
  void main() {
    vSign = sign;
    vec3 n = normalize(position);
    // Una franja de luz recorre la esfera de abajo arriba, como un escáner.
    float band = fract(uTime * 0.09) * 3.0 - 1.5;
    vPulse = exp(-pow((n.y - band) / 0.13, 2.0));
    float born = smoothstep(order * 0.7, order * 0.7 + 0.3, uGrow);
    vec4 mv = modelViewMatrix * vec4(position * (mix(1.5, 1.0, born) + vPulse * 0.018), 1.0);
    vFace = dot(normalize(normalMatrix * n), normalize(-mv.xyz)) * 0.5 + 0.5;
    // Los signos que pasan por delante se atenúan, para no salpicar la balanza.
    float ahead = smoothstep(0.5, 0.62, vFace) * uFront;
    // En los servicios solo se ve la mitad de atrás, para no tapar el objeto ni sus notas.
    vFace = mix(1.0 - vFace, vFace, uFront) * born * mix(step(vFace, 0.5), 1.0, uFront);
    vPulse *= mix(step(0.5, vFace), 1.0, uFront) * (1.0 - 0.8 * ahead);
    vFace *= 1.0 - 0.6 * ahead;
    gl_PointSize = uScale * (0.26 + vPulse * 0.06) / -mv.z * mix(step(0.001, vFace), 1.0, uFront);
    gl_Position = projectionMatrix * mv;
  }
`

const fragmentShader = /* glsl */ `
  uniform sampler2D uSigns;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vSign, vFace, vPulse;
  void main() {
    vec2 uv = vec2((vSign + gl_PointCoord.x) / ${SIGNS.length}.0, 1.0 - gl_PointCoord.y);
    float a = texture2D(uSigns, uv).a * (0.12 + 0.75 * vFace * vFace + vPulse) * uOpacity;
    gl_FragColor = vec4(uColor * (1.0 + vPulse), a);
    #include <colorspace_fragment>
  }
`

/** Holograma que envuelve la figura en la portada y en los servicios. */
export function Hologram() {
  const group = useRef<THREE.Group>(null!)
  const rings = useRef<THREE.Group>(null!)
  const clock = useRef({ time: 0, grow: reducedMotion ? 1 : 0 })
  const [geometry, material, line, extra, whole] = useMemo(() => {
    const at: number[] = [], sign: number[] = [], order: number[] = []
    for (let i = 0; i < COUNT; i++) {
      const y = 1 - (2 * (i + 0.5)) / COUNT
      const r = Math.sqrt(1 - y * y)
      const a = i * 2.399963
      at.push(Math.cos(a) * r * RADIUS, y * RADIUS, Math.sin(a) * r * RADIUS)
      const dice = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1
      sign.push(dice < 0.66 ? 4 : Math.floor(((dice - 0.66) / 0.34) * 4))
      order.push((Math.abs(Math.sin(i * 78.233) * 9631.17) % 1) * 0.5 + (y + 1) * 0.25)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
    geometry.setAttribute('sign', new THREE.Float32BufferAttribute(sign, 1))
    geometry.setAttribute('order', new THREE.Float32BufferAttribute(order, 1))
    const material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uSigns: { value: signs() }, uColor: { value: new THREE.Color() }, uTime: { value: 0 }, uGrow: { value: 0 }, uOpacity: { value: 1 }, uScale: { value: 1 }, uFront: { value: 1 } },
    })
    const line = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
    const extra = { value: 0 }
    const whole = { value: 1 }
    line.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uExtra: extra, uWhole: whole })
      shader.vertexShader = 'uniform float uExtra;\nvarying float vNear;\n' + shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * uExtra;\nvNear = (modelViewMatrix * vec4(position, 0.0)).z;')
      // Fuera de la portada, los anillos solo se ven por detrás: no cruzan por encima del objeto.
      shader.fragmentShader = 'uniform float uWhole;\nvarying float vNear;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= mix(smoothstep(0.5, -0.5, vNear), 1.0, uWhole);\n#include <opaque_fragment>')
    }
    return [geometry, material, line, extra, whole]
  }, [])
  const mint = useMemo(() => new THREE.Color('#9ff5dc'), [])

  useFrame(({ size, gl, camera }, delta) => {
    const { stop } = journey
    const shown = 1 - ease(stop, 4.1, 4.6)
    group.current.visible = shown > 0.01
    if (!group.current.visible) return
    const dt = Math.min(delta, 0.1)
    const c = clock.current
    if (arrival.phase !== 'wait') c.grow = Math.min(1, c.grow + dt / 2.4)
    if (!reducedMotion) c.time += dt
    const inHero = 1 - ease(stop, 0.2, 0.9)
    const u = material.uniforms
    u.uTime.value = c.time
    u.uGrow.value = c.grow
    u.uFront.value = inHero
    u.uOpacity.value = shown * (0.26 + 0.66 * inHero)
    u.uScale.value = (size.height * gl.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov / 2)))
    u.uColor.value.copy(mood.accent).lerp(mint, inHero)
    line.color.copy(u.uColor.value)
    whole.value = inHero
    extra.value = THICKER * (0.2 + 0.8 * inHero)
    line.opacity = shown * c.grow * (0.3 + 0.3 * inHero)
    const s = 0.78 + 0.22 * inHero
    group.current.scale.setScalar(s)
    group.current.rotation.y = c.time * 0.07 + stop * 1.1
    rings.current.rotation.set(1.25 + Math.sin(c.time * 0.21) * 0.08, c.time * 0.12, 0.3)
  })

  return (
    <group ref={group}>
      <points geometry={geometry} material={material} frustumCulled={false} />
      <group ref={rings}>
        <mesh material={line}><torusGeometry args={[RADIUS * 1.13, 0.008, 6, 200]} /></mesh>
        <mesh material={line} rotation={[0.5, 0.35, 0]}><torusGeometry args={[RADIUS * 1.2, 0.006, 6, 200, 4.4]} /></mesh>
      </group>
    </group>
  )
}
