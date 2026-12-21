'use strict';

// Arranque con el sistema en Linux. En Windows y macOS lo hace Electron (setLoginItemSettings), pero en Linux
// no hace nada: allí la norma (XDG Autostart) es dejar un archivo .desktop en ~/.config/autostart.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

/** Dónde va el .desktop: $XDG_CONFIG_HOME/autostart, o ~/.config/autostart. */
function rutaDesktop(env = process.env, home = os.homedir()) {
  return path.join(env.XDG_CONFIG_HOME || path.join(home, '.config'), 'autostart', 'ulu.desktop');
}

/** Un argumento de Exec= entre comillas, con lo que la especificación pide escapar (" ` $ \). */
const citar = (arg) => `"${String(arg).replace(/["`$\\]/g, '\\$&')}"`;

/** Contenido del archivo .desktop que abre `ejecutable` con `args` al iniciar sesión. */
function contenidoDesktop(ejecutable, args = []) {
  return [
    '[Desktop Entry]',
    'Type=Application',
    'Name=Ulu',
    'Comment=El búho que te avisa para descansar la vista',
    `Exec=${[ejecutable, ...args].map(citar).join(' ')}`,
    'Terminal=false',
    'X-GNOME-Autostart-enabled=true',
    '',
  ].join('\n');
}

/**
 * Activa o quita el arranque. `ejecutable` debe ser una ruta estable: en un AppImage, process.execPath apunta a
 * un montaje temporal que desaparece al cerrar, así que se usa $APPIMAGE (la ruta del propio archivo .AppImage).
 */
function aplicarLinux(activo, ejecutable, args, ruta = rutaDesktop()) {
  if (!activo) {
    fs.rmSync(ruta, { force: true });
    return;
  }
  fs.mkdirSync(path.dirname(ruta), { recursive: true });
  fs.writeFileSync(ruta, contenidoDesktop(ejecutable, args));
}

module.exports = { rutaDesktop, contenidoDesktop, aplicarLinux };
