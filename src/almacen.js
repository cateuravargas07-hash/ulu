'use strict';

const fs = require('node:fs');
const path = require('node:path');

const AJUSTES_BASE = Object.freeze({
  intervaloMin: 20, // regla 20-20-20
  descansoS: 20,
  sonido: true,
  iniciarConWindows: true,
  detectarInactividad: true,
  noMolestar: true, // esperar si hay pantalla completa, juego o llamada
  recordarParpadeo: true, // Ulu parpadea en la bandeja cada pocos minutos
  bienvenidaVista: false,
  tamano: 'movil', // 'movil' = ventana compacta junto a la bandeja
  sugerenciaOcultaHasta: '', // AAAA-MM-DD: no volver a sugerir intervalo hasta ese día
});

const INTERVALOS_MIN = [15, 20, 30, 45, 60];
const DESCANSOS_S = [20, 40, 60];
const TAMANOS = ['movil', 'completa'];
const BOOLEANOS = ['sonido', 'iniciarConWindows', 'detectarInactividad', 'noMolestar', 'recordarParpadeo', 'bienvenidaVista'];
const DIAS_GUARDADOS = 60;

// Sugerir un intervalo más largo si en la última semana se salta mucho.
const SUGERIR_MIN_DESCANSOS = 6;
const SUGERIR_PROPORCION = 0.4;
const DIAS_SIN_SUGERIR = 7;

function leerJson(ruta) {
  try {
    return JSON.parse(fs.readFileSync(ruta, 'utf8'));
  } catch {
    return null;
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
  for (const k of BOOLEANOS) {
    if (typeof parcial[k] === 'boolean') limpio[k] = parcial[k];
  }
  if (typeof parcial.sugerenciaOcultaHasta === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parcial.sugerenciaOcultaHasta)) {
    limpio.sugerenciaOcultaHasta = parcial.sugerenciaOcultaHasta;
  }
  return limpio;
}

/** AAAA-MM-DD en hora local. */
function fechaLocal(d) {
  return d.toLocaleDateString('sv');
}

function sumarDias(fecha, n) {
  const d = new Date(`${fecha}T12:00:00`);
  d.setDate(d.getDate() + n);
  return fechaLocal(d);
}

/** Acepta el formato viejo ({fecha, hechos, saltados}) y el nuevo ({dias: {...}}). */
function migrarStats(crudo) {
  if (crudo && typeof crudo.dias === 'object' && crudo.dias !== null) return { dias: { ...crudo.dias } };
  if (crudo && typeof crudo.fecha === 'string') {
    return { dias: { [crudo.fecha]: { hechos: crudo.hechos | 0, saltados: crudo.saltados | 0 } } };
  }
  return { dias: {} };
}

/** Los últimos `n` días, del más antiguo a hoy, con ceros donde no hay datos. */
function ultimosDias(dias, n, hoy) {
  const lista = [];
  for (let i = n - 1; i >= 0; i--) {
    const fecha = sumarDias(hoy, -i);
    const d = dias[fecha] ?? {};
    lista.push({ fecha, hechos: d.hechos | 0, saltados: d.saltados | 0 });
  }
  return lista;
}

/**
 * Si saltas muchos descansos, propone el siguiente intervalo más largo:
 * un aviso que siempre ignoras no ayuda a nadie.
 * @returns {{intervaloMin: number, saltados: number, total: number} | null}
 */
function sugerirIntervalo(semana, intervaloMin, ocultaHasta, hoy) {
  if (ocultaHasta && hoy <= ocultaHasta) return null;
  const hechos = semana.reduce((s, d) => s + d.hechos, 0);
  const saltados = semana.reduce((s, d) => s + d.saltados, 0);
  const total = hechos + saltados;
  if (total < SUGERIR_MIN_DESCANSOS || saltados / total < SUGERIR_PROPORCION) return null;
  const siguiente = INTERVALOS_MIN.find((m) => m > intervaloMin);
  return siguiente ? { intervaloMin: siguiente, saltados, total } : null;
}

/**
 * @param {string} carpeta
 * @param {{ahora?: () => Date}} [opciones] reloj inyectable para los tests
 */
function crearAlmacen(carpeta, { ahora = () => new Date() } = {}) {
  const rutaAjustes = path.join(carpeta, 'ajustes.json');
  const rutaStats = path.join(carpeta, 'estadisticas.json');
  let ajustes = { ...AJUSTES_BASE, ...sanear(leerJson(rutaAjustes) ?? {}) };
  const datos = migrarStats(leerJson(rutaStats));
  const hoy = () => fechaLocal(ahora());

  return {
    ajustes: () => ({ ...ajustes }),
    guardarAjustes(parcial) {
      ajustes = { ...ajustes, ...sanear(parcial) };
      escribirJson(rutaAjustes, ajustes);
      return { ...ajustes };
    },
    stats() {
      const semana = ultimosDias(datos.dias, 7, hoy());
      const deHoy = semana[semana.length - 1];
      return {
        hechos: deHoy.hechos,
        saltados: deHoy.saltados,
        semana,
        sugerencia: sugerirIntervalo(semana, ajustes.intervaloMin, ajustes.sugerenciaOcultaHasta, hoy()),
      };
    },
    contar(resultado) {
      if (resultado !== 'completado' && resultado !== 'saltado') return;
      const fecha = hoy();
      const d = datos.dias[fecha] ?? { hechos: 0, saltados: 0 };
      if (resultado === 'completado') d.hechos++;
      else d.saltados++;
      datos.dias[fecha] = d;
      const limite = sumarDias(fecha, -DIAS_GUARDADOS);
      for (const f of Object.keys(datos.dias)) if (f < limite) delete datos.dias[f];
      escribirJson(rutaStats, datos);
    },
    /** Fecha hasta la que no se vuelve a sugerir intervalo. */
    finPausaSugerencias: () => sumarDias(hoy(), DIAS_SIN_SUGERIR),
  };
}

module.exports = {
  crearAlmacen, sanear, migrarStats, ultimosDias, sugerirIntervalo, sumarDias,
  AJUSTES_BASE, INTERVALOS_MIN, DESCANSOS_S,
};
