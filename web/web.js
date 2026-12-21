'use strict';

// Web de Ulu. Usa el mismo buho.js que la app (Buho.svg, Buho.color...).
const $ = (sel) => document.querySelector(sel);
const limitar = (v, min, max) => Math.min(max, Math.max(min, v));
const RAYAS_LOGO = ['#F05A7E', '#F2B045', '#5BC0E0', '#4A4FA8'];
const params = new URLSearchParams(location.search);

// ---------- Búhos de la página ----------

$('#marca-buho').innerHTML = Buho.svg({ rayas: RAYAS_LOGO });
$('#portada-buho').innerHTML = Buho.svg({ progreso: 0.55, color: Buho.color(0.55) });
$('#descargar-buho').innerHTML = Buho.svg({ rayas: RAYAS_LOGO });
$('#tostada-buho').innerHTML = Buho.svg({ progreso: 1, color: Buho.color(1) });
$('#probar-icono').innerHTML = Buho.icono('ojo');
// Iconos propios (los mismos de buho.js que usa la app), en lugar de emojis.
for (const el of document.querySelectorAll('[data-icono]')) el.innerHTML = Buho.icono(el.dataset.icono);

// Los ojos de Ulu siguen al cursor (solo los búhos grandes, que se ven bien).
const MAX_MIRADA = 7; // unidades del SVG
document.addEventListener('pointermove', (ev) => {
  for (const contenedor of [$('#portada-buho'), $('#descargar-buho')]) {
    const caja = contenedor.getBoundingClientRect();
    if (caja.bottom < 0 || caja.top > innerHeight) continue;
    const dx = limitar((ev.clientX - (caja.left + caja.width / 2)) / (caja.width * 1.5), -1, 1);
    const dy = limitar((ev.clientY - (caja.top + caja.height * 0.42)) / (caja.height * 1.5), -1, 1);
    for (const p of contenedor.querySelectorAll('.pupila')) {
      p.style.transform = `translate(${(dx * MAX_MIRADA).toFixed(1)}px, ${(dy * MAX_MIRADA).toFixed(1)}px)`;
    }
  }
}, { passive: true });

// ---------- Cómo funciona: Ulu se llena y se vacía con el scroll ----------

const como = $('#como');
const pasos = [...document.querySelectorAll('.paso')];
let faseComo = -1;

function formatear(segundos) {
  const s = Math.max(0, Math.ceil(segundos));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function alHacerScroll() {
  $('.nav').classList.toggle('con-borde', scrollY > 8);

  const caja = como.getBoundingClientRect();
  const p = limitar((innerHeight / 2 - caja.top) / caja.height, 0, 1);
  // Dos tercios llenándose (20 min de trabajo), el último vaciándose (20 s de descanso).
  const descansando = p > 2 / 3;
  const nivel = descansando ? 1 - (p - 2 / 3) * 3 : p * 1.5;

  const fase = descansando ? 2 : 1;
  if (fase !== faseComo) {
    faseComo = fase;
    $('#como-buho').innerHTML = Buho.svg({ progreso: nivel, color: Buho.color(nivel), ojos: descansando ? 'mirando' : 'abiertos' });
  }
  Buho.ponerNivel($('#como-buho'), nivel, Buho.color(nivel));
  const tiempo = $('#como-tiempo');
  tiempo.textContent = descansando ? formatear(20 * nivel) : formatear(20 * 60 * (1 - nivel));
  let colorTiempo = '';
  if (descansando) colorTiempo = 'var(--azul)';
  else if (nivel > 0.85) colorTiempo = 'var(--coral)';
  tiempo.style.color = colorTiempo;

  // Paso activo: el más cercano al centro de la pantalla.
  let mejor = 0;
  let distancia = Infinity;
  pasos.forEach((paso, i) => {
    const c = paso.getBoundingClientRect();
    const d = Math.abs(c.top + c.height / 2 - innerHeight / 2);
    if (d < distancia) { distancia = d; mejor = i; }
  });
  pasos.forEach((paso, i) => paso.classList.toggle('activo', i === mejor));
}

let pendiente = false;
addEventListener('scroll', () => {
  if (pendiente) return;
  pendiente = true;
  requestAnimationFrame(() => { pendiente = false; alHacerScroll(); });
}, { passive: true });
addEventListener('resize', alHacerScroll);
alHacerScroll();

// ---------- Descargar ----------

const plataforma = (navigator.userAgentData?.platform || navigator.platform || '').toLowerCase();
const esWindows = plataforma.includes('win');
if (!esWindows && plataforma) {
  const nombres = { mac: 'Mac', linux: 'Linux' };
  const clave = Object.keys(nombres).find((k) => plataforma.includes(k));
  const nombre = clave ? nombres[clave] : 'este sistema';
  $('#descargar-info').textContent = `Estás en ${nombre}: de momento solo hay versión para Windows 10 y 11.`;
}
// Repositorio de GitHub donde se publican las versiones ("usuario/repo"), o null mientras no exista.
// Con él, los botones descargan siempre la última versión (los archivos se llaman siempre Ulu-Setup.exe y
// Ulu-Portable.zip).
const REPO = null;

if (REPO) {
  for (const a of document.querySelectorAll('a[href="#descargar"].boton-principal, #btn-descargar')) {
    a.href = `https://github.com/${REPO}/releases/latest/download/Ulu-Setup.exe`;
  }
  $('#btn-portable').href = `https://github.com/${REPO}/releases/latest/download/Ulu-Portable.zip`;
  // El número de versión, de la última release (si GitHub no responde, se queda el texto de serie).
  fetch(`https://api.github.com/repos/${REPO}/releases/latest`)
    .then((r) => (r.ok ? r.json() : null))
    .then((r) => {
      if (r?.tag_name && esWindows) $('#descargar-info').textContent = `Versión ${r.tag_name.replace(/^v/, '')} · Windows 10 y 11 · gratis`;
    })
    .catch(() => {});
} else {
  // Demo local (npm run web): descarga lo último de `npm run empaquetar`, si existe.
  const LOCAL = { setup: '/descargas/Ulu-Setup.exe', portable: '/descargas/Ulu-Portable.zip' };
  let hayLocal = false;
  fetch(LOCAL.setup, { method: 'HEAD' })
    .then((r) => {
      if (!r.ok) return;
      hayLocal = true;
      for (const a of document.querySelectorAll('a[href="#descargar"].boton-principal, #btn-descargar')) a.href = LOCAL.setup;
      $('#btn-portable').href = LOCAL.portable;
    })
    .catch(() => {});
  for (const boton of [$('#btn-descargar'), $('#btn-portable')]) {
    boton.addEventListener('click', (ev) => {
      if (hayLocal) return; // el navegador descarga el archivo
      ev.preventDefault();
      $('#aviso-demo').hidden = false;
    });
  }
}

// ---------- Descanso de prueba (igual que en la app) ----------

const PREPARACION_MS = 5000;
const DESCANSO_MS = 20000;
let turno = 0; // cambia al cerrar: las cuentas atrás viejas dejan de avanzar
let audio = null;

function ding(notas) {
  if (!audio) return;
  notas.forEach((frecuencia, i) => {
    const osc = audio.createOscillator();
    const vol = audio.createGain();
    const t = audio.currentTime + i * 0.16;
    osc.type = 'sine';
    osc.frequency.value = frecuencia;
    vol.gain.setValueAtTime(0, t);
    vol.gain.linearRampToValueAtTime(0.18, t + 0.02);
    vol.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    osc.connect(vol).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 1);
  });
}

function cuentaAtras(miTurno, duracion, alAvanzar, alAcabar) {
  const inicio = performance.now();
  const cuadro = (ahora) => {
    if (miTurno !== turno) return;
    const pasado = Math.min(duracion, ahora - inicio);
    alAvanzar(pasado / duracion, duracion - pasado);
    if (pasado >= duracion) alAcabar();
    else requestAnimationFrame(cuadro);
  };
  requestAnimationFrame(cuadro);
}

function probar() {
  const miTurno = ++turno;
  // El AudioContext se crea dentro del clic: el navegador solo deja sonar tras un gesto.
  audio ??= new (window.AudioContext || window.webkitAudioContext)();
  audio.resume?.();
  $('#descanso').hidden = false;
  $('#descanso-salir').textContent = 'Saltar';
  $('#descanso-titulo').textContent = 'Prepárate';
  $('#descanso-consejo').textContent = 'Busca una ventana o algo lejano.';
  $('#descanso-buho').innerHTML = Buho.svg({ progreso: 1, color: Buho.color(1) });
  ding([523.25]);

  cuentaAtras(miTurno, PREPARACION_MS,
    (_p, queda) => { $('#descanso-cuenta').innerHTML = `Empezamos en <b>${Math.ceil(queda / 1000)}</b>`; },
    () => descansar(miTurno));
}

function descansar(miTurno) {
  $('#descanso-titulo').textContent = 'Mira algo lejos';
  $('#descanso-consejo').textContent = 'Algo a más de 6 metros: una ventana o el fondo de la habitación.';
  $('#descanso-buho').innerHTML = Buho.svg({ progreso: 1, ojos: 'mirando', color: Buho.color(1) });
  // Igual que en la app: sin números que mirar, el sonido marca el final.
  $('#descanso-cuenta').textContent = 'Ya puedes apartar la vista: te aviso con un sonido.';
  ding([659.25, 987.77]);
  cuentaAtras(miTurno, DESCANSO_MS,
    (p) => Buho.ponerNivel($('#descanso-buho'), 1 - p, Buho.color(1 - p)),
    () => terminar(miTurno));
}

function terminar(miTurno) {
  ding([659.25, 783.99, 1046.5]);
  $('#descanso-titulo').textContent = '¡Ojos como nuevos!';
  $('#descanso-consejo').textContent = 'Esto es lo que hace Ulu cada 20 minutos.';
  $('#descanso-buho').innerHTML = Buho.svg({ rayas: RAYAS_LOGO, ojos: 'cerrados' });
  $('#descanso-cuenta').textContent = '';
  $('#descanso-salir').textContent = 'Cerrar';
  setTimeout(() => { if (miTurno === turno) cerrarDescanso(); }, 4000);
}

function cerrarDescanso() {
  turno++;
  $('#descanso').hidden = true;
}

for (const b of document.querySelectorAll('[data-probar]')) b.addEventListener('click', probar);
$('#descanso-salir').addEventListener('click', cerrarDescanso);
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && !$('#descanso').hidden) cerrarDescanso();
});

// ---------- A los 20 minutos en la página, Ulu te lo recuerda ----------

// Con ?prisa sale a los 15 s, para enseñarlo sin esperar.
const AVISO_MS = params.has('prisa') ? 15_000 : 20 * 60_000;
function avisarSiSePuede() {
  // Si justo hay un descanso abierto, ya estás descansando: se vuelve a intentar en un rato.
  if ($('#descanso').hidden) $('#tostada').hidden = false;
  else setTimeout(avisarSiSePuede, 30_000);
}
setTimeout(avisarSiSePuede, AVISO_MS);
$('#tostada-si').addEventListener('click', () => { $('#tostada').hidden = true; probar(); });
$('#tostada-no').addEventListener('click', () => { $('#tostada').hidden = true; });
