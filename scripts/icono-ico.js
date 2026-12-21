'use strict';

// Crea el .ico de Windows con el búho de src/icono.js, dibujado en cada tamaño
// (no reescalado), para que se vea nítido en el escritorio, el menú Inicio y
// "Agregar o quitar programas". Con una salida .png hace el icono de Linux (512 px, el que pide el AppImage).
// Uso: electron scripts/icono-ico.js <salida.ico|salida.png>   (sin ELECTRON_RUN_AS_NODE)
const { app } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { crearIcono } = require('../src/icono');

const salida = process.argv.at(-1);
if (!/\.(ico|png)$/i.test(salida)) {
  console.error('Uso: electron scripts/icono-ico.js <salida.ico|salida.png>');
  process.exit(1);
}

const TAMANOS = [16, 24, 32, 48, 64, 128, 256];

/** BMP de icono: cabecera BITMAPINFOHEADER, píxeles BGRA de abajo arriba y máscara AND vacía. */
function bmpDeIcono(bgra, n) {
  const cab = Buffer.alloc(40);
  cab.writeUInt32LE(40, 0);
  cab.writeInt32LE(n, 4);
  cab.writeInt32LE(n * 2, 8); // alto doble: color + máscara
  cab.writeUInt16LE(1, 12);
  cab.writeUInt16LE(32, 14);
  cab.writeUInt32LE(n * n * 4, 20);
  const pix = Buffer.alloc(n * n * 4);
  for (let y = 0; y < n; y++) bgra.copy(pix, (n - 1 - y) * n * 4, y * n * 4, (y + 1) * n * 4);
  const mascara = Buffer.alloc(Math.ceil(n / 32) * 4 * n); // la transparencia la da el alfa
  return Buffer.concat([cab, pix, mascara]);
}

app.whenReady().then(() => {
  if (/\.png$/i.test(salida)) {
    fs.mkdirSync(path.dirname(path.resolve(salida)), { recursive: true });
    fs.writeFileSync(salida, crearIcono('activo', 512).toPNG({ scaleFactor: 1 }));
    console.log(`Icono: ${salida}`);
    app.exit(0);
    return;
  }
  // Los pequeños como BMP (lo entiende cualquier parte de Windows); el de 256 como PNG.
  const imagenes = TAMANOS.map((n) => {
    const img = crearIcono('activo', n);
    return n >= 256 ? img.toPNG({ scaleFactor: 1 }) : bmpDeIcono(img.toBitmap({ scaleFactor: 1 }), n);
  });

  const cabecera = Buffer.alloc(6 + 16 * TAMANOS.length);
  cabecera.writeUInt16LE(1, 2); // tipo: icono
  cabecera.writeUInt16LE(TAMANOS.length, 4);
  let desplazamiento = cabecera.length;
  TAMANOS.forEach((n, i) => {
    const e = 6 + 16 * i;
    cabecera.writeUInt8(n >= 256 ? 0 : n, e); // 256 se escribe como 0
    cabecera.writeUInt8(n >= 256 ? 0 : n, e + 1);
    cabecera.writeUInt16LE(1, e + 4); // planos
    cabecera.writeUInt16LE(32, e + 6); // bits por píxel
    cabecera.writeUInt32LE(imagenes[i].length, e + 8);
    cabecera.writeUInt32LE(desplazamiento, e + 12);
    desplazamiento += imagenes[i].length;
  });

  fs.mkdirSync(path.dirname(path.resolve(salida)), { recursive: true });
  fs.writeFileSync(salida, Buffer.concat([cabecera, ...imagenes]));
  console.log(`Icono: ${salida}`);
  app.exit(0);
});
