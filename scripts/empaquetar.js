'use strict';

// Construye el instalador de Windows (x64) en local.
//
// Uso:  npm run empaquetar
// Sale: release/Descansa-la-Vista-<versión>-Setup.exe   (release/ no va a git)
//
// El instalador:
//  - instala solo para el usuario (%LOCALAPPDATA%\Programs), sin pedir administrador, y abre la app al acabar;
//  - crea accesos directos en el menú Inicio y el escritorio, con el icono del búho;
//  - al desinstalar no borra tus ajustes ni estadísticas (%APPDATA%\Descansa la Vista);
//  - no está firmado (no hay certificado): SmartScreen avisará la primera vez.
//
// Misma receta que el instalador de Cosmos: se usa el electron.exe del proyecto SIN modificar
// (signAndEditExecutable: false), porque Smart App Control bloquea un .exe editado que no conoce.

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const SALIDA = path.join(RAIZ, 'release');
const ICONO = path.join(RAIZ, 'build', 'icono.ico');
const NSH = path.join(RAIZ, 'build', 'instalador.nsh');
const ELECTRON_DIST = path.join(RAIZ, 'node_modules', 'electron', 'dist');

async function main() {
  if (process.platform !== 'win32') throw new Error('El instalador de Windows se construye en Windows.');
  const pkg = require(path.join(RAIZ, 'package.json'));
  const versionElectron = require(path.join(RAIZ, 'node_modules', 'electron', 'package.json')).version;
  if (!fs.existsSync(path.join(ELECTRON_DIST, 'electron.exe'))) throw new Error('Falta electron.exe: ejecuta npm install.');

  // 1. Tests: no se empaqueta nada roto.
  console.log('Tests…');
  execFileSync(process.execPath, ['--test', ...fs.readdirSync(path.join(RAIZ, 'tests')).map((f) => path.join('tests', f))], { cwd: RAIZ, stdio: 'inherit' });

  // 2. Icono (.ico) dibujado por Electron. Sin ELECTRON_RUN_AS_NODE, que VS Code mete y haría arrancar Node.
  const entorno = { ...process.env };
  delete entorno.ELECTRON_RUN_AS_NODE;
  execFileSync(path.join(ELECTRON_DIST, 'electron.exe'), [path.join(RAIZ, 'scripts', 'icono-ico.js'), ICONO], { cwd: RAIZ, env: entorno, stdio: 'inherit' });

  // 3. Instalador.
  fs.rmSync(SALIDA, { recursive: true, force: true });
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
      appId: 'com.adrian.descansa-vista', // el mismo que app.setAppUserModelId en main.js
      productName: 'Descansa la Vista',
      copyright: `© ${new Date().getFullYear()} ${pkg.author}`,
      electronVersion: versionElectron,
      electronDist: ELECTRON_DIST,
      directories: { output: 'release', buildResources: 'build' },
      // Solo lo que la app necesita; las dependencias de producción (la fuente Nunito) las añade electron-builder.
      files: ['src/**/*', 'scripts/capturar.js', 'package.json'],
      extraResources: [{ from: 'build/icono.ico', to: 'icono.ico' }],
      // Sin asar: con asar, electron-builder escribe su "integridad" DENTRO del .exe, y un .exe modificado
      // es justo lo que Smart App Control bloquea.
      asar: false,
      npmRebuild: false,
      nodeGypRebuild: false,
      win: {
        icon: 'build/icono.ico',
        target: [{ target: 'nsis', arch: ['x64'] }],
        signAndEditExecutable: false, // ver arriba: Smart App Control
        forceCodeSigning: false,
      },
      nsis: {
        artifactName: 'Descansa-la-Vista-${version}-Setup.${ext}',
        oneClick: true,
        perMachine: false,
        runAfterFinish: true,
        createDesktopShortcut: true,
        createStartMenuShortcut: true,
        shortcutName: 'Descansa la Vista',
        deleteAppDataOnUninstall: false,
        installerIcon: 'build/icono.ico',
        uninstallerIcon: 'build/icono.ico',
        uninstallDisplayName: 'Descansa la Vista',
        include: path.relative(RAIZ, NSH),
      },
    },
  });

  console.log('\nListo:');
  for (const f of archivos) {
    if (f.endsWith('.exe')) console.log(`  ${path.relative(RAIZ, f)}  (${(fs.statSync(f).size / 1048576).toFixed(1)} MB)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
