'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { interpretar } = require('../src/ocupado');
const { crearAlmacen, migrarStats, ultimosDias, sugerirIntervalo, sanear } = require('../src/almacen');
const Buho = require('../src/renderer/buho');

const carpetaTemporal = () => fs.mkdtempSync(path.join(os.tmpdir(), 'vista-test-'));
const dia = (fecha, hechos, saltados) => ({ fecha, hechos, saltados });

// ---------- No molestar ----------

test('ocupado: pantalla completa, juego, presentación y micrófono', () => {
  assert.deepEqual(interpretar('{"estado":5,"micro":false}'), { ocupado: false, motivo: null });
  assert.deepEqual(interpretar('{"estado":2,"micro":false}'), { ocupado: true, motivo: 'pantalla completa' });
  assert.deepEqual(interpretar('{"estado":3,"micro":false}'), { ocupado: true, motivo: 'un juego' });
  assert.deepEqual(interpretar('{"estado":4,"micro":false}'), { ocupado: true, motivo: 'una presentación' });
  assert.deepEqual(interpretar('{"estado":5,"micro":true}'), { ocupado: true, motivo: 'una llamada' });
});

test('ocupado: una salida rara cuenta como libre (mejor avisar que no avisar nunca)', () => {
  assert.equal(interpretar('').ocupado, false);
  assert.equal(interpretar('Add-Type : error').ocupado, false);
  assert.equal(interpretar('null').ocupado, false);
});

// ---------- Historial ----------

test('migra las estadísticas del formato de un solo día', () => {
  assert.deepEqual(migrarStats({ fecha: '2026-12-20', hechos: 4, saltados: 1 }),
    { dias: { '2026-12-20': { hechos: 4, saltados: 1 } } });
  assert.deepEqual(migrarStats(null), { dias: {} });
});

test('últimos días rellena huecos con ceros y cruza meses', () => {
  const lista = ultimosDias({ '2026-11-30': { hechos: 2, saltados: 1 } }, 3, '2026-12-01');
  assert.deepEqual(lista, [dia('2026-11-29', 0, 0), dia('2026-11-30', 2, 1), dia('2026-12-01', 0, 0)]);
});

test('el almacén cuenta por día, guarda la semana y sobrevive a reiniciar', () => {
  const carpeta = carpetaTemporal();
  let ahora = new Date('2026-12-20T10:00:00');
  const reloj = { ahora: () => ahora };
  const a = crearAlmacen(carpeta, reloj);
  a.contar('completado');
  a.contar('saltado');
  ahora = new Date('2026-12-21T10:00:00');
  a.contar('completado');
  a.contar('cualquier-cosa'); // ignorado

  const b = crearAlmacen(carpeta, reloj);
  const s = b.stats();
  assert.equal(s.hechos, 1);
  assert.equal(s.saltados, 0);
  assert.equal(s.semana.length, 7);
  assert.deepEqual(s.semana.at(-2), dia('2026-12-20', 1, 1));
});

// ---------- Sugerencia de intervalo ----------

test('sugiere un intervalo más largo si saltas mucho', () => {
  const semana = [dia('a', 3, 3), dia('b', 1, 2)]; // 5 de 9 saltados
  assert.deepEqual(sugerirIntervalo(semana, 20, '', '2026-12-21'), { intervaloMin: 30, saltados: 5, total: 9 });
});

test('no sugiere con pocos datos, pocos saltos, ya en 1 h o si se pospuso', () => {
  assert.equal(sugerirIntervalo([dia('a', 1, 3)], 20, '', '2026-12-21'), null); // solo 4
  assert.equal(sugerirIntervalo([dia('a', 8, 2)], 20, '', '2026-12-21'), null); // 20 %
  assert.equal(sugerirIntervalo([dia('a', 2, 8)], 60, '', '2026-12-21'), null); // no hay más
  assert.equal(sugerirIntervalo([dia('a', 2, 8)], 20, '2026-12-28', '2026-12-21'), null);
  assert.ok(sugerirIntervalo([dia('a', 2, 8)], 20, '2026-12-20', '2026-12-21'));
});

test('sanear acepta los ajustes nuevos y rechaza fechas mal formadas', () => {
  assert.deepEqual(sanear({ noMolestar: false, recordarParpadeo: true }), { noMolestar: false, recordarParpadeo: true });
  assert.deepEqual(sanear({ sugerenciaOcultaHasta: '2026-12-28' }), { sugerenciaOcultaHasta: '2026-12-28' });
  assert.deepEqual(sanear({ sugerenciaOcultaHasta: 'mañana' }), {});
});

// ---------- Color del búho ----------

test('el búho es azul con tiempo de sobra y coral cuando toca descansar', () => {
  assert.equal(Buho.color(0), '#5bb5d9');
  assert.equal(Buho.color(0.6), '#5bb5d9');
  assert.equal(Buho.color(1), '#ef7f6a');
  assert.notEqual(Buho.color(0.85), Buho.color(0.6)); // en el último tramo cambia
  assert.equal(Buho.color(5), Buho.color(1)); // fuera de rango no rompe
});

test('el SVG del búho se genera en todas sus variantes', () => {
  for (const o of [{ progreso: 0.3, color: Buho.color(0.3) }, { rayas: ['#fff', '#000'] }, { ojos: 'cerrados' }, { ojos: 'mirando', progreso: 1 }]) {
    const svg = Buho.svg(o);
    assert.match(svg, /^\s*<svg[\s\S]*<\/svg>$/);
    assert.doesNotMatch(svg, /undefined|NaN/);
  }
  assert.match(Buho.svg({}), /#E3F3FA/); // cuerpo vacío en azul claro, no gris
  for (const nombre of ['ojo', 'gafas', 'taza', 'luna', 'noMolestar', 'parpadeo', 'semana', 'ausente', 'candado']) assert.match(Buho.icono(nombre), /<svg/);
});

// ---------- Cambio de nombre a Ulu ----------

const { migrarDatosAntiguos, CARPETA_ANTIGUA } = require('../src/migracion');

test('migración: copia ajustes y estadísticas de «Descansa la Vista» sin tocar la carpeta vieja', () => {
  const appData = carpetaTemporal();
  const vieja = path.join(appData, CARPETA_ANTIGUA);
  fs.mkdirSync(vieja);
  fs.writeFileSync(path.join(vieja, 'ajustes.json'), '{"intervaloMin":30}');
  fs.writeFileSync(path.join(vieja, 'estadisticas.json'), '{"dias":{}}');

  const nueva = path.join(appData, 'Ulu');
  assert.deepEqual(migrarDatosAntiguos(nueva), ['ajustes.json', 'estadisticas.json']);
  assert.equal(fs.readFileSync(path.join(nueva, 'ajustes.json'), 'utf8'), '{"intervaloMin":30}');
  assert.ok(fs.existsSync(path.join(vieja, 'ajustes.json'))); // la vieja sigue ahí
  assert.equal(crearAlmacen(nueva).ajustes().intervaloMin, 30); // y Ulu la usa
});

test('migración: nunca pisa datos que Ulu ya tenga, y sin carpeta vieja no hace nada', () => {
  const appData = carpetaTemporal();
  const vieja = path.join(appData, CARPETA_ANTIGUA);
  const nueva = path.join(appData, 'Ulu');
  assert.deepEqual(migrarDatosAntiguos(nueva), []);
  fs.mkdirSync(vieja);
  fs.writeFileSync(path.join(vieja, 'ajustes.json'), '{"intervaloMin":30}');
  fs.mkdirSync(nueva);
  fs.writeFileSync(path.join(nueva, 'ajustes.json'), '{"intervaloMin":45}');
  assert.deepEqual(migrarDatosAntiguos(nueva), []);
  assert.equal(fs.readFileSync(path.join(nueva, 'ajustes.json'), 'utf8'), '{"intervaloMin":45}');
});
