import * as THREE from 'three'

/** Mientras un objeto está oculto no se recalcula la posición de sus piezas: three.js lo haría en cada cuadro. */
export function sleepWhenHidden(group: THREE.Object3D) {
  group.updateMatrixWorld = function (force) {
    if (this.visible) THREE.Object3D.prototype.updateMatrixWorld.call(this, force)
  }
}
