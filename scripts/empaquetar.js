'use strict';

// Construye Ulu para el sistema en el que se ejecuta (x64): Windows o Linux.
//
// Uso:  npm run empaquetar
// Sale, en release/ (no va a git), con nombres fijos (así .../releases/latest/download/<nombre> siempre funciona):
//   En Windows:
//     Ulu-Setup.exe              el instalador
//     Ulu-Portable.zip           la carpeta Ulu\ lista para abrir, sin instalar (para quien tenga Smart App Control)
//   En Linux (beta):
//     Ulu-Linux-x86_64.AppImage  un solo archivo: se le da permiso de ejecución y se abre
//   Y siempre:
//     SHA256SUMS.txt             las huellas, para comprobar que la descarga no se ha alterado
//   NOTAS.md        las novedades de esta versión, sacadas de CHANGELOG.md (texto de la release de GitHub)
//
// El instalador:
//  - instala solo para el usuario (%LOCALAPPDATA%\Programs), sin pedir administrador, y abre la app al acabar;
//  - crea accesos directos en el menú Inicio y el escritorio, con el icono del búho;
//  - al desinstalar no borra tus ajustes ni estadísticas (%APPDATA%\Ulu);
//  - no está firmado (no hay certificado): SmartScreen avisará la primera vez.
//
// Misma receta que el instalador de Cosmos: se usa el electron.exe del proyecto SIN modificar
// (signAndEditExecutable: false), porque Smart App Control bloquea un .exe editado que no conoce.
//
// Por qué hay versión portable: el instalador es un .exe nuevo en cada versión, sin firma ni historial, y
// Smart App Control puede bloquearlo (sin botón de «ejecutar de todas formas»). En el .zip solo hay archivos
// de Electron sin tocar, que Windows ya conoce, más los .js de Ulu, que no son ejecutables.

const { execFileSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const SALIDA = path.join(RAIZ, 'release');
const ICONO = path.join(RAIZ, 'build', 'icono.ico');
const ICONO_LINUX = path.join(RAIZ, 'build', 'icono.png'); // 512 px, va en git (en Linux no se dibuja: no hay pantalla en CI)
const NSH = path.join(RAIZ, 'build', 'instalador.nsh');
const ELECTRON_DIST = path.join(RAIZ, 'node_modules', 'electron', 'dist');
const WINDOWS = process.platform === 'win32';
const EJECUTABLE_ELECTRON = path.join(ELECTRON_DIST, WINDOWS ? 'electron.exe' : 'electron');
const APPIMAGE = 'Ulu-Linux-x86_64.AppImage';
const CHANGELOG = path.join(RAIZ, 'CHANGELOG.md');
// El tar de Windows (bsdtar) sabe hacer .zip; el de Git Bash (GNU tar) no.
const TAR = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');

const LEEME_PORTABLE = `Ulu · versión portable
======================

Abre Ulu.exe. Ulu se va a la bandeja, junto al reloj (el búho azul).
El archivo Ulu.exe lleva el icono de Electron: es a propósito, para que Windows lo reconozca.

- Deja esta carpeta donde quieras tenerla (por ejemplo en Documentos) antes de abrirla:
  si activas «Iniciar con Windows», se apunta esta ubicación. Si la mueves, ábrela una vez
  desde el sitio nuevo y se vuelve a apuntar.
- Tus ajustes se guardan en %APPDATA%\\Ulu, no en esta carpeta.
- Para quitarla: desactiva «Iniciar con Windows» en Ajustes, sal (clic derecho en el búho → Salir)
  y borra la carpeta.

Licencia: MIT (LICENSE.txt). Electron y Chromium: LICENSE.electron.txt y LICENSES.chromium.html.
`;

/** SHA-256 de un archivo, en hexadecimal. */
const huellaDe = (archivo) => crypto.createHash('sha256').update(fs.readFileSync(archivo)).digest('hex');

/** La sección de CHANGELOG.md de esta versión (sin su título), o error si no existe: no se publica sin notas. */
function notasDeVersion(version) {
  // Sin \r: en GitHub Actions (Windows) git saca los textos con saltos de línea CRLF.
  const texto = fs.readFileSync(CHANGELOG, 'utf8').replace(/\r\n/g, '\n');
  const inicio = texto.indexOf(`## ${version}\n`);
  if (inicio < 0) throw new Error(`CHANGELOG.md no tiene la sección "## ${version}"`);
  const cuerpo = texto.slice(inicio).split('\n').slice(1).join('\n');
  const fin = cuerpo.search(/^## /m);
  return (fin < 0 ? cuerpo : cuerpo.slice(0, fin)).trim() + '\n';
}

async function main() {
  if (!WINDOWS && process.platform !== 'linux') throw new Error('Ulu se construye en Windows o en Linux.');
  const pkg = require(path.join(RAIZ, 'package.json'));
  const versionElectron = require(path.join(RAIZ, 'node_modules', 'electron', 'package.json')).version;
  if (!fs.existsSync(EJECUTABLE_ELECTRON)) throw new Error(`Falta ${path.basename(EJECUTABLE_ELECTRON)}: ejecuta npm install.`);
  // En GitHub Actions la etiqueta (v1.1.0) tiene que coincidir con package.json.
  const etiqueta = process.env.GITHUB_REF_TYPE === 'tag' ? process.env.GITHUB_REF_NAME : null;
  if (etiqueta && etiqueta !== `v${pkg.version}`) throw new Error(`La etiqueta ${etiqueta} no coincide con la versión ${pkg.version}`);
  const notas = notasDeVersion(pkg.version);

  // 1. Tests: no se empaqueta nada roto.
  console.log('Tests…');
  execFileSync(process.execPath, ['--test', ...fs.readdirSync(path.join(RAIZ, 'tests')).map((f) => path.join('tests', f))], { cwd: RAIZ, stdio: 'inherit' });

  fs.rmSync(SALIDA, { recursive: true, force: true });
  const entregas = WINDOWS ? await construirWindows(pkg, versionElectron) : await construirLinux(pkg, versionElectron);

  const huellas = entregas.map((f) => ({ archivo: f, huella: huellaDe(f) }));
  fs.writeFileSync(path.join(SALIDA, 'SHA256SUMS.txt'), huellas.map((e) => `${e.huella}  ${path.basename(e.archivo)}\n`).join(''));
  fs.writeFileSync(path.join(SALIDA, 'NOTAS.md'), notas);

  console.log(`\nListo (Ulu ${pkg.version}):`);
  for (const { archivo, huella } of huellas) {
    console.log(`  ${path.relative(RAIZ, archivo)}  (${(fs.statSync(archivo).size / 1048576).toFixed(1)} MB)  ${huella}`);
  }
  console.log(`  release${path.sep}SHA256SUMS.txt`);
  console.log(`  release${path.sep}NOTAS.md`);
}

/** Lo común a los dos sistemas: qué archivos lleva la app y cómo se empaqueta. */
function configComun(pkg, versionElectron) {
  return {
    appId: 'com.adrian.ulu', // el mismo que APP_ID en main.js
    productName: 'Ulu',
    copyright: `© ${new Date().getFullYear()} ${pkg.author}`,
    electronVersion: versionElectron,
    electronDist: ELECTRON_DIST,
    directories: { output: 'release', buildResources: 'build' },
    // Solo lo que la app necesita; las dependencias de producción (la fuente Nunito) las añade electron-builder.
    files: ['src/**/*', 'scripts/capturar.js', 'package.json'],
    extraFiles: [{ from: 'LICENSE', to: 'LICENSE.txt' }], // la licencia de Ulu, junto a la de Electron
    // Sin asar: con asar, electron-builder escribe su "integridad" DENTRO del .exe, y un .exe modificado
    // es justo lo que Smart App Control bloquea.
    asar: false,
    npmRebuild: false,
    nodeGypRebuild: false,
  };
}

/** Linux (beta): un AppImage, que funciona en casi cualquier distribución sin instalar nada. */
async function construirLinux(pkg, versionElectron) {
  const { build, Platform, Arch } = require('electron-builder');
  const archivos = await build({
    projectDir: RAIZ,
    targets: Platform.LINUX.createTarget('AppImage', Arch.x64),
    publish: 'never',
    config: {
      ...configComun(pkg, versionElectron),
      linux: {
        icon: path.relative(RAIZ, ICONO_LINUX),
        category: 'Utility',
        executableName: 'ulu',
        synopsis: 'El búho que te avisa para descansar la vista',
        desktop: { entry: { Name: 'Ulu' } },
      },
      appImage: { artifactName: APPIMAGE },
    },
  });
  return [archivos.find((f) => f.endsWith('.AppImage'))];
}

/** Windows: instalador NSIS y versión portable en .zip. */
async function construirWindows(pkg, versionElectron) {
  // Icono (.ico) dibujado por Electron. Sin ELECTRON_RUN_AS_NODE, que VS Code mete y haría arrancar Node.
  // También el .png de Linux, para que el de git no se quede atrás si cambia el dibujo.
  const entorno = { ...process.env };
  delete entorno.ELECTRON_RUN_AS_NODE;
  for (const salida of [ICONO, ICONO_LINUX]) {
    execFileSync(EJECUTABLE_ELECTRON, [path.join(RAIZ, 'scripts', 'icono-ico.js'), salida], { cwd: RAIZ, env: entorno, stdio: 'inherit' });
  }

  const { build, Platform, Arch } = require('electron-builder');
  // El desinstalador: electron-builder lo saca EJECUTANDO un instalador temporal sin firmar, y con Smart App
  // Control activado Windows no lo deja (spawn UNKNOWN). Su lector de macOS Catalina lo extrae del .exe sin
  // ejecutar nada: se le pide ese camino. Solo afecta a este paso.
  require('app-builder-lib/out/util/macosVersion').isMacOsCatalina = () => true;

  const archivos = await build({
    projectDir: RAIZ,
    targets: Platform.WINDOWS.createTarget('nsis', Arch.x64),
    publish: 'never',
    config: {
      ...configComun(pkg, versionElectron),
      extraResources: [{ from: 'build/icono.ico', to: 'icono.ico' }],
      win: {
        icon: 'build/icono.ico',
        target: [{ target: 'nsis', arch: ['x64'] }],
        signAndEditExecutable: false, // ver arriba: Smart App Control
        forceCodeSigning: false,
      },
      nsis: {
        artifactName: 'Ulu-Setup.${ext}',
        oneClick: true,
        perMachine: false,
        runAfterFinish: true,
        createDesktopShortcut: true,
        createStartMenuShortcut: true,
        shortcutName: 'Ulu',
        deleteAppDataOnUninstall: false,
        installerIcon: 'build/icono.ico',
        uninstallerIcon: 'build/icono.ico',
        uninstallDisplayName: 'Ulu · descansa la vista',
        include: path.relative(RAIZ, NSH),
      },
    },
  });

  const instalador = archivos.find((f) => f.endsWith('.exe'));

  // Versión portable: la misma carpeta que mete el instalador, llamada Ulu\ y comprimida.
  const carpeta = path.join(SALIDA, 'Ulu');
  fs.renameSync(path.join(SALIDA, 'win-unpacked'), carpeta);
  fs.writeFileSync(path.join(carpeta, 'LEEME.txt'), LEEME_PORTABLE.replace(/\n/g, '\r\n'));
  const portable = path.join(SALIDA, 'Ulu-Portable.zip');
  execFileSync(TAR, ['-a', '-c', '-f', path.basename(portable), 'Ulu'], { cwd: SALIDA, stdio: 'inherit' });
  // El .exe de dentro tiene que seguir siendo el de Electron, byte a byte (ver arriba).
  if (huellaDe(path.join(carpeta, 'Ulu.exe')) !== huellaDe(path.join(ELECTRON_DIST, 'electron.exe'))) {
    throw new Error('Ulu.exe ya no es el electron.exe original: Smart App Control lo bloquearía');
  }

  return [instalador, portable];
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
