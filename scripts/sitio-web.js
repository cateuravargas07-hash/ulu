'use strict';

// Monta la web publicable en una carpeta: web/ + el búho de la app + la fuente Nunito con su licencia
// (lo mismo que sirve `npm run web` en local y que publica el workflow de GitHub Pages).
// Uso: node scripts/sitio-web.js [carpeta]   (por defecto, sitio-web/)

const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const FUENTE = path.join(RAIZ, 'node_modules', '@fontsource-variable', 'nunito');
const destino = path.resolve(process.argv[2] || path.join(RAIZ, 'sitio-web'));

const ARCHIVOS = [
  [path.join(RAIZ, 'web', 'index.html'), 'index.html'],
  [path.join(RAIZ, 'web', 'estilo.css'), 'estilo.css'],
  [path.join(RAIZ, 'web', 'web.js'), 'web.js'],
  [path.join(RAIZ, 'web', 'capturas'), 'capturas'],
  [path.join(RAIZ, 'web', 'compartir'), 'compartir'],
  [path.join(RAIZ, 'web', 'icono.png'), 'icono.png'],
  [path.join(RAIZ, 'src', 'renderer', 'buho.js'), 'buho.js'],
  [path.join(FUENTE, 'files', 'nunito-latin-wght-normal.woff2'), 'nunito.woff2'],
  [path.join(FUENTE, 'LICENSE'), 'nunito-LICENSE.txt'],
];

fs.rmSync(destino, { recursive: true, force: true });
fs.mkdirSync(destino, { recursive: true });
for (const [origen, nombre] of ARCHIVOS) {
  fs.cpSync(origen, path.join(destino, nombre), { recursive: true });
}
console.log(`Web montada en ${path.relative(RAIZ, destino) || destino}`);
