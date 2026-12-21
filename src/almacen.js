'use strict';

const fs = require('node:fs');
const path = require('node:path');

const AJUSTES_BASE = Object.freeze({
  intervaloMin: 20, // regla 20-20-20
  descansoS: 20,
  sonido: true,
  iniciarConWindows: true,
  detectarInactividad: true,
  bienvenidaVista: false,
  tamano: 'movil',
});

const INTERVALOS_MIN = [15, 20, 30, 45, 60];
const DESCANSOS_S = [20, 40, 60];
const TAMANOS = ['movil', 'completa'];

function leerJson(ruta, base) {
  try {
    return { ...base, ...JSON.parse(fs.readFileSync(ruta, 'utf8')) };
  } catch {
    return { ...base };
  }
}

/** Escribe en un temporal y renombra para no dejar el JSON a medias. */
function escribirJson(ruta, datos) {
  fs.mkdirSync(path.dirname(ruta), { recursive: true });
  const tmp = `${ruta}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(datos, null, 2));
  fs.renameSync(tmp, ruta);
}

/** Solo deja pasar claves conocidas con valores válidos. */
function sanear(parcial) {
  const limpio = {};
  if (INTERVALOS_MIN.includes(parcial.intervaloMin)) limpio.intervaloMin = parcial.intervaloMin;
  if (DESCANSOS_S.includes(parcial.descansoS)) limpio.descansoS = parcial.descansoS;
  if (TAMANOS.includes(parcial.tamano)) limpio.tamano = parcial.tamano;
  for (const k of ['sonido', 'iniciarConWindows', 'detectarInactividad', 'bienvenidaVista']) {
    if (typeof parcial[k] === 'boolean') limpio[k] = parcial[k];
  }
  return limpio;
}

function hoy() {
  return new Date().toLocaleDateString('sv'); // AAAA-MM-DD en hora local
}

function crearAlmacen(carpeta) {
  const rutaAjustes = path.join(carpeta, 'ajustes.json');
  const rutaStats = path.join(carpeta, 'estadisticas.json');
  let ajustes = leerJson(rutaAjustes, AJUSTES_BASE);
  let stats = leerJson(rutaStats, { fecha: hoy(), hechos: 0, saltados: 0 });

  const statsDeHoy = () => {
    if (stats.fecha !== hoy()) stats = { fecha: hoy(), hechos: 0, saltados: 0 };
    return stats;
  };

  return {
    ajustes: () => ({ ...ajustes }),
    guardarAjustes(parcial) {
      ajustes = { ...ajustes, ...sanear(parcial) };
      escribirJson(rutaAjustes, ajustes);
      return { ...ajustes };
    },
    stats: () => ({ ...statsDeHoy() }),
    contar(resultado) {
      const s = statsDeHoy();
      if (resultado === 'completado') s.hechos++;
      else if (resultado === 'saltado') s.saltados++;
      escribirJson(rutaStats, s);
    },
  };
}

module.exports = { crearAlmacen, sanear, AJUSTES_BASE, INTERVALOS_MIN, DESCANSOS_S };
