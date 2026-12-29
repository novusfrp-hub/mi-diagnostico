#!/usr/bin/env node
// Busca señales de estilo fuera de la guía. Solo lee archivos; nunca los modifica.
// Uso: node revisar-estilo.mjs [--todo] archivo1 [archivo2 ...]
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const todo = args.includes('--todo');
const archivos = args.filter((a) => a !== '--todo');
if (!archivos.length) {
  console.error('Uso: node revisar-estilo.mjs [--todo] archivo1 [archivo2 ...]');
  process.exit(2);
}

const raiz = join(dirname(fileURLToPath(import.meta.url)), '../../../..');
const hexes = (s) => (s.match(/#[0-9a-f]{6}\b/gi) || []).map((h) => h.toLowerCase());
const leer = (ruta) => { try { return readFileSync(ruta, 'utf8'); } catch { return ''; } };
// La paleta sale de la guía y del tema de redes, para no mantener otra lista.
const paleta = new Set([
  ...hexes(leer(join(raiz, '.claude/skills/estilo-boardview/SKILL.md'))),
  ...hexes(leer(join(raiz, 'utils/lineColorTheme.js'))),
  '#2a313e', '#1a2232', '#3b82f6'
]);
const TAMANOS = new Set([11, 12, 13, 16, 20]);

const REGLAS = [
  ['Degradado', (l) => /(linear|radial|conic)-gradient\(/.test(l)],
  ['Brillo de color', (l) => /(boxShadow|box-shadow|textShadow|text-shadow)/.test(l) && /(?<!0 )\b0 0 [1-9]\d*px/.test(l)],
  ['Filtro o vidrio borroso', (l) => /drop-shadow\(|backdropFilter|backdrop-filter|feGaussianBlur|(?<!\.)\bblur\(/.test(l)],
  ['Color neón', (l) => /#00ffff|#0ff\b|rgba?\(0,\s*255,\s*255/i.test(l)],
  ['Emoji o símbolo como icono', (l) => /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{23E9}-\u{23FA}\u{25B6}\u{25C0}\u{229E}\u{21C4}\u{2B50}]/u.test(l)],
  ['Tamaño de letra fuera de escala', (l) => [...l.matchAll(/fontSize: ['"]([\d.]+)(rem|px)['"]/g)]
    .some(([, n, u]) => !TAMANOS.has(Math.round(n * (u === 'rem' ? 16 : 1) * 10) / 10))],
  ['Color fuera de la paleta', (l) => hexes(l).some((h) => h !== '#ffffff' && !paleta.has(h))],
  ['Gris de GND usado como texto o borde', (l) => /(\bcolor|border\w*): [^,]*#4b5563/i.test(l)]
];

// Quita comentarios conservando el número de líneas.
const sinComentarios = (s) => s
  .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
  .replace(/^[ \t]*\/\/.*$/gm, '');

let fallosLectura = 0;
for (const archivo of archivos) {
  let fuente;
  try { fuente = readFileSync(archivo, 'utf8'); } catch (e) {
    console.error(`No se pudo leer ${archivo}: ${e.message}`);
    fallosLectura += 1;
    continue;
  }
  const lineas = sinComentarios(fuente).split('\n');
  const grupos = REGLAS.map(([nombre, prueba]) => [nombre, lineas.flatMap((l, i) => (prueba(l) ? [i + 1] : []))])
    .filter(([, hits]) => hits.length);
  const total = grupos.reduce((n, [, hits]) => n + hits.length, 0);
  console.log(`\n${archivo}: ${total ? `${total} avisos` : 'sin avisos'}`);
  for (const [nombre, hits] of grupos) {
    const lista = todo ? hits : hits.slice(0, 8);
    console.log(`  ${nombre} (${hits.length}): ${lista.join(', ')}${hits.length > lista.length ? ', ...' : ''}`);
  }
}
console.log('\nLos avisos son sospechas para revisar. La distribución y el uso se comprueban en pantalla.');
process.exit(fallosLectura ? 1 : 0);
