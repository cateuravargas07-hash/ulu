'use strict';

const $ = (sel) => document.querySelector(sel);
const parametros = new URLSearchParams(location.search);
const DURACION_MS = (Number(parametros.get('s')) || 20) * 1000;
const SONIDO = parametros.get('sonido') === '1';
const PREPARACION_MS = 5000; // tiempo para llegar a la ventana antes de contar
const CIERRE_AUTOMATICO_MS = 5000;

const CONSEJOS = [
  'Algo a más de 6 metros: una ventana o el fondo de la habitación.',
  'Parpadea despacio unas cuantas veces.',
  'Relaja los hombros y respira hondo.',
  'Si hay una ventana, busca el punto más lejano.',
];

let fase = 'preparar'; // preparar → descanso → fin
let saliendo = false;

if (parametros.get('tamano') === 'completa') document.body.classList.add('completa');

/** Campanita suave hecha con notas senoidales. */
function ding(notas) {
  if (!SONIDO) return;
  const ctx = new AudioContext();
  notas.forEach((frecuencia, i) => {
    const osc = ctx.createOscillator();
    const vol = ctx.createGain();
    const t = ctx.currentTime + i * 0.16;
    osc.type = 'sine';
    osc.frequency.value = frecuencia;
    vol.gain.setValueAtTime(0, t);
    vol.gain.linearRampToValueAtTime(0.18, t + 0.02);
    vol.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    osc.connect(vol).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 1);
  });
  setTimeout(() => ctx.close(), 1600);
}

function salir(resultado) {
  if (saliendo) return;
  saliendo = true;
  $('#tarjeta').classList.add('saliendo');
  setTimeout(() => vista.terminarDescanso(resultado), 280);
}

function cambiarConsejo(texto) {
  const p = $('#consejo');
  p.classList.add('cambiando');
  setTimeout(() => {
    p.textContent = texto;
    p.classList.remove('cambiando');
  }, 300);
}

/**
 * Cuenta atrás por fotogramas ligada a una fase: si la fase cambia
 * (saltar, terminar antes...) deja de avanzar sola.
 */
function cuentaAtras(nombreFase, duracionMs, alAvanzar, alAcabar) {
  const inicio = performance.now();
  const cuadro = (ahora) => {
    if (fase !== nombreFase) return;
    const pasado = Math.min(duracionMs, ahora - inicio);
    alAvanzar(pasado / duracionMs, pasado);
    $('#progreso').style.width = `${(pasado / duracionMs) * 100}%`;
    $('#segundos').textContent = Math.ceil((duracionMs - pasado) / 1000);
    if (pasado >= duracionMs) alAcabar();
    else requestAnimationFrame(cuadro);
  };
  requestAnimationFrame(cuadro);
}

function preparar() {
  fase = 'preparar';
  $('#icono').innerHTML = Buho.icono('gafas');
  $('#titulo').textContent = 'Prepárate';
  $('#consejo').textContent = 'Ve hacia una ventana o busca algo lejano.';
  $('#escena').innerHTML = Buho.svg({ progreso: 1, color: Buho.color(1) });
  $('#barra').classList.add('preparando');
  $('#sufijo').hidden = true;
  ding([523.25]);
  cuentaAtras('preparar', PREPARACION_MS, () => {}, empezar);
}

function empezar() {
  fase = 'descanso';
  $('#icono').innerHTML = Buho.icono('ojo');
  $('#titulo').textContent = 'Mira algo lejos';
  cambiarConsejo(CONSEJOS[0]);
  $('#escena').innerHTML = Buho.svg({ progreso: 1, ojos: 'mirando', color: Buho.color(1) });
  $('#barra').classList.remove('preparando');
  $('#prefijo').hidden = true;
  $('#sufijo').hidden = false;
  // Con sonido no hace falta mirar la cuenta: se esconde para no tentar.
  document.body.classList.toggle('sin-mirar', SONIDO);
  $('#aviso-sonido').hidden = !SONIDO;
  ding([659.25, 987.77]);

  let consejo = 0;
  cuentaAtras('descanso', DURACION_MS, (p, pasado) => {
    // El búho se "vacía" y vuelve al azul: los ojos se van recuperando.
    Buho.ponerNivel($('#escena'), 1 - p, Buho.color(1 - p));
    if (SONIDO) return; // consejos fijos: un texto que cambia invita a mirar
    const toca = Math.floor(pasado / 7000) % CONSEJOS.length;
    if (toca !== consejo) {
      consejo = toca;
      cambiarConsejo(CONSEJOS[consejo]);
    }
  }, terminar);
}

function terminar() {
  fase = 'fin';
  document.body.classList.remove('sin-mirar');
  ding([659.25, 783.99, 1046.5]); // tres notas: más fácil de reconocer sin mirar
  $('#icono').innerHTML = Buho.icono('luna');
  $('#titulo').textContent = '¡Ojos como nuevos!';
  cambiarConsejo('Buen trabajo. Te vuelvo a avisar en un rato.');
  $('#escena').innerHTML = Buho.svg({ rayas: ['#F05A7E', '#F2B045', '#5BC0E0', '#4A4FA8'], ojos: 'cerrados' });
  $('#cuenta').hidden = true;
  $('#fin').hidden = false;
  setTimeout(() => salir('completado'), CIERRE_AUTOMATICO_MS);
}

// El aviso aparece debajo del ratón: si estabas haciendo clic justo entonces,
// ese clic no debe saltarse el descanso sin querer.
const ABIERTO_EN = performance.now();
const BLOQUEO_CLICS_MS = 1500;
function alPulsar(boton, resultado) {
  $(boton).addEventListener('click', () => {
    if (performance.now() - ABIERTO_EN >= BLOQUEO_CLICS_MS) salir(resultado);
  });
}
alPulsar('#btn-posponer', 'posponer');
alPulsar('#btn-saltar', 'saltado');
alPulsar('#btn-volver', 'completado');
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') salir(fase === 'fin' ? 'completado' : 'saltado');
});

preparar();
