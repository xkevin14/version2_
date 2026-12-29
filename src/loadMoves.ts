type Moves = typeof import('./moves')
let file: Promise<Moves> | undefined

/** Baja las animaciones de la versión 3D y, cuando están, llama a `use`. Devuelve cómo deshacer lo que `use` haya puesto. */
export function loadMoves(use?: (moves: Moves) => (() => void) | void) {
  let undo: (() => void) | void
  let gone = false
  file ??= import('./moves')
  // Si no bajan, la página se lee igual, sin esos movimientos.
  file.then((moves) => {
    if (!gone) undo = use?.(moves)
  }).catch((error) => console.warn(error))
  return () => {
    gone = true
    undo?.()
  }
}
