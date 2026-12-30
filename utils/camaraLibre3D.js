import * as THREE from 'three';

const EJE_Y = new THREE.Vector3(0, 1, 0);

// Posición de cámara para mirar una cara. (x, y, z) es la que se usaría en la Cara A; en la B
// se devuelve la equivalente por detrás, para que ambas se vean y se arrastren igual.
// ladoB: -1 si la Cara B se ve girada como una página, 1 si no.
export const posicionPorCara = (enB, ladoB, x, y, z) => (
  enB ? new THREE.Vector3(x * ladoB, -y, -z * ladoB) : new THREE.Vector3(x, y, z)
);

// OrbitControls calcula su eje vertical una sola vez, al crearse: hay que rehacerlo si cambia
export const ponerArriba = (camera, controls, signo) => {
  camera.up.set(0, signo, 0);
  controls._quat.setFromUnitVectors(camera.up, EJE_Y);
  controls._quatInverse.copy(controls._quat).invert();
};

// Orientación de una cámara que mira de `posicion` a `objetivo`
export const orientacionDesde = (posicion, objetivo, signo) => (
  new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().lookAt(posicion, objetivo, new THREE.Vector3(0, signo, 0))
  )
);

// OrbitControls se detiene al mirar la placa de frente, por encima o por debajo. Aquí, al pasar
// ese punto, se invierte el eje vertical y el arrastre continúa sin salto en la imagen.
export const permitirGiroCompleto = (camera, controls) => {
  const girarOriginal = controls._rotateUp.bind(controls);
  const horizontal = new THREE.Vector3();
  controls._rotateUp = (angulo) => {
    horizontal.copy(camera.position).sub(controls.target);
    const signo = camera.up.y;
    const radio = horizontal.length();
    const destino = Math.acos(THREE.MathUtils.clamp((horizontal.y * signo) / radio, -1, 1)) - angulo;
    horizontal.y = 0;
    if ((destino >= 0 && destino <= Math.PI) || horizontal.lengthSq() === 0) {
      girarOriginal(angulo);
      return;
    }
    horizontal.normalize();
    camera.position.copy(controls.target).addScaledVector(horizontal, radio * Math.sin(destino));
    camera.position.y += radio * Math.cos(destino) * signo;
    ponerArriba(camera, controls, -signo);
  };
};
