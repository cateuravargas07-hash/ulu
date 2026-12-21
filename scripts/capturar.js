'use strict';

// Solo para desarrollo: con VISTA_CAPTURA=<carpeta> recorre las pantallas,
// guarda un PNG de cada una y cierra la app.
const { app } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Datos de ejemplo: una semana con descansos para que se vean las barras.
 * Se llama antes de arrancar, con la carpeta de datos temporal de la captura.
 */
function sembrarDatos(carpeta, { muchosSaltados = false } = {}) {
  fs.rmSync(carpeta, { recursive: true, force: true });
  fs.mkdirSync(carpeta, { recursive: true });
  const dias = {};
  const hechos = [5, 7, 3, 8, 6, 2, 3];
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    dias[d.toLocaleDateString('sv')] = { hechos: hechos[i], saltados: muchosSaltados ? hechos[i] : i % 3 === 0 ? 1 : 0 };
  }
  fs.writeFileSync(path.join(carpeta, 'estadisticas.json'), JSON.stringify({ dias }));
}

/**
 * capturePage falla con UnknownVizError si la ventana aún no se ha pintado
 * (o la GPU va justa, como en Iris Xe al 150 %): se espera a que se vea,
 * se fuerza un repintado y se reintenta unas cuantas veces.
 */
async function capturarSeguro(win) {
  if (!win.isVisible()) await Promise.race([once(win, 'show'), esperar(3000)]);
  let ultimoError;
  for (let intento = 0; intento < 6; intento++) {
    try {
      win.webContents.invalidate();
      await esperar(120);
      const img = await win.webContents.capturePage();
      if (!img.isEmpty()) return img;
    } catch (err) {
      ultimoError = err;
    }
    await esperar(300);
  }
  throw ultimoError ?? new Error('Captura vacía');
}

async function capturar({ ventanaPrincipal, ventanaDescanso, abrirDescanso }) {
  const carpeta = process.env.VISTA_CAPTURA;
  // Con límite: si una ventana deja de responder (p. ej. a medio pasar a pantalla completa),
  // la captura sigue en vez de quedarse colgada para siempre.
  const js = (win, codigo) => Promise.race([
    win.webContents.executeJavaScript(codigo),
    esperar(10_000).then(() => { throw new Error(`sin respuesta: ${codigo}`); }),
  ]);
  const guardar = async (win, nombre) => {
    try {
      const img = await capturarSeguro(win);
      fs.writeFileSync(path.join(carpeta, `${nombre}.png`), img.toPNG());
      console.log(`[captura] ${nombre} ventana=${JSON.stringify(win.getBounds())} completa=${win.isFullScreen()}`);
    } catch (err) {
      console.error(`[captura] ${nombre} falló:`, err.message); // sigue con las demás
    }
  };

  // Red de seguridad: pase lo que pase, la captura acaba.
  setTimeout(() => { console.error('[captura] tiempo agotado'); app.exit(1); }, 120_000).unref();

  try {
    await esperar(700);
    await guardar(ventanaPrincipal(), '1-splash');
    await esperar(1800);
    await guardar(ventanaPrincipal(), '2-bienvenida');
    await esperar(2700);
    await guardar(ventanaPrincipal(), '3-bienvenida-b');

    await js(ventanaPrincipal(), "document.querySelector('#btn-empezar').click()");
    await esperar(600);
    for (const [nivel, nombre] of [[0.05, '4-inicio-recien'], [0.55, '4-inicio'], [0.92, '4-inicio-casi']]) {
      await js(ventanaPrincipal(), `Buho.ponerNivel(document.querySelector('#inicio-buho'), ${nivel}, Buho.color(${nivel}))`);
      await guardar(ventanaPrincipal(), nombre);
    }

    await js(ventanaPrincipal(), "document.querySelector('#btn-ajustes').click()");
    await esperar(600);
    await guardar(ventanaPrincipal(), '5-ajustes');
    await js(ventanaPrincipal(), "document.querySelector('.ajustes-lista').scrollTop = 1e4");
    await esperar(300);
    await guardar(ventanaPrincipal(), '5-ajustes-abajo');
    await js(ventanaPrincipal(), "document.querySelector('#btn-listo').click()");

    abrirDescanso();
    ventanaDescanso().setIgnoreMouseEvents(true); // que tus clics reales no lo cierren
    await esperar(2000);
    await guardar(ventanaDescanso(), '6-preparacion');
    await esperar(6000);
    await guardar(ventanaDescanso(), '7-descanso');
    await js(ventanaDescanso(), 'terminar()');
    await esperar(800);
    await guardar(ventanaDescanso(), '8-descanso-fin');
    await js(ventanaDescanso(), "salir('completado')");
    await esperar(800);

    await js(ventanaPrincipal(), "document.querySelector('#btn-tamano').click()");
    await esperar(1500);
    await guardar(ventanaPrincipal(), '9-inicio-completa');
    abrirDescanso();
    ventanaDescanso().setIgnoreMouseEvents(true);
    await esperar(7500);
    await guardar(ventanaDescanso(), '10-descanso-completa');
    await js(ventanaDescanso(), "salir('saltado')");
    await esperar(800);
    await js(ventanaPrincipal(), "document.querySelector('#btn-tamano').click()");
    await esperar(1500);
    await guardar(ventanaPrincipal(), '11-vuelta-compacta');
  } catch (err) {
    console.error('Fallo en la captura:', err);
  } finally {
    app.exit(0);
  }
}

module.exports = capturar;
module.exports.sembrarDatos = sembrarDatos;
