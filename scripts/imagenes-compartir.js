'use strict';

// Dibuja las imágenes para compartir Ulu, con el mismo búho de la app (src/renderer/buho.js) y la fuente Nunito:
//   web/compartir/estado.png        1080×1920, para el estado de WhatsApp o una historia
//   web/compartir/vista-previa.png  1200×630, la vista previa del enlace (og:image)
// Uso: electron scripts/imagenes-compartir.js   (sin ELECTRON_RUN_AS_NODE)
// Hay que volver a ejecutarlo si cambian las funciones, el búho o la dirección de la web.

const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const RAIZ = path.resolve(__dirname, '..');
const SALIDA = path.join(RAIZ, 'web', 'compartir');
const BUHO = pathToFileURL(path.join(RAIZ, 'src', 'renderer', 'buho.js')).href;
const FUENTE = pathToFileURL(path.join(RAIZ, 'node_modules', '@fontsource-variable', 'nunito', 'files', 'nunito-latin-wght-normal.woff2')).href;
const WEB = 'ulu.surge.sh';

// Las mismas funciones que la web, en una línea cada una (en un estado se lee de un vistazo).
const FUNCIONES = [
  ['ojo', 'Cada 20 minutos, mira lejos 20 s', 'Ulu se llena mientras trabajas y te avisa'],
  ['noMolestar', 'No molestar', 'Espera si ves un vídeo, juegas o estás en una llamada'],
  ['parpadeo', 'Recordar parpadear', 'Ulu parpadea en la bandeja para que tú también'],
  ['semana', 'Tu semana', 'Tus descansos hechos y saltados, de un vistazo'],
  ['ausente', 'Si te vas, cuenta', 'Cinco minutos lejos del PC ya son un descanso'],
  ['candado', 'Sin cuenta ni internet', 'Gratis, sin anuncios y todo se queda en tu PC'],
];

const BASE_CSS = `
@font-face { font-family: 'Nunito'; src: url('${FUENTE}') format('woff2'); font-weight: 200 1000; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: 100%; height: 100%; overflow: hidden; }
body { font-family: 'Nunito', sans-serif; color: #2F3746; background: linear-gradient(#E3F3FA, #FFFFFF 70%); }
.buho svg, .icono svg { display: block; width: 100%; height: 100%; }
`;

const ESTADO = `
<style>${BASE_CSS}
/* Márgenes generosos arriba y abajo: ahí WhatsApp pone su barra de progreso y la de responder. */
body { display: flex; flex-direction: column; align-items: center; padding: 130px 80px 150px; }
.buho { width: 280px; aspect-ratio: 200 / 232; }
h1 { margin-top: 14px; font-size: 130px; font-weight: 900; line-height: 1; letter-spacing: -.03em; }
.lema { margin-top: 14px; font-size: 46px; font-weight: 800; line-height: 1.15; text-align: center; color: #4A5568; }
.regla { margin-top: 18px; padding: 10px 28px; border-radius: 999px; background: #D3ECF7; color: #2F6F8C; font-size: 32px; font-weight: 900; }
ul { list-style: none; width: 100%; margin-top: 40px; display: flex; flex-direction: column; gap: 12px; }
li { display: flex; align-items: center; gap: 28px; padding: 16px 28px; border-radius: 34px; background: #fff; box-shadow: 0 6px 24px rgba(47, 55, 70, .07); }
.icono { flex: none; width: 76px; height: 76px; }
li b { display: block; font-size: 36px; font-weight: 900; line-height: 1.1; }
li span { display: block; margin-top: 4px; font-size: 27px; font-weight: 700; color: #6B7586; line-height: 1.2; }
.pie { margin-top: auto; padding-top: 30px; display: flex; flex-direction: column; align-items: center; }
.web { padding: 22px 60px; border-radius: 999px; background: #2F3746; color: #fff; font-size: 58px; font-weight: 900; letter-spacing: -.01em; }
.sistemas { margin-top: 16px; font-size: 30px; font-weight: 800; color: #6B7586; }
</style>
<div class="buho" id="buho"></div>
<h1>Ulu</h1>
<p class="lema">El búho que te avisa para<br>descansar la vista</p>
<p class="regla">Regla 20-20-20 · gratis</p>
<ul>${FUNCIONES.map(([icono, titulo, texto]) => `<li><div class="icono" data-icono="${icono}"></div><div><b>${titulo}</b><span>${texto}</span></div></li>`).join('')}</ul>
<div class="pie">
  <p class="web">${WEB}</p>
  <p class="sistemas">Windows 10 y 11 · Linux (beta)</p>
</div>`;

const VISTA_PREVIA = `
<style>${BASE_CSS}
body { display: flex; align-items: center; gap: 70px; padding: 0 90px; }
.buho { flex: none; width: 360px; aspect-ratio: 200 / 232; }
h1 { font-size: 130px; font-weight: 900; line-height: 1; letter-spacing: -.03em; }
.lema { margin-top: 14px; font-size: 46px; font-weight: 800; line-height: 1.15; color: #4A5568; }
.datos { margin-top: 26px; font-size: 30px; font-weight: 800; color: #6B7586; }
.web { display: inline-block; margin-top: 30px; padding: 16px 40px; border-radius: 999px; background: #2F3746; color: #fff; font-size: 40px; font-weight: 900; }
</style>
<div class="buho" id="buho"></div>
<div>
  <h1>Ulu</h1>
  <p class="lema">El búho que te avisa para descansar la vista</p>
  <p class="datos">Cada 20 min, 20 s mirando lejos.<br>Gratis · Windows y Linux (beta)</p>
  <p class="web">${WEB}</p>
</div>`;

const PINTAR = `
<script src="${BUHO}"></script>
<script>
  document.getElementById('buho').innerHTML = Buho.svg({ progreso: 1 }); // el búho azul, lleno
  for (const el of document.querySelectorAll('[data-icono]')) el.innerHTML = Buho.icono(el.dataset.icono);
</script>`;

async function dibujar(cuerpo, ancho, alto, archivo) {
  const html = path.join(os.tmpdir(), `ulu-compartir-${process.pid}-${ancho}x${alto}.html`);
  fs.writeFileSync(html, `<!doctype html><html lang="es"><meta charset="utf-8">${cuerpo}${PINTAR}</html>`);
  // Visible pero fuera de la pantalla: una ventana oculta no pinta fotogramas y la captura se quedaría esperando.
  const win = new BrowserWindow({ x: -5000, y: -5000, width: 800, height: 600, show: true, frame: false, skipTaskbar: true, focusable: false });
  const dbg = win.webContents.debugger;
  try {
    // Con el protocolo de DevTools la página mide exactamente ancho×alto a escala 1, aunque la pantalla
    // sea más pequeña (una ventana normal u offscreen se recorta al tamaño del monitor).
    // Primero la página: emular el tamaño sobre una ventana todavía vacía hace caer Electron.
    await win.loadFile(html);
    dbg.attach('1.3');
    await dbg.sendCommand('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: 1, mobile: false });
    await win.webContents.executeJavaScript('document.fonts.ready.then(() => new Promise((r) => setTimeout(r, 300)))');
    const { data } = await dbg.sendCommand('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: ancho, height: alto, scale: 1 },
    });
    fs.writeFileSync(archivo, Buffer.from(data, 'base64'));
    console.log(`${path.relative(RAIZ, archivo)}  ${ancho}×${alto}`);
  } finally {
    if (dbg.isAttached()) dbg.detach();
    win.destroy();
    fs.rmSync(html, { force: true });
  }
}

app.disableHardwareAcceleration(); // dibujo por software: el mismo resultado en cualquier PC
app.on('window-all-closed', () => {}); // entre imagen e imagen no hay ventanas: que no se cierre la app
app.whenReady().then(async () => {
  fs.mkdirSync(SALIDA, { recursive: true });
  await dibujar(ESTADO, 1080, 1920, path.join(SALIDA, 'estado.png'));
  await dibujar(VISTA_PREVIA, 1200, 630, path.join(SALIDA, 'vista-previa.png'));
  app.exit(0);
}).catch((err) => {
  console.error(err);
  app.exit(1);
});
