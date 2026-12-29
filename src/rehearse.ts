/**
 * El navegador prepara cada degradado, sombra o desenfoque la primera vez que lo pinta, y eso detiene la página de 100 a 250 ms.
 * Aquí se pinta una copia de cada sección mientras la espera lo tapa todo, para que después ya estén listas.
 * Devuelve cómo retirar las copias.
 */
export function rehearsePaint() {
  const box = document.createElement('div')
  box.className = 'ensayo'
  box.ariaHidden = 'true'
  box.inert = true
  for (const section of document.querySelectorAll('main > section:not(:first-child)')) {
    const copy = section.cloneNode(true) as HTMLElement
    // Sin nombres repetidos, para no confundir a los enlaces ni a los formularios de verdad; las imágenes ya van por su cuenta.
    for (const el of [copy, ...copy.querySelectorAll('*')]) for (const name of ['id', 'name', 'for', 'data-stop', 'data-scenes']) el.removeAttribute(name)
    copy.querySelectorAll('img, dialog').forEach((el) => el.remove())
    const foot = copy.querySelector('.closing')
    box.append(copy)
    // El cierre queda por debajo de la pantalla: va aparte para que también se pinte.
    if (foot) box.append(foot)
  }
  // Los cristales desenfocan lo que tienen detrás, y dentro de una caja casi transparente el navegador se lo salta: van fuera.
  const glass = ['panel', 'tarjeta'].map((kind) => {
    const pane = document.createElement('i')
    pane.className = `ensayo-cristal ${kind}`
    return pane
  })
  document.body.append(box, ...glass)
  const clear = () => [box, ...glass].forEach((el) => el.remove())
  // Se retira todavía tapado, para no estorbar cuando el video arranca.
  const id = setTimeout(clear, 3000)
  return () => {
    clearTimeout(id)
    clear()
  }
}
