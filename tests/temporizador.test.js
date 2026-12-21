'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Temporizador } = require('../src/temporizador');
const { sanear } = require('../src/almacen');

function reloj() {
  let t = 1_000_000;
  return { ahora: () => t, avanzar: (ms) => { t += ms; } };
}

test('cuenta atrás y vence al llegar a cero', () => {
  const r = reloj();
  const tmp = new Temporizador(60_000, r.ahora);
  r.avanzar(30_000);
  assert.equal(tmp.restante(), 30_000);
  assert.equal(tmp.progreso(), 0.5);
  assert.equal(tmp.vencido(), false);
  r.avanzar(40_000);
  assert.equal(tmp.restante(), 0);
  assert.equal(tmp.vencido(), true);
});

test('la pausa congela el tiempo y reanudar lo respeta', () => {
  const r = reloj();
  const tmp = new Temporizador(60_000, r.ahora);
  r.avanzar(10_000);
  tmp.pausar();
  r.avanzar(500_000);
  assert.equal(tmp.restante(), 50_000);
  assert.equal(tmp.vencido(), false);
  tmp.reanudar();
  r.avanzar(20_000);
  assert.equal(tmp.restante(), 30_000);
});

test('posponer más que el intervalo no da progreso negativo', () => {
  const r = reloj();
  const tmp = new Temporizador(60_000, r.ahora);
  tmp.reiniciar(120_000);
  assert.equal(tmp.progreso(), 0);
});

test('reiniciar en pausa deja la pausa con el tiempo nuevo', () => {
  const r = reloj();
  const tmp = new Temporizador(60_000, r.ahora);
  tmp.pausar();
  tmp.reiniciar();
  r.avanzar(99_000);
  assert.equal(tmp.restante(), 60_000);
});

test('sanear descarta valores no permitidos', () => {
  assert.deepEqual(sanear({ intervaloMin: 7, descansoS: 40, sonido: 'si', extra: 1 }), { descansoS: 40 });
  assert.deepEqual(sanear({ intervaloMin: 30, sonido: false }), { intervaloMin: 30, sonido: false });
  assert.deepEqual(sanear({ tamano: 'completa' }), { tamano: 'completa' });
  assert.deepEqual(sanear({ tamano: 'gigante' }), {});
});
