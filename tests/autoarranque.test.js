'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { rutaDesktop, contenidoDesktop, aplicarLinux } = require('../src/autoarranque');

test('autoarranque: la ruta sigue XDG_CONFIG_HOME y, si no está, ~/.config', () => {
  assert.equal(rutaDesktop({ XDG_CONFIG_HOME: '/x/conf' }, '/home/ana'), path.join('/x/conf', 'autostart', 'ulu.desktop'));
  assert.equal(rutaDesktop({}, '/home/ana'), path.join('/home/ana', '.config', 'autostart', 'ulu.desktop'));
});

test('autoarranque: Exec lleva cada argumento entre comillas y escapa lo que pide la especificación', () => {
  const texto = contenidoDesktop('/home/ana/Apps/Mis "cosas"/Ulu $1.AppImage', ['--oculto']);
  assert.match(texto, /^\[Desktop Entry\]\n/);
  assert.ok(texto.includes('Exec="/home/ana/Apps/Mis \\"cosas\\"/Ulu \\$1.AppImage" "--oculto"\n'));
  assert.ok(texto.includes('Type=Application\n'));
  assert.ok(texto.endsWith('\n'));
});

test('autoarranque: activar crea el .desktop (y su carpeta) y desactivar lo borra', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ulu-auto-'));
  try {
    const ruta = path.join(dir, 'autostart', 'ulu.desktop');
    aplicarLinux(true, '/opt/Ulu.AppImage', ['--oculto'], ruta);
    assert.ok(fs.readFileSync(ruta, 'utf8').includes('Exec="/opt/Ulu.AppImage" "--oculto"'));
    aplicarLinux(false, '/opt/Ulu.AppImage', ['--oculto'], ruta);
    assert.equal(fs.existsSync(ruta), false);
    aplicarLinux(false, '/opt/Ulu.AppImage', ['--oculto'], ruta); // ya no está: no falla
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
