'use strict';

const { nativeImage } = require('electron');

// Icono del búho dibujado por código: no hace falta ningún .png y sale nítido
// a 100 %, 150 % y 200 % porque se genera una representación por escala.

const COLORES = {
  activo: [0x5b, 0xb5, 0xd9],
  pausado: [0xa9, 0xb1, 0xbd],
  blanco: [0xff, 0xff, 0xff],
  pupila: [0x2f, 0x37, 0x46],
  pico: [0xf2, 0xb0, 0x45],
};

const dentroCirculo = (x, y, cx, cy, r) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;

function dentroTriangulo(x, y, [ax, ay], [bx, by], [cx, cy]) {
  const d1 = (x - bx) * (ay - by) - (ax - bx) * (y - by);
  const d2 = (x - cx) * (by - cy) - (bx - cx) * (y - cy);
  const d3 = (x - ax) * (cy - ay) - (cx - ax) * (y - ay);
  const neg = d1 < 0 || d2 < 0 || d3 < 0;
  const pos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(neg && pos);
}

/** Color del punto (x, y) en coordenadas 0..1, o null si es transparente. */
function colorEn(x, y, cuerpo, cerrados) {
  if (dentroTriangulo(x, y, [0.5, 0.63], [0.58, 0.63], [0.54, 0.74]) ||
      dentroTriangulo(x, y, [0.42, 0.63], [0.5, 0.63], [0.46, 0.74])) return COLORES.pico;
  for (const cx of [0.33, 0.67]) {
    if (cerrados) {
      // Párpado: una raya oscura donde estaba el ojo.
      if (Math.abs(y - 0.52) <= 0.05 && Math.abs(x - cx) <= 0.14) return COLORES.pupila;
      continue;
    }
    if (dentroCirculo(x, y, cx, 0.5, 0.08)) return COLORES.pupila;
    if (dentroCirculo(x, y, cx, 0.5, 0.16)) return COLORES.blanco;
  }
  if (dentroCirculo(x, y, 0.5, 0.56, 0.43)) return cuerpo;
  if (dentroTriangulo(x, y, [0.1, 0.06], [0.42, 0.2], [0.14, 0.42]) ||
      dentroTriangulo(x, y, [0.9, 0.06], [0.58, 0.2], [0.86, 0.42])) return cuerpo;
  return null;
}

/** Mapa de bits BGRA premultiplicado con suavizado 4x4. */
function pintar(tam, cuerpo, cerrados) {
  const buf = Buffer.alloc(tam * tam * 4);
  const N = 4;
  for (let py = 0; py < tam; py++) {
    for (let px = 0; px < tam; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < N; sy++) {
        for (let sx = 0; sx < N; sx++) {
          const c = colorEn((px + (sx + 0.5) / N) / tam, (py + (sy + 0.5) / N) / tam, cuerpo, cerrados);
          if (!c) continue;
          r += c[0]; g += c[1]; b += c[2]; a++;
        }
      }
      const i = (py * tam + px) * 4;
      const total = N * N;
      buf[i] = Math.round(b / total);
      buf[i + 1] = Math.round(g / total);
      buf[i + 2] = Math.round(r / total);
      buf[i + 3] = Math.round((a / total) * 255);
    }
  }
  return buf;
}

const cache = new Map();

/**
 * @param {'activo'|'pausado'} estado
 * @param {number} base tamaño lógico en px
 * @param {boolean} cerrados ojos cerrados (fotograma del parpadeo)
 */
function crearIcono(estado = 'activo', base = 16, cerrados = false) {
  const clave = `${estado}-${base}-${cerrados}`;
  if (cache.has(clave)) return cache.get(clave);
  const img = nativeImage.createEmpty();
  for (const escala of [1, 1.25, 1.5, 2]) {
    const tam = Math.round(base * escala);
    img.addRepresentation({ scaleFactor: escala, width: tam, height: tam, buffer: pintar(tam, COLORES[estado], cerrados) });
  }
  cache.set(clave, img);
  return img;
}

module.exports = { crearIcono };
