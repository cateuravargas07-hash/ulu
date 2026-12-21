'use strict';

const { app, BrowserWindow, Tray, Menu, ipcMain, powerMonitor, screen } = require('electron');
const path = require('node:path');
const { Temporizador } = require('./temporizador');
const { crearAlmacen } = require('./almacen');
const { crearIcono } = require('./icono');

const CAPTURA = process.env.VISTA_CAPTURA; // carpeta para capturas de prueba
const OCULTO = process.argv.includes('--oculto');
const INACTIVO_S = 5 * 60; // sin tocar el PC este tiempo = ya has descansado
const POSPONER_MS = 5 * 60 * 1000;
const TAM_MOVIL = { ancho: 400, alto: 700 };
const TAM_DESCANSO = { ancho: 440, alto: 580 };
const RENDERER = path.join(__dirname, 'renderer');
const PRELOAD = path.join(__dirname, 'preload.js');

app.setName('Descansa la Vista');
app.setAppUserModelId('com.adrian.descansa-vista');
if (CAPTURA) app.setPath('userData', path.join(CAPTURA, 'datos'));

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => mostrarVentana());
  app.whenReady().then(arrancar);
}

let almacen, temporizador, tray, ventana, ventanaDescanso;
let inactivo = false;
let ultimaFirmaMenu = '';

function arrancar() {
  almacen = crearAlmacen(app.getPath('userData'));
  const ajustes = almacen.ajustes();
  temporizador = new Temporizador(ajustes.intervaloMin * 60_000);
  aplicarInicioConWindows(ajustes.iniciarConWindows);

  tray = new Tray(crearIcono('activo'));
  tray.on('click', () => mostrarVentana());
  actualizarBandeja();

  registrarIpc();
  powerMonitor.on('unlock-screen', () => temporizador.reiniciar());
  powerMonitor.on('resume', () => temporizador.reiniciar());
  setInterval(tick, 1000);

  if (!OCULTO) mostrarVentana();
  if (CAPTURA) require('../scripts/capturar')({ mostrarVentana, abrirDescanso, ventanaPrincipal: () => ventana, ventanaDescanso: () => ventanaDescanso });
}

// La app vive en la bandeja: cerrar ventanas no la termina.
app.on('window-all-closed', () => {});

function aplicarInicioConWindows(activo) {
  if (CAPTURA) return;
  const args = app.isPackaged ? ['--oculto'] : [app.getAppPath(), '--oculto'];
  app.setLoginItemSettings({ openAtLogin: activo, path: process.execPath, args });
}

function tick() {
  if (ventanaDescanso) return;
  const { detectarInactividad } = almacen.ajustes();
  inactivo = detectarInactividad && !temporizador.pausado && powerMonitor.getSystemIdleTime() >= INACTIVO_S;
  if (inactivo) temporizador.reiniciar();
  if (temporizador.vencido()) abrirDescanso();
  enviarEstado();
  actualizarBandeja();
}

function estado() {
  return {
    restanteMs: temporizador.restante(),
    progreso: temporizador.progreso(),
    pausado: temporizador.pausado,
    inactivo,
    enDescanso: Boolean(ventanaDescanso),
    ajustes: almacen.ajustes(),
    stats: almacen.stats(),
  };
}

function enviarEstado() {
  if (ventana && !ventana.isDestroyed() && ventana.isVisible()) ventana.webContents.send('estado', estado());
}

function minutosRestantes() {
  return Math.max(1, Math.ceil(temporizador.restante() / 60_000));
}

function actualizarBandeja() {
  const texto = ventanaDescanso ? 'Descansando la vista…'
    : temporizador.pausado ? 'En pausa'
    : `Próximo descanso en ${minutosRestantes()} min`;
  tray.setToolTip(`Descansa la Vista · ${texto}`);

  // Reconstruir el menú solo cuando cambia algo visible.
  const firma = `${texto}|${temporizador.pausado}`;
  if (firma === ultimaFirmaMenu) return;
  ultimaFirmaMenu = firma;
  tray.setImage(crearIcono(temporizador.pausado ? 'pausado' : 'activo'));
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

function accion(nombre) {
  if (nombre === 'pausar') temporizador.pausar();
  else if (nombre === 'reanudar') temporizador.reanudar();
  else if (nombre === 'reiniciar') temporizador.reiniciar();
  else if (nombre === 'descansar') abrirDescanso();
  else if (nombre === 'ocultar') ventana?.hide();
  else if (nombre === 'minimizar') ventana?.minimize();
  enviarEstado();
  actualizarBandeja();
}

function registrarIpc() {
  ipcMain.handle('estado', () => estado());
  ipcMain.on('accion', (_e, nombre) => accion(String(nombre)));

  ipcMain.handle('ajustes:guardar', (_e, parcial) => {
    const antes = almacen.ajustes();
    const ahora = almacen.guardarAjustes(parcial ?? {});
    if (ahora.intervaloMin !== antes.intervaloMin) temporizador.cambiarIntervalo(ahora.intervaloMin * 60_000);
    if (ahora.iniciarConWindows !== antes.iniciarConWindows) aplicarInicioConWindows(ahora.iniciarConWindows);
    if (ahora.tamano !== antes.tamano) aplicarTamano();
    enviarEstado();
    actualizarBandeja();
    return ahora;
  });

  ipcMain.on('descanso:fin', (_e, resultado) => {
    if (resultado === 'posponer') temporizador.reiniciar(POSPONER_MS);
    else {
      almacen.contar(resultado === 'completado' ? 'completado' : 'saltado');
      temporizador.reiniciar();
    }
    ventanaDescanso?.close();
  });
}

function mostrarVentana() {
  if (ventana && !ventana.isDestroyed()) {
    if (ventana.isMinimized()) ventana.restore();
    ventana.show();
    ventana.focus();
    enviarEstado();
    return;
  }
  const completa = almacen.ajustes().tamano === 'completa';
  ventana = new BrowserWindow({
    ...centrado(pantallaActual().workArea, TAM_MOVIL),
    resizable: completa,
    fullscreen: completa,
    maximizable: false,
    frame: false,
    show: false,
    backgroundColor: '#ffffff',
    icon: crearIcono('activo', 64),
    title: 'Descansa la Vista',
    webPreferences: { preload: PRELOAD, sandbox: true, contextIsolation: true },
  });
  ventana.loadFile(path.join(RENDERER, 'index.html'));
  ventana.once('ready-to-show', () => ventana.show());
  ventana.on('show', enviarEstado);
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

/** Pasa la ventana principal entre tamaño móvil y pantalla completa. */
function aplicarTamano() {
  if (!ventana || ventana.isDestroyed()) return;
  const completa = almacen.ajustes().tamano === 'completa';
  if (completa === ventana.isFullScreen()) return;
  if (completa) {
    ventana.setResizable(true);
    ventana.setFullScreen(true);
    return;
  }
  ventana.once('leave-full-screen', () => {
    ventana.setResizable(false);
    ventana.setBounds(centrado(pantallaActual().workArea, TAM_MOVIL));
  });
  ventana.setFullScreen(false);
}

function abrirDescanso() {
  if (ventanaDescanso) return;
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
    webPreferences: { preload: PRELOAD, sandbox: true, contextIsolation: true },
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
