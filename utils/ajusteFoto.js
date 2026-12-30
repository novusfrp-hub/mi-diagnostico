// utils/ajusteFoto.js
// Calcula cómo colocar una foto sobre el plano a partir de puntos iguales marcados en los dos.
// pares: [{ foto: {x, y}, plano: {x, y} }]. Devuelve { matriz: [a, b, c, d, e, f] } como la de SVG, o { aviso }.

const DEFORMACION_MAXIMA = 1.35; // una foto de frente casi no se estira más en un sentido que en otro

/** Con dos puntos: mover, girar y escalar por igual. La foto puede ir volteada. */
function semejanza(pares, volteada) {
  const [p, q] = pares;
  const s = volteada ? -1 : 1;
  const fx = (q.foto.x - p.foto.x) * s;
  const fy = q.foto.y - p.foto.y;
  const gx = q.plano.x - p.plano.x;
  const gy = q.plano.y - p.plano.y;
  const n = fx * fx + fy * fy;
  if (n < 1 || gx * gx + gy * gy < 1) return null;
  const c = (gx * fx + gy * fy) / n;
  const t = (gy * fx - gx * fy) / n;
  const [a, b, cc, d] = [c * s, t * s, -t, c];
  return [a, b, cc, d, p.plano.x - a * p.foto.x - cc * p.foto.y, p.plano.y - b * p.foto.x - d * p.foto.y];
}

/** Con tres o más: además corrige una inclinación ligera. Mínimos cuadrados. */
function afin(pares) {
  const n = pares.length;
  const media = (lado, eje) => pares.reduce((s, p) => s + p[lado][eje], 0) / n;
  const mx = media('foto', 'x'), my = media('foto', 'y'), mu = media('plano', 'x'), mv = media('plano', 'y');
  let xx = 0, xy = 0, yy = 0, xu = 0, yu = 0, xv = 0, yv = 0;
  pares.forEach(({ foto, plano }) => {
    const x = foto.x - mx, y = foto.y - my, u = plano.x - mu, v = plano.y - mv;
    xx += x * x; xy += x * y; yy += y * y;
    xu += x * u; yu += y * u; xv += x * v; yv += y * v;
  });
  const det = xx * yy - xy * xy;
  if (det < (xx + yy) ** 2 * 0.005) return null; // casi en línea: no dicen nada del otro sentido
  const a = (xu * yy - yu * xy) / det, c = (yu * xx - xu * xy) / det;
  const b = (xv * yy - yv * xy) / det, d = (yv * xx - xv * xy) / det;
  return [a, b, c, d, mu - a * mx - c * my, mv - b * mx - d * my];
}

function deformacion([a, b, c, d]) {
  const suma = a * a + b * b + c * c + d * d;
  const det = Math.abs(a * d - b * c);
  const raiz = Math.sqrt(Math.max(0, suma * suma - 4 * det * det));
  return Math.sqrt((suma + raiz) / Math.max(1e-12, suma - raiz));
}

export const aplicarMatriz = ([a, b, c, d, e, f], { x, y }) => ({ x: a * x + c * y + e, y: b * x + d * y + f });

export function calcularAjuste(pares, volteada = false) {
  if (pares.length < 2) return { matriz: null };
  if (pares.length === 2) {
    const matriz = semejanza(pares, volteada);
    return matriz ? { matriz } : { matriz: null, aviso: 'Los dos puntos están en el mismo sitio. Márcalos lejos uno del otro.' };
  }
  const matriz = afin(pares);
  if (!matriz) return { matriz: null, aviso: 'Los puntos están casi en línea. Marca uno hacia otro lado de la placa.' };
  if (deformacion(matriz) > DEFORMACION_MAXIMA) {
    return { matriz: null, aviso: 'Los puntos no coinciden entre la foto y el plano, o la foto está muy inclinada. Revisa cada par.' };
  }
  return { matriz };
}
