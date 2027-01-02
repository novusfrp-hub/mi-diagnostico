// utils/bateriaFpc.js
// A cada modelo se le prepara un conector de batería en blanco para la pestaña "FPC Batería".
// Mientras nadie lo mida ni lo cambie no es un dato del equipo, y Board View no debe ofrecerlo.

import { hayMedicion } from './estadoMedicion';

// Nombres con los que se creó ese conector en blanco, ahora y en versiones anteriores
const EN_BLANCO = [
  'VBAT,GND,BOARD_ID,CHG_THERM,I2C_SDA,I2C_SCL,USB_THERM,BATT_ISENSE,JACK_DET,NC',
  'VBAT,GND,BATT_ID,BATT_NTC,I2C_SDA,I2C_SCL,BATT_THERM,CELL_BAL,BATT_DET,NC',
  'VBAT,GND,BATT_SWI,BATT_NTC,I2C_SDA,I2C_SCL',
  'PP_BATT_VCC,GND,BATT_SWI,BATT_NTC,I2C_SDA,I2C_SCL',
  'VBAT,GND,TH,ID,VBAT,GND,NC,NC'
];
const SIN_NOMBRES = new Set(['', 'VBAT', 'GND']);

/** true si el conector de batería tiene mediciones, fotos o pines propios. */
export function bateriaEnUso(bateria) {
  const pines = Array.isArray(bateria?.pines) ? bateria.pines : [];
  if (!pines.length) return false;
  if (bateria.imgPlaca || bateria.imgEsquema) return true;
  if (pines.some((p) => Object.keys(p).some((k) => k.startsWith('valor') && hayMedicion(p[k])))) return true;
  const nombres = pines.map((p) => String(p.nombre || '').trim());
  return !EN_BLANCO.includes(nombres.join(',')) && !nombres.every((n) => SIN_NOMBRES.has(n));
}
