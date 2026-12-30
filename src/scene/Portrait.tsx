import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { arrival, film } from '../film'
import { live, reducedMotion } from '../state'
import { ease, entrance, FOV, journey, passed, restPose, shots } from './path'

/** El video entra caminando hasta el segundo 8 y desde ahí repite el reposo. */
const REST = 8
/** Si el video no arranca en este tiempo, se queda la imagen final. */
const PATIENCE = 8
/** Cada cuadro lleva la imagen (1280 px) y, a su derecha, la silueta de él (360 px) para tapar la esfera. */
const PICTURE = 1280
const MATTE = 360
const MATTE_FROM = 640
/** Dónde queda él dentro de la imagen: centro, suela y alto, de 0 a 1. */
const MAN = { x: 0.664, feet: 0.04, height: 0.89 }

/** La copia recortada solo ocupa el ancho de la silueta: el resto de la pantalla no se vuelve a pintar. */
const vertexShader = /* glsl */ `
  uniform vec4 uFrame;
  uniform float uCut;
  varying vec2 vUv;
  void main() {
    vUv = uCut > 0.5 ? uFrame.xy + vec2((${MATTE_FROM}.0 + uv.x * ${MATTE}.0) / ${PICTURE}.0, uv.y) * uFrame.zw : uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vUv - 0.5, 0.0, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec4 uFrame;
  uniform float uOpacity, uCut, uTime, uFade, uSlide;
  varying vec2 vUv;
  const float WIDE = ${PICTURE + MATTE}.0;
  float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec2 p = (vUv - uFrame.xy) / uFrame.zw;
    // Fuera del cuadro sigue el pórtico: las columnas suben y los lados y el piso se reflejan.
    vec2 q = vec2(1.0 - abs(1.0 - abs(p.x)), clamp(abs(p.y), 0.002, 0.996));
    // Las franjas del estrado son curvas: al reflejarlas hay que seguir su caída.
    float past = max(p.x - 1.0, -p.x);
    if (past > 0.0) q.y = clamp(q.y + 0.25 * past * smoothstep(0.39, 0.33, q.y), 0.002, 0.996);
    q.x = clamp(q.x, 0.001, 0.999);
    // Al subir con la página, el piso se deshace en el fondo en vez de reflejarlo a él.
    float a = uOpacity * mix(1.0, smoothstep(-0.3, -0.03, p.y), uSlide);
    if (uCut > 0.5) {
      float m = (p.x * ${PICTURE}.0 - ${MATTE_FROM}.0) / ${MATTE}.0;
      if (m < 0.004 || m > 0.996 || p.y < 0.0 || p.y > 1.0) discard;
      a *= texture2D(uMap, vec2((${PICTURE}.0 + m * ${MATTE}.0) / WIDE, q.y)).g;
      if (a < 0.004) discard;
    }
    vec3 c = texture2D(uMap, vec2(q.x * ${PICTURE}.0 / WIDE, q.y)).rgb;
    // En vertical, el piso se apaga detrás del texto.
    if (uFade > 0.5) c *= pow(smoothstep(-0.06, 0.16, p.y), 1.0 / 2.2);
    gl_FragColor = vec4(c + (grain(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * 0.022, a);
  }
`

/** El abogado, filmado, camina hacia la cámara, cruza los brazos y se queda esperando. */
export function Portrait({ onShow }: { onShow: () => void }) {
  const group = useRef<THREE.Group>(null!)
  const state = useRef({ map: null as THREE.VideoTexture | null, still: null as THREE.Texture | null, asked: false, shown: false, waited: 0, lost: !film, time: 0 })

  useEffect(() => {
    const video = film
    if (!video) return
    const f = state.current
    // El reposo está hecho para repetirse sin que se note.
    video.onended = () => {
      video.currentTime = REST
      void video.play().catch(() => {})
    }
    f.map = new THREE.VideoTexture(video)
    f.map.colorSpace = THREE.NoColorSpace
    f.map.generateMipmaps = false
    return () => {
      f.map?.dispose()
      f.map = null
      video.onended = null
      video.pause()
    }
  }, [])

  const [room, man] = useMemo(() => {
    const shared = {
      uMap: { value: null as THREE.Texture | null }, uFrame: { value: new THREE.Vector4(0, 0, 1, 1) },
      uOpacity: { value: 1 }, uTime: { value: 0 }, uFade: { value: 0 }, uSlide: { value: 0 },
    }
    const make = (uCut: number) =>
      new THREE.ShaderMaterial({
        vertexShader, fragmentShader, uniforms: { ...shared, uCut: { value: uCut } },
        transparent: true, depthWrite: false, depthTest: !uCut,
      })
    return [make(0), make(1)]
  }, [])

  const t = useMemo(() => ({ eye: new THREE.Vector3(), target: new THREE.Vector3(), m: new THREE.Matrix4(), up: new THREE.Vector3(0, 1, 0) }), [])

  const show = () => {
    if (state.current.shown) return
    state.current.shown = true
    onShow()
  }
  // La imagen fija solo se descarga si el video no se puede ver.
  const askStill = () => {
    const f = state.current
    if (f.asked) return
    f.asked = true
    new THREE.TextureLoader().load('/person/abogado.webp', (t) => {
      t.colorSpace = THREE.NoColorSpace
      t.generateMipmaps = false
      t.minFilter = THREE.LinearFilter
      f.still = t
    }, undefined, show)
  }

  useFrame(({ size }, delta) => {
    const f = state.current
    const u = room.uniforms
    const video = film
    const leave = ease(journey.stop, 0.25, 0.85)
    const gone = leave > 0.99
    const dt = Math.min(delta, 0.12)
    group.current.visible = !gone

    if (arrival.lost) f.lost = true
    const ready = !!video && !f.lost && video.readyState >= 2
    // En el ensayo, que no se ve, solo se sube un cuadro a la gráfica: del video se ocupa `film.ts`.
    const rehearsing = arrival.phase !== 'open'
    if (rehearsing && ready && f.map) {
      f.map.needsUpdate = true
      u.uMap.value = f.map
    }
    if (gone && !rehearsing) {
      // Fuera de la portada no se decodifica nada; al volver, él ya está en su sitio.
      if (video && !video.paused) video.pause()
      if (video && video.readyState >= 1 && video.currentTime < REST) video.currentTime = REST
      entrance.time = Math.max(entrance.time, REST)
      show()
      return
    }
    // Si el navegador no deja reproducir, se queda la imagen final. De los atascos se ocupa `film.ts`.
    if (!rehearsing && video?.src && !f.lost && video.paused && !video.ended && !video.seeking)
      void video.play().catch((e: DOMException) => { if (e.name === 'NotAllowedError') f.lost = true })
    // La entrada se retira cuando ya hay un cuadro del video dibujado, no antes.
    if (rehearsing) {
      // Nada que enseñar todavía.
    } else if (ready && !f.lost && f.map && f.map.version > 0) {
      // La esfera lleva su propio reloj: él puede ir ya por la mitad cuando la escena aparece.
      if (!video!.paused) entrance.time += dt
      u.uMap.value = f.map
      show()
    } else if (!f.shown || f.lost) {
      f.waited += dt
      if (!f.lost && f.waited > PATIENCE) f.lost = true
      if (f.lost) {
        askStill()
        if (f.still) {
          u.uMap.value = f.still
          entrance.time += dt
          show()
        }
      }
    }
    if (!reducedMotion) f.time += dt
    u.uTime.value = f.time
    // Hasta que hay imagen, se ve el video de `index.html` (`#entrada`).
    u.uOpacity.value = (u.uMap.value ? 1 : 0) * (1 - leave)
    // Con el fondo opaco no hace falta mezclarlo con lo que tiene detrás.
    u.uSlide.value = ease(journey.stop, 0, 0.08)
    room.blending = u.uOpacity.value === 1 && !u.uSlide.value ? THREE.NoBlending : THREE.NormalBlending

    // Todo se coloca detrás de la balanza, frente a la cámara en reposo. Unidad: el alto de la pantalla.
    const aspect = size.width / size.height
    const tall = aspect < 1
    restPose(0, aspect, t.eye, t.target, live.pointer.x * 0.12 * 0.84, live.pointer.y * 0.07 * 0.84)
    const away = t.eye.distanceTo(t.target) + 3
    const viewH = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * away
    const [ox, oy] = tall ? [0, shots[0].tall![0]] : [shots[0].x, shots[0].y]
    t.m.lookAt(t.eye, t.target, t.up)
    group.current.quaternion.setFromRotationMatrix(t.m)
    group.current.position.set(-ox * aspect * viewH, -oy * viewH, -away).applyQuaternion(group.current.quaternion).add(t.eye)
    const [w, h] = [aspect * 1.16, 1.16]
    group.current.scale.set(viewH * w, viewH * h, 1)

    // El cuadro se agranda hasta que él mide lo que debe, y se desplaza hasta dejarlo en su lugar.
    const height = (tall ? 0.6 : 0.86) / MAN.height
    const wide = (height * PICTURE) / 720
    const x = (tall ? 0 : 0.17 * aspect) + 0.5 * w - MAN.x * wide
    // Sube con la página, a la misma distancia que el scroll.
    const y = (tall ? -0.175 : -0.455) + 0.5 * h - MAN.feet * height + passed(0)
    u.uFrame.value.set(x / w, y / h, wide / w, height / h)
    u.uFade.value = tall ? 1 : 0
  })

  return (
    <group ref={group}>
      <mesh material={room} renderOrder={-3} frustumCulled={false}><planeGeometry /></mesh>
      <mesh material={man} renderOrder={5} frustumCulled={false}><planeGeometry /></mesh>
    </group>
  )
}

