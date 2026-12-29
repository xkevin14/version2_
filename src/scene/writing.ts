import * as THREE from 'three'

export const PAGE = { w: 2.745, h: 3.84, x: -0.2, fold: 0.5 }
/** La hoja escrita. Los dos renglones resaltados son los que señalan las notas. */
export async function writing(accent: string) {
  const draw = (g: CanvasRenderingContext2D) => {
    const [w, h] = [1536, 2149]
    const u = w / PAGE.w
    g.fillStyle = '#f6eedc'
    g.fillRect(0, 0, w, h)
    // El papel guardado amarillea por los bordes.
    for (const [x0, y0, x1, y1] of [[0, 0, 260, 0], [w, 0, w - 260, 0], [0, 0, 0, 300], [0, h, 0, h - 300]]) {
      const edge = g.createLinearGradient(x0, y0, x1, y1)
      edge.addColorStop(0, 'rgba(176,132,70,0.2)')
      edge.addColorStop(1, 'rgba(176,132,70,0)')
      g.fillStyle = edge
      g.fillRect(0, 0, w, h)
    }
    const mark = (x: number, y: number, wide: number) => {
      g.fillStyle = accent
      g.globalAlpha = 0.55
      g.fillRect(x, y - 46, wide, 64)
      g.globalAlpha = 1
    }
    g.fillStyle = '#2a2016'
    g.font = "96px Marcellus, serif"
    g.fillText('Contrato de', 180, 220)
    g.fillText('arrendamiento', 180, 320)
    g.fillStyle = '#a06f1f'
    g.fillRect(180, 362, 190, 6)
    const text = [
      ['Primera. Objeto', 'El arrendador entrega en arrendamiento el inmueble', 'descrito en el anexo, en condiciones de uso.'],
      ['Segunda. Renta', 'La renta mensual se pagará por adelantado, dentro', 'de los cinco primeros días de cada mes.'],
      ['Tercera. Garantía', 'El arrendatario constituye un depósito de dos rentas,', 'que se devolverá al término del contrato.'],
      ['Cuarta. Conservación', 'Las reparaciones necesarias corresponden al arrendador;', 'las derivadas del uso ordinario, al arrendatario.'],
      ['Quinta. Rescisión', 'El incumplimiento faculta a la', 'otra parte para dar fin al contrato.'],
    ]
    // Plazo: a la altura de su nota (0.72, 1.12).
    const term = (PAGE.h / 2 - 1.12) * u
    mark(740, term, 660)
    g.fillStyle = '#2a2016'
    g.font = "600 46px 'Hanken Grotesk Variable', sans-serif"
    g.fillText('Plazo de vigencia: doce meses', 760, term)
    const last = (PAGE.h / 2 + 1.28) * u
    const [first, step] = [term + 130, (last - term - 130) / 4]
    text.forEach(([title, ...lines], i) => {
      const y = first + i * step
      if (i === 4) mark(162, y, 420)
      g.fillStyle = '#2a2016'
      g.font = "600 46px 'Hanken Grotesk Variable', sans-serif"
      g.fillText(title, 180, y)
      g.fillStyle = '#3a3024'
      g.font = "400 43px 'Hanken Grotesk Variable', sans-serif"
      lines.forEach((l, n) => g.fillText(l, 180, y + 68 + n * 60))
    })
    g.fillStyle = '#2a2016'
    g.fillRect(180, h - 130, 420, 3)
  }
  const c = Object.assign(document.createElement('canvas'), { width: 1536, height: 2149 })
  // Se espera a las letras y se dibuja una sola vez: al rehacer la textura ya subida, algunas gráficas dejaban la hoja oscura o negra.
  const letters = Promise.all(["96px Marcellus", "400 43px 'Hanken Grotesk Variable'", "600 46px 'Hanken Grotesk Variable'"].map((f) => document.fonts.load(f)))
  await Promise.race([letters, new Promise((r) => setTimeout(r, 2500))]).catch(() => {})
  draw(c.getContext('2d')!)
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 16
  return map
}
