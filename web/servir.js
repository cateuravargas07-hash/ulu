'use strict';

// Servidor local para ver la web: `npm run web` y abre http://localhost:4321
// Sirve web/ y, en rutas fijas, el búho y la fuente de la propia app (así la web y la app comparten
// el mismo dibujo sin copias) y lo último de `npm run empaquetar` (release/) en /descargas/.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PUERTO = Number(process.env.PUERTO) || 4321;
const RAIZ = __dirname;
const EXTRA = {
  '/buho.js': path.join(__dirname, '..', 'src', 'renderer', 'buho.js'),
  '/nunito.woff2': path.join(__dirname, '..', 'node_modules', '@fontsource-variable', 'nunito', 'files', 'nunito-latin-wght-normal.woff2'),
  '/descargas/Ulu-Setup.exe': path.join(__dirname, '..', 'release', 'Ulu-Setup.exe'),
  '/descargas/Ulu-Portable.zip': path.join(__dirname, '..', 'release', 'Ulu-Portable.zip'),
  '/descargas/Ulu-Linux-x86_64.AppImage': path.join(__dirname, '..', 'release', 'Ulu-Linux-x86_64.AppImage'),
};
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.exe': 'application/vnd.microsoft.portable-executable',
  '.zip': 'application/zip',
};
const DESCARGAS = new Set(['.exe', '.zip', '.AppImage']);

http.createServer((pet, res) => {
  const ruta = decodeURIComponent(new URL(pet.url, 'http://x').pathname);
  let archivo = EXTRA[ruta] ?? path.join(RAIZ, ruta === '/' ? 'index.html' : ruta);
  // Nada fuera de web/ salvo las rutas fijas de arriba.
  if (!EXTRA[ruta] && !path.resolve(archivo).startsWith(RAIZ + path.sep)) archivo = '';
  fs.stat(archivo, (err, info) => {
    if (err || !info.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('No encontrado');
      return;
    }
    const ext = path.extname(archivo);
    const cabeceras = { 'Content-Type': TIPOS[ext] ?? 'application/octet-stream', 'Content-Length': info.size, 'Cache-Control': 'no-store' };
    if (DESCARGAS.has(ext)) cabeceras['Content-Disposition'] = `attachment; filename="${path.basename(archivo)}"`;
    res.writeHead(200, cabeceras);
    if (pet.method === 'HEAD') return res.end();
    fs.createReadStream(archivo).pipe(res); // en trozos: el instalador pesa más de 100 MB
  });
}).listen(PUERTO, '127.0.0.1', () => console.log(`Web de Ulu en http://localhost:${PUERTO}`));
