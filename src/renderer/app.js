'use strict';

const $ = (sel) => document.querySelector(sel);
const RAYAS_LOGO = ['#F05A7E', '#F2B045', '#5BC0E0', '#4A4FA8'];

// Disfraces de Ulu que van rotando en la bienvenida.
const DISFRACES = [
  { icono: 'ojo', buho: { progreso: 0.62, color: '#5BB5D9' } },
  { icono: 'gafas', buho: { rayas: ['#EFEDEA', '#E05A6B', '#3B4FA8', '#C5CAD3', '#97C24A', '#D97E97'] } },
  { icono: 'taza', buho: { rayas: ['#FBE3B5', '#F2B045', '#F59AB0', '#A98BDB', '#6BBBD8'] } },
];

let ultimoEstado = null;
let rotacion = null;

function irA(id) {
  for (const p of document.querySelectorAll('.pantalla')) p.classList.toggle('activa', p.id === id);
  document.body.dataset.pantalla = id;
  if (id === 'bienvenida') empezarRotacion();
  else clearInterval(rotacion);
  if (id === 'ajustes' && ultimoEstado) pintarAjustes(ultimoEstado.ajustes);
}

// ---------- Bienvenida ----------

function empezarRotacion() {
  let i = 0;
  const pintar = () => {
    const { icono, buho } = DISFRACES[i % DISFRACES.length];
    const escena = $('#bienvenida-buho');
    const viejo = escena.querySelector('.buho');
    escena.insertAdjacentHTML('beforeend', Buho.svg(buho));
    const nuevo = escena.lastElementChild;
    nuevo.classList.add('saliendo');
    requestAnimationFrame(() => requestAnimationFrame(() => nuevo.classList.remove('saliendo')));
    if (viejo) {
      viejo.classList.add('saliendo');
      setTimeout(() => viejo.remove(), 650);
    }
    $('#bienvenida-icono').innerHTML = Buho.icono(icono);
    i++;
  };
  pintar();
  clearInterval(rotacion);
  rotacion = setInterval(pintar, 2600);
}

// ---------- Inicio ----------

function formatear(ms) {
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function pintarEstado(e) {
  ultimoEstado = e;
  document.body.classList.toggle('pausado', e.pausado);
  document.body.classList.toggle('completa', e.ajustes.tamano === 'completa');
  $('#tiempo').textContent = formatear(e.restanteMs);
  $('#etiqueta-estado').textContent =
    e.enDescanso ? 'Descansando la vista…'
    : e.pausado ? 'En pausa'
    : e.inactivo ? 'Te has ido, eso cuenta como descanso'
    : 'Próximo descanso en';
  $('#btn-pausa').textContent = e.pausado ? 'Reanudar' : 'Pausar';
  $('#btn-descansar').disabled = e.enDescanso;
  $('#stat-hechos').textContent = e.stats.hechos;
  $('#stat-hechos-texto').textContent = e.stats.hechos === 1 ? 'descanso' : 'descansos';
  $('#stat-intervalo').textContent = e.ajustes.intervaloMin;
  Buho.ponerNivel($('#inicio-buho'), e.progreso);
}

// ---------- Ajustes ----------

function pintarAjustes(a) {
  for (const grupo of document.querySelectorAll('.chips[data-ajuste]')) {
    for (const b of grupo.querySelectorAll('button')) {
      b.classList.toggle('elegido', b.dataset.valor === String(a[grupo.dataset.ajuste]));
    }
  }
  for (const input of document.querySelectorAll('input[data-ajuste]')) input.checked = a[input.dataset.ajuste];
}

async function guardar(parcial) {
  const ajustes = await vista.guardarAjustes(parcial);
  if (ultimoEstado) ultimoEstado.ajustes = ajustes;
  document.body.classList.toggle('completa', ajustes.tamano === 'completa');
  pintarAjustes(ajustes);
}

// ---------- Eventos ----------

for (const grupo of document.querySelectorAll('.chips[data-ajuste]')) {
  grupo.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const crudo = b.dataset.valor;
    guardar({ [grupo.dataset.ajuste]: Number.isNaN(Number(crudo)) ? crudo : Number(crudo) });
  });
}
$('#btn-tamano').addEventListener('click', () => {
  guardar({ tamano: ultimoEstado?.ajustes.tamano === 'completa' ? 'movil' : 'completa' });
});
for (const input of document.querySelectorAll('input[data-ajuste]')) {
  input.addEventListener('change', () => guardar({ [input.dataset.ajuste]: input.checked }));
}
for (const b of document.querySelectorAll('[data-accion]')) {
  b.addEventListener('click', () => vista.accion(b.dataset.accion));
}

$('#btn-empezar').addEventListener('click', () => {
  guardar({ bienvenidaVista: true });
  vista.accion('reiniciar');
  irA('inicio');
});
$('#btn-descansar').addEventListener('click', () => vista.accion('descansar'));
$('#btn-pausa').addEventListener('click', () => vista.accion(ultimoEstado?.pausado ? 'reanudar' : 'pausar'));
$('#btn-ajustes').addEventListener('click', () => irA(document.body.dataset.pantalla === 'ajustes' ? 'inicio' : 'ajustes'));
$('#btn-listo').addEventListener('click', () => irA('inicio'));
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && document.body.dataset.pantalla === 'ajustes') irA('inicio');
});

// ---------- Arranque ----------

(async () => {
  document.body.dataset.pantalla = 'splash';
  $('#splash-buho').innerHTML = Buho.svg({ rayas: RAYAS_LOGO });
  $('#inicio-buho').innerHTML = Buho.svg({ progreso: 0, color: '#5BB5D9' });

  const estado = await vista.pedirEstado();
  pintarEstado(estado);
  vista.alEstado(pintarEstado);

  await new Promise((r) => setTimeout(r, 1300));
  irA(estado.ajustes.bienvenidaVista ? 'inicio' : 'bienvenida');
})();
