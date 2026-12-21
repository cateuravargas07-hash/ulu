'use strict';

// Solo para desarrollo: con VISTA_CAPTURA=<carpeta> recorre las pantallas,
// guarda un PNG de cada una y cierra la app.
const { app } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async function capturar({ ventanaPrincipal, ventanaDescanso, abrirDescanso }) {
  const carpeta = process.env.VISTA_CAPTURA;
  const guardar = async (win, nombre) => {
    const img = await win.webContents.capturePage();
    fs.writeFileSync(path.join(carpeta, `${nombre}.png`), img.toPNG());
    const vp = await js(win, '[innerWidth, innerHeight]');
    console.log(`[captura] ${nombre} ventana=${JSON.stringify(win.getBounds())} viewport=${vp} completa=${win.isFullScreen()}`);
  };
  const js = (win, codigo) => win.webContents.executeJavaScript(codigo);

  try {
    await esperar(700);
    await guardar(ventanaPrincipal(), '1-splash');
    await esperar(1800);
    await guardar(ventanaPrincipal(), '2-bienvenida');
    await esperar(2700);
    await guardar(ventanaPrincipal(), '3-bienvenida-b');

    await js(ventanaPrincipal(), "document.querySelector('#btn-empezar').click()");
    await esperar(600);
    await js(ventanaPrincipal(), "Buho.ponerNivel(document.querySelector('#inicio-buho'), .55)");
    await guardar(ventanaPrincipal(), '4-inicio');

    await js(ventanaPrincipal(), "document.querySelector('#btn-ajustes').click()");
    await esperar(600);
    await guardar(ventanaPrincipal(), '5-ajustes');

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
    await guardar(ventanaPrincipal(), '9-ajustes-completa');
    await js(ventanaPrincipal(), "document.querySelector('#btn-listo').click()");
    await esperar(600);
    await guardar(ventanaPrincipal(), '10-inicio-completa');
    abrirDescanso();
    ventanaDescanso().setIgnoreMouseEvents(true); // que tus clics reales no lo cierren
    await esperar(7500);
    await guardar(ventanaDescanso(), '11-descanso-completa');
    await js(ventanaDescanso(), "salir('saltado')");
    await js(ventanaPrincipal(), "document.querySelector('#btn-tamano').click()");
    await esperar(1500);
    await guardar(ventanaPrincipal(), '12-vuelta-movil');
  } catch (err) {
    console.error('Fallo en la captura:', err);
  } finally {
    app.exit(0);
  }
};
