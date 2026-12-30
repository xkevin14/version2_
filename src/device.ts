/**
 * Qué puede hacer este equipo. La página tiene dos versiones con el mismo diseño: la escena 3D en vivo y la ligera
 * (`src/lite/Lite.tsx`), con los mismos objetos ya dibujados. Para ver la ligera en cualquier equipo: `/?ligera`.
 */
// El número cambia cuando mejora el 3D: así se descarta lo que se decidió con la versión anterior.
const KEY = 'version-ligera-3'
const DAY = 864e5

/** Gráficas integradas que no mueven la escena con fluidez, y dibujo por programa, sin gráfica. */
const WEAK = /swiftshader|llvmpipe|softpipe|software|basic render|gma |intel\(?r?\)? hd graphics( (family|[2345]\d{3}|[45]0[05]))?( direct3d| opengl| \(|,|$)|uhd graphics 60[05]|radeon(\(tm\))? r[2345] |mali-(4|t[678])|adreno \(tm\) [345]\d\d|powervr (sgx|rogue g6)/i
/** Tarjetas de los equipos de hace más de diez años. Llevan la marca de las buenas, pero no su potencia. */
const OLD = /geforce (8|9)\d{3}|geforce (g|gt|gts|gtx)? ?[1-6]\d\dm?\b|geforce gt ?[67]\d\dm?|geforce (8|9)[1-3]0m|geforce mx1[1-3]0|quadro (fx|nvs|k?[1-6]\d\dm?\b)|nvs \d|radeon(\(tm\))? (hd|x\d|[r]?[5-8]\d{3}m?\b)|firepro/i

/** Gráficas que mueven la escena a toda resolución. Las demás empiezan un escalón más abajo y suben si les sobra. */
const STRONG = /nvidia|geforce|quadro|radeon(\(tm\))? (rx|pro)|\barc\b|apple|adreno \(tm\) (6[4-9]\d|[78]\d\d)|mali-g(7[6-9]|[67]\d\d)|immortalis|xclipse/i

const stored = () => {
  try {
    return Date.now() - Number(localStorage.getItem(KEY)) < DAY
  } catch {
    return false
  }
}

/** El equipo ya demostró que no puede con el 3D: durante un día no se vuelve a intentar. */
export function rememberLite() {
  try {
    localStorage.setItem(KEY, String(Date.now()))
  } catch { /* Sin permiso para guardar, se decide de nuevo en cada carga. */ }
}

/** Nombre de la gráfica, o null si no hay 3D por hardware. Se pregunta una sola vez. */
let asked: string | null | undefined
function graphics() {
  if (asked !== undefined) return asked
  asked = null
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true, powerPreference: 'high-performance' })
    if (gl) {
      const info = gl.getExtension('WEBGL_debug_renderer_info')
      asked = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
      // Los teléfonos permiten pocos contextos a la vez: este se devuelve enseguida.
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  } catch { /* Sin permiso para usar la gráfica: va la versión ligera. */ }
  return asked
}

/** Cierto si la gráfica es de gama media: integrada en el procesador, o de un teléfono corriente. */
export function modest() {
  const { hardwareConcurrency = 8, deviceMemory = 8 } = navigator as Navigator & { deviceMemory?: number }
  return hardwareConcurrency <= 4 || deviceMemory <= 4 || !STRONG.test(graphics() ?? '')
}

/** Por debajo de esto, en bytes por milisegundo (unos 2 Mb/s), el motor 3D le quitaría la conexión al video y la espera se haría eterna. */
const SLOW_LINE = 230
/** La velocidad se mide con lo que tardó en bajar este mismo programa. Si estaba guardado en el navegador, no hay nada que esperar. */
function slowLine() {
  const files = performance.getEntriesByType('resource') as PerformanceResourceTiming[]
  const program = files.filter((f) => f.transferSize > 5e4 && f.name.endsWith('.js')).sort((a, b) => b.transferSize - a.transferSize)[0]
  return !!program && program.transferSize / Math.max(1, program.responseEnd - program.responseStart) < SLOW_LINE
}

export function needsLite() {
  if (new URLSearchParams(window.location.search).has('ligera') || stored() || slowLine()) return true
  const { hardwareConcurrency = 8, deviceMemory = 8 } = navigator as Navigator & { deviceMemory?: number }
  if (hardwareConcurrency <= 2 || deviceMemory <= 2) return true
  const drawnBy = graphics()
  if (drawnBy === null || OLD.test(drawnBy)) return true
  // En un teléfono corriente la escena 3D arranca, pero se calienta y se traba: solo va en los que les sobra potencia.
  const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 760
  if (phone && (deviceMemory <= 4 || !STRONG.test(drawnBy))) return true
  // Firefox agrupa las gráficas bajo un nombre parecido («or similar»): ahí decide la fluidez real, no el nombre.
  return WEAK.test(/or similar/i.test(drawnBy) ? '' : drawnBy)
}
