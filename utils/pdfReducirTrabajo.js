// utils/pdfReducirTrabajo.js
// Reduce el PDF en un hilo aparte (Web Worker) para que la placa se siga moviendo con fluidez.
import { reducirPdf } from './pdfReducir';

self.onmessage = async ({ data }) => {
  try {
    self.postMessage({ listo: await reducirPdf(data, (paso, parte) => self.postMessage({ paso, parte })) });
  } catch (err) {
    self.postMessage({ danado: err.message || 'No se pudo leer el PDF.' });
  }
};
