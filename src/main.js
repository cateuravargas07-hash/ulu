'use strict';

const { app, BrowserWindow, Tray, Menu, ipcMain, powerMonitor, screen } = require('electron');
const path = require('node:path');
const { Temporizador } = require('./temporizador');
const { crearAlmacen } = require('./almacen');
const { crearIcono } = require('./icono');
const { comprobarOcupado } = require('./ocupado');
const { migrarDatosAntiguos } = require('./migracion');
const { aplicarLinux } = require('./autoarranque');

const CAPTURA = process.env.VISTA_CAPTURA; // carpeta para capturas de prueba
const OCULTO = process.argv.includes('--oculto');
const INACTIVO_S = 5 * 60; // sin tocar el PC este tiempo = ya has descansado
const POSPONER_MS = 5 * 60 * 1000;
const ESPERA_OCUPADO_MS = 60 * 1000; // con pantalla completa o llamada, se vuelve a mirar cada minuto
const PARPADEO_CADA_MS = 4 * 60 * 1000;
const MARGEN_PANEL = 12;
const TAM_COMPACTA = { ancho: 400, alto: 680 };
const TAM_DESCANSO = { ancho: 440, alto: 580 };
const RENDERER = path.join(__dirname, 'renderer');
const PRELOAD = path.join(__dirname, 'preload.js');

const APP_ID = 'com.adrian.ulu';
const APP_ID_ANTIGUO = 'com.adrian.descansa-vista'; // cuando se llamaba «Descansa la Vista»
const LINUX = process.platform === 'linux';

app.setName('Ulu'); // datos en %APPDATA%\Ulu (Windows) o ~/.config/Ulu (Linux)
app.setAppUserModelId(APP_ID);
if (CAPTURA) {
  const datos = path.join(CAPTURA, 'datos');
  require('../scripts/capturar').sembrarDatos(datos, { muchosSaltados: process.env.VISTA_CAPTURA_SALTOS === '1' });
  app.setPath('userData', datos);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => mostrarVentana());
  app.whenReady().then(arrancar);
}

let almacen, temporizador, tray, ventana, ventanaDescanso;
let inactivo = false;
let esperando = null; // motivo por el que se retrasa el descanso ("una llamada"...)
let comprobando = false;
let ocultadaEn = 0;
let ultimaFirmaMenu = '';

function arrancar() {
  if (!CAPTURA) migrarNombreAntiguo();
  almacen = crearAlmacen(app.getPath('userData'));
  const ajustes = almacen.ajustes();
  temporizador = new Temporizador(ajustes.intervaloMin * 60_000);
  aplicarInicioConWindows(ajustes.iniciarConWindows);

  tray = new Tray(crearIcono('activo'));
  tray.on('click', alternarVentana);
  actualizarBandeja();

  registrarIpc();
  powerMonitor.on('unlock-screen', () => reiniciarCuenta());
  powerMonitor.on('resume', () => reiniciarCuenta());
  setInterval(tick, 1000);
  setInterval(parpadearBandeja, PARPADEO_CADA_MS);

  if (!OCULTO) mostrarVentana();
  if (CAPTURA) require('../scripts/capturar')({ mostrarVentana, abrirDescanso, ventanaPrincipal: () => ventana, ventanaDescanso: () => ventanaDescanso });
}

// La app vive en la bandeja: cerrar ventanas no la termina.
app.on('window-all-closed', () => {});

/** Paso de «Descansa la Vista» a Ulu: copia ajustes y estadísticas y quita el arranque viejo. */
function migrarNombreAntiguo() {
  try {
    const copiados = migrarDatosAntiguos(app.getPath('userData'));
    if (copiados.length) console.log(`Datos de «Descansa la Vista» copiados a Ulu: ${copiados.join(', ')}`);
  } catch (err) {
    console.error('No se pudieron copiar los datos antiguos:', err.message); // se empieza de cero, sin romper nada
  }
  // El arranque con Windows se registraba con el id viejo: si no se quita, abriría la app dos veces.
  app.setLoginItemSettings({ openAtLogin: false, name: APP_ID_ANTIGUO });
}

function aplicarInicioConWindows(activo) {
  if (CAPTURA) return;
  const args = app.isPackaged ? ['--oculto'] : [app.getAppPath(), '--oculto'];
  if (LINUX) {
    try {
      aplicarLinux(activo, process.env.APPIMAGE || process.execPath, args);
    } catch (err) {
      console.error('No se pudo cambiar el arranque con el sistema:', err.message);
    }
    return;
  }
  app.setLoginItemSettings({ openAtLogin: activo, path: process.execPath, args });
}

const esCompleta = () => almacen.ajustes().tamano === 'completa';
const viva = (win) => Boolean(win) && !win.isDestroyed();

function reiniciarCuenta(ms) {
  esperando = null;
  temporizador.reiniciar(ms);
}

function tick() {
  if (ventanaDescanso || comprobando) return;
  const { detectarInactividad } = almacen.ajustes();
  inactivo = detectarInactividad && !temporizador.pausado && powerMonitor.getSystemIdleTime() >= INACTIVO_S;
  if (inactivo) reiniciarCuenta();
  if (temporizador.vencido()) intentarDescanso();
  enviarEstado();
  actualizarBandeja();
}

/** Toca descansar: si estás a pantalla completa o en una llamada, espera a que acabes. */
async function intentarDescanso() {
  // Nuestra propia ventana a pantalla completa no cuenta como "estar ocupado".
  const propiaDelante = viva(ventana) && ventana.isFocused();
  if (!almacen.ajustes().noMolestar || CAPTURA || propiaDelante) {
    abrirDescanso();
    return;
  }
  comprobando = true;
  try {
    const { ocupado, motivo } = await comprobarOcupado();
    if (ocupado) {
      temporizador.reiniciar(ESPERA_OCUPADO_MS);
      esperando = motivo;
    } else {
      esperando = null;
      abrirDescanso();
    }
  } finally {
    comprobando = false;
    enviarEstado();
    actualizarBandeja();
  }
}

function estado() {
  return {
    restanteMs: temporizador.restante(),
    progreso: temporizador.progreso(),
    pausado: temporizador.pausado,
    inactivo,
    esperando,
    enDescanso: Boolean(ventanaDescanso),
    version: app.getVersion(),
    plataforma: process.platform,
    ajustes: almacen.ajustes(),
    stats: almacen.stats(),
  };
}

function enviarEstado() {
  if (viva(ventana) && ventana.isVisible()) ventana.webContents.send('estado', estado());
}

function minutosRestantes() {
  return Math.max(1, Math.ceil(temporizador.restante() / 60_000));
}

function iconoActual(cerrados = false) {
  return crearIcono(temporizador.pausado ? 'pausado' : 'activo', 16, cerrados);
}

function actualizarBandeja() {
  const texto = ventanaDescanso ? 'Descansando la vista…'
    : temporizador.pausado ? 'En pausa'
    : esperando ? `Esperando a que acabes (${esperando})`
    : `Próximo descanso en ${minutosRestantes()} min`;
  tray.setToolTip(`Ulu · ${texto}`);

  // Reconstruir el menú solo cuando cambia algo visible.
  const firma = `${texto}|${temporizador.pausado}`;
  if (firma === ultimaFirmaMenu) return;
  ultimaFirmaMenu = firma;
  tray.setImage(iconoActual());
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: texto, enabled: false },
    { type: 'separator' },
    { label: 'Abrir', click: mostrarVentana },
    { label: 'Descansar ahora', click: abrirDescanso, enabled: !ventanaDescanso },
    temporizador.pausado
      ? { label: 'Reanudar', click: () => accion('reanudar') }
      : { label: 'Pausar', click: () => accion('pausar') },
    { type: 'separator' },
    { label: 'Salir', click: () => app.exit(0) },
  ]));
}

/** Ulu parpadea dos veces en la bandeja: un recordatorio silencioso de que parpadees tú. */
function parpadearBandeja() {
  if (!almacen.ajustes().recordarParpadeo || temporizador.pausado || ventanaDescanso) return;
  const pasos = [[0, true], [170, false], [340, true], [510, false]];
  for (const [ms, cerrados] of pasos) {
    setTimeout(() => { if (!tray.isDestroyed()) tray.setImage(iconoActual(cerrados)); }, ms);
  }
}

function guardarAjustes(parcial) {
  const antes = almacen.ajustes();
  const ahora = almacen.guardarAjustes(parcial ?? {});
  if (ahora.intervaloMin !== antes.intervaloMin) {
    esperando = null;
    temporizador.cambiarIntervalo(ahora.intervaloMin * 60_000);
  }
  if (ahora.iniciarConWindows !== antes.iniciarConWindows) aplicarInicioConWindows(ahora.iniciarConWindows);
  if (ahora.tamano !== antes.tamano) aplicarTamano();
  enviarEstado();
  actualizarBandeja();
  return ahora;
}

function accion(nombre) {
  if (nombre === 'pausar') temporizador.pausar();
  else if (nombre === 'reanudar') temporizador.reanudar();
  else if (nombre === 'reiniciar') reiniciarCuenta();
  else if (nombre === 'descansar') abrirDescanso();
  else if (nombre === 'ocultar') ventana?.hide();
  else if (nombre === 'minimizar') ventana?.minimize();
  else if (nombre === 'aceptarSugerencia' || nombre === 'descartarSugerencia') {
    const { sugerencia } = almacen.stats();
    const cambios = { sugerenciaOcultaHasta: almacen.finPausaSugerencias() };
    if (nombre === 'aceptarSugerencia' && sugerencia) cambios.intervaloMin = sugerencia.intervaloMin;
    guardarAjustes(cambios);
    return;
  }
  enviarEstado();
  actualizarBandeja();
}

function registrarIpc() {
  ipcMain.handle('estado', () => estado());
  ipcMain.on('accion', (_e, nombre) => accion(String(nombre)));
  ipcMain.handle('ajustes:guardar', (_e, parcial) => guardarAjustes(parcial));

  ipcMain.on('descanso:fin', (_e, resultado) => {
    if (resultado === 'posponer') reiniciarCuenta(POSPONER_MS);
    else {
      almacen.contar(resultado === 'completado' ? 'completado' : 'saltado');
      reiniciarCuenta();
    }
    ventanaDescanso?.close();
  });
}

// ---------- Ventana principal ----------

/** Clic en el búho de la bandeja: abre o cierra el panel. */
function alternarVentana() {
  // Al hacer clic en la bandeja el panel pierde el foco y se oculta justo antes:
  // ese mismo clic no debe volver a abrirlo.
  if (Date.now() - ocultadaEn < 300) return;
  if (viva(ventana) && ventana.isVisible() && !ventana.isMinimized()) ventana.hide();
  else mostrarVentana();
}

function mostrarVentana() {
  if (viva(ventana)) {
    if (ventana.isMinimized()) ventana.restore();
    if (!esCompleta()) ventana.setBounds(posicionPanel());
    ventana.show();
    ventana.focus();
    enviarEstado();
    return;
  }
  const completa = esCompleta();
  ventana = new BrowserWindow({
    ...posicionPanel(),
    resizable: completa,
    fullscreen: completa,
    skipTaskbar: !completa,
    maximizable: false,
    frame: false,
    show: false,
    backgroundColor: '#ffffff',
    icon: crearIcono('activo', 64),
    title: 'Ulu',
    webPreferences: { preload: PRELOAD, sandbox: true, contextIsolation: true, backgroundThrottling: !CAPTURA },
  });
  ventana.loadFile(path.join(RENDERER, 'index.html'));
  ventana.once('ready-to-show', () => ventana.show());
  ventana.on('show', enviarEstado);
  // En modo compacto se comporta como un panel de la bandeja: se va al hacer clic fuera.
  ventana.on('blur', () => {
    if (CAPTURA || esCompleta() || !ventana.isVisible()) return;
    ocultadaEn = Date.now();
    ventana.hide();
  });
}

function pantallaActual() {
  return screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
}

/** Rectángulo centrado en el área dada, sin pasarse de ella (pantallas pequeñas o al 150 %). */
function centrado(area, { ancho, alto }) {
  const width = Math.min(ancho, area.width - 24);
  const height = Math.min(alto, area.height - 24);
  return {
    width,
    height,
    x: Math.round(area.x + (area.width - width) / 2),
    y: Math.round(area.y + (area.height - height) / 2),
  };
}

const limitar = (v, min, max) => Math.min(Math.max(v, min), max);

/**
 * El panel compacto aparece pegado al icono de la bandeja, como los paneles de Windows.
 * Si la bandeja no dice dónde está (en Linux suele dar 0), va a una esquina: abajo a la derecha en Windows,
 * arriba a la derecha en Linux, donde la mayoría de escritorios (GNOME, KDE con panel arriba…) tienen los iconos.
 */
function posicionPanel() {
  const icono = tray?.getBounds();
  const hayIcono = icono && icono.width > 0;
  const area = (hayIcono ? screen.getDisplayMatching(icono) : pantallaActual()).workArea;
  const { width, height } = centrado(area, TAM_COMPACTA);
  const derecha = area.x + area.width - width - MARGEN_PANEL;
  const x = hayIcono
    ? limitar(Math.round(icono.x + icono.width / 2 - width / 2), area.x + MARGEN_PANEL, derecha)
    : derecha;
  // Barra de tareas arriba (raro, pero existe): el panel cuelga desde arriba.
  const barraArriba = hayIcono ? icono.y + icono.height / 2 < area.y + area.height / 2 : LINUX;
  const y = barraArriba ? area.y + MARGEN_PANEL : area.y + area.height - height - MARGEN_PANEL;
  return { x, y, width, height };
}

/** Pasa la ventana principal entre panel compacto y pantalla completa. */
function aplicarTamano() {
  if (!viva(ventana)) return;
  const completa = esCompleta();
  ventana.setSkipTaskbar(!completa);
  if (completa === ventana.isFullScreen()) return;
  if (completa) {
    ventana.setResizable(true);
    ventana.setFullScreen(true);
    return;
  }
  ventana.once('leave-full-screen', () => {
    ventana.setResizable(false);
    ventana.setBounds(posicionPanel());
  });
  ventana.setFullScreen(false);
}

// ---------- Aviso de descanso ----------

function abrirDescanso() {
  if (ventanaDescanso) return;
  esperando = null;
  const { descansoS, sonido, tamano } = almacen.ajustes();
  const pantalla = pantallaActual();
  // En pantalla completa tapa también la barra de tareas: así descansas de verdad.
  // Con unos límites a mano Windows la encoge al área de trabajo, y pasando
  // `fullscreen` al constructor sale descuadrada; así que se abre en el monitor
  // del ratón y se pone en pantalla completa real justo al mostrarla.
  const completa = tamano === 'completa';
  ventanaDescanso = new BrowserWindow({
    ...(completa ? pantalla.bounds : centrado(pantalla.workArea, TAM_DESCANSO)),
    transparent: !completa,
    backgroundColor: completa ? '#ffffff' : '#00000000',
    frame: false,
    resizable: completa,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    icon: crearIcono('activo', 64),
    webPreferences: { preload: PRELOAD, sandbox: true, contextIsolation: true, backgroundThrottling: !CAPTURA },
  });
  ventanaDescanso.setAlwaysOnTop(true, 'screen-saver');
  ventanaDescanso.loadFile(path.join(RENDERER, 'descanso.html'), {
    query: { s: String(descansoS), sonido: sonido ? '1' : '0', tamano },
  });
  ventanaDescanso.once('ready-to-show', () => {
    ventanaDescanso.show();
    if (completa) ventanaDescanso.setFullScreen(true);
  });
  ventanaDescanso.on('closed', () => {
    ventanaDescanso = null;
    enviarEstado();
    actualizarBandeja();
  });
  enviarEstado();
  actualizarBandeja();
}
