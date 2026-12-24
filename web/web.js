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
const SISTEMA = ['win', 'linux', 'mac'].find((k) => plataforma.includes(k)) ?? 'otro';
// Android también dice «linux»: ahí no sirve el AppImage.
const esLinux = SISTEMA === 'linux' && !/android/i.test(navigator.userAgent);

// Los archivos de cada versión se llaman siempre igual: así .../releases/latest/download/<nombre> no caduca.
const ARCHIVOS = { setup: 'Ulu-Setup.exe', portable: 'Ulu-Portable.zip', linux: 'Ulu-Linux-x86_64.AppImage' };
// Repositorio de GitHub donde se publican las versiones ("usuario/repo"), o null mientras no exista.
const REPO = 'cateuravargas07-hash/ulu';
// Sin repositorio (demo local, npm run web) se descarga lo último de `npm run empaquetar`, servido en /descargas/.
const BASE = REPO ? `https://github.com/${REPO}/releases/latest/download/` : '/descargas/';

const principal = esLinux ? 'linux' : 'setup';
const botonesPrincipales = document.querySelectorAll('a[href="#descargar"].boton-principal, #btn-descargar');
if (esLinux) for (const a of botonesPrincipales) a.textContent = 'Descargar para Linux (beta)';

/** El texto bajo el botón, con la versión si se sabe. */
function pintarInfo(version) {
  const v = version ? `Versión ${version}` : 'Versión 1.1';
  const textos = {
    win: `${v} · Windows 10 y 11 · gratis`,
    linux: `${v} beta · AppImage para PC de 64 bits · gratis`,
    mac: 'Estás en Mac: de momento hay versión para Windows y, en beta, para Linux.',
    otro: 'De momento hay versión para Windows y, en beta, para Linux.',
  };
  $('#descargar-info').textContent = esLinux ? textos.linux : textos[SISTEMA];
}
pintarInfo();

// Línea de «otro sistema»: en Linux, cómo abrir el AppImage y el enlace a Windows; si no, la beta de Linux.
$('#descargar-portable').hidden = esLinux;
$('#otro-sistema').innerHTML = esLinux
  ? 'Antes de abrirlo, dale permiso: clic derecho → Propiedades → «Permitir ejecutar». ¿Usas Windows? <a data-archivo="setup" href="#descargar">Descarga el instalador</a>.'
  : '¿Usas Linux? <a data-archivo="linux" href="#descargar">Prueba la versión beta</a> (AppImage).';

const enlaces = [
  ...[...botonesPrincipales].map((a) => [a, principal]),
  [$('#btn-portable'), 'portable'],
  ...[...document.querySelectorAll('#otro-sistema a')].map((a) => [a, a.dataset.archivo]),
];

if (REPO) {
  for (const [a, clave] of enlaces) a.href = BASE + ARCHIVOS[clave];
  // El número de versión, de la última release (si GitHub no responde, se queda el texto de serie).
  fetch(`https://api.github.com/repos/${REPO}/releases/latest`)
    .then((r) => (r.ok ? r.json() : null))
    .then((r) => { if (r?.tag_name) pintarInfo(r.tag_name.replace(/^v/, '')); })
    .catch(() => {});
} else {
  // Demo local: cada enlace apunta a su archivo solo si ya está empaquetado; si no, avisa.
  const hay = new Set();
  for (const clave of new Set(enlaces.map(([, c]) => c))) {
    fetch(BASE + ARCHIVOS[clave], { method: 'HEAD' })
      .then((r) => {
        if (!r.ok) return;
        hay.add(clave);
        for (const [a, c] of enlaces) if (c === clave) a.href = BASE + ARCHIVOS[c];
      })
      .catch(() => {});
  }
  for (const [a, clave] of enlaces) {
    if (a.id === 'btn-descargar' || a.closest('#descargar')) {
      a.addEventListener('click', (ev) => {
        if (hay.has(clave)) return; // el navegador descarga el archivo
        ev.preventDefault();
        $('#aviso-demo').hidden = false;
      });
    }
  }
}

// ---------- Compartir ----------
// Con el menú nativo del sistema (móvil y algunos PC) se comparte la imagen para el estado con el texto y el
// enlace: en WhatsApp sale «Mi estado» entre los destinos. Sin menú nativo, se abre un panel con WhatsApp,
// la imagen para descargar y copiar el enlace.

const WEB_PUBLICA = 'https://ulu.surge.sh';
const TEXTO_COMPARTIR = 'Ulu, el búho que te avisa cada 20 minutos para descansar la vista. Gratis para Windows y Linux (beta):';
const panelCompartir = $('#compartir');
$('#compartir-whatsapp').href = `https://wa.me/?text=${encodeURIComponent(`${TEXTO_COMPARTIR} ${WEB_PUBLICA}`)}`;

// La imagen se pide al cargar: navigator.share solo funciona justo después del clic, y esperar a bajarla
// entonces podría hacer que el navegador ya no lo considere un clic.
let imagenEstado = null;
const pedirImagen = () => {
  imagenEstado ??= fetch('compartir/estado.png')
    .then((r) => (r.ok ? r.blob() : null))
    .then((b) => (b ? new File([b], 'ulu-estado.png', { type: 'image/png' }) : null))
    .catch(() => null);
  return imagenEstado;
};
if (navigator.canShare) pedirImagen();

async function compartir() {
  try {
    const archivo = navigator.canShare ? await pedirImagen() : null;
    const conImagen = archivo && { files: [archivo], title: 'Ulu', text: `${TEXTO_COMPARTIR} ${WEB_PUBLICA}` };
    if (conImagen && navigator.canShare(conImagen)) return await navigator.share(conImagen);
    if (navigator.share) return await navigator.share({ title: 'Ulu', text: TEXTO_COMPARTIR, url: WEB_PUBLICA });
  } catch (err) {
    if (err.name === 'AbortError') return; // ha cerrado el menú: no hacer nada más
  }
  panelCompartir.showModal();
}

for (const boton of document.querySelectorAll('[data-compartir]')) boton.addEventListener('click', compartir);
$('#compartir-cerrar').addEventListener('click', () => panelCompartir.close());
panelCompartir.addEventListener('click', (ev) => { if (ev.target === panelCompartir) panelCompartir.close(); }); // clic fuera
$('#compartir-copiar').addEventListener('click', async (ev) => {
  const boton = ev.currentTarget;
  try {
    await navigator.clipboard.writeText(WEB_PUBLICA);
    boton.textContent = '¡Enlace copiado!';
  } catch {
    boton.textContent = WEB_PUBLICA; // sin permiso para el portapapeles: al menos que se vea para copiarlo a mano
  }
  setTimeout(() => { boton.textContent = 'Copiar enlace'; }, 2500);
});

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
