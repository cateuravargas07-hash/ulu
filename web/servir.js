'use strict';

// Servidor local para ver la web: `npm run web` y abre http://localhost:4321
// Sirve web/ y, en dos rutas fijas, el búho y la fuente de la propia app,
// así la web y la app comparten el mismo dibujo sin copias.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PUERTO = Number(process.env.PUERTO) || 4321;
const RAIZ = __dirname;
const EXTRA = {
  '/buho.js': path.join(__dirname, '..', 'src', 'renderer', 'buho.js'),
  '/nunito.woff2': path.join(__dirname, '..', 'node_modules', '@fontsource-variable', 'nunito', 'files', 'nunito-latin-wght-normal.woff2'),
};
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

http.createServer((pet, res) => {
  const ruta = decodeURIComponent(new URL(pet.url, 'http://x').pathname);
  let archivo = EXTRA[ruta] ?? path.join(RAIZ, ruta === '/' ? 'index.html' : ruta);
  // Nada fuera de web/ salvo las rutas fijas de arriba.
  if (!EXTRA[ruta] && !path.resolve(archivo).startsWith(RAIZ + path.sep)) archivo = '';
  fs.readFile(archivo, (err, datos) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('No encontrado');
      return;
    }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(archivo)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(datos);
  });
}).listen(PUERTO, '127.0.0.1', () => console.log(`Web de Descansa la Vista en http://localhost:${PUERTO}`));
