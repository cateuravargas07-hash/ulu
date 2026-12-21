'use strict';

const { execFile } = require('node:child_process');

// ¿Es mal momento para interrumpir? Se pregunta a Windows solo cuando toca
// descansar (no cada segundo), con un PowerShell corto:
//  - SHQueryUserNotificationState: el mismo dato que usa Windows para callar
//    sus notificaciones (app a pantalla completa, juego, presentación).
//  - El registro de privacidad del micrófono: si alguna app lo tiene abierto
//    ahora mismo (LastUsedTimeStop = 0), estás en una llamada o grabando.

const SCRIPT = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -Namespace DV -Name N -MemberDefinition '[DllImport("shell32.dll")] public static extern int SHQueryUserNotificationState(out int s);'
$s = 0; [void][DV.N]::SHQueryUserNotificationState([ref]$s)
$mic = $false
$raiz = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\microphone'
foreach ($k in @(Get-ChildItem $raiz) + @(Get-ChildItem "$raiz\NonPackaged")) {
  $p = Get-ItemProperty $k.PSPath
  if ($p.LastUsedTimeStart -and $p.LastUsedTimeStop -eq 0) { $mic = $true }
}
"{""estado"":$s,""micro"":$($mic.ToString().ToLower())}"
`;

// Valores de QUERY_USER_NOTIFICATION_STATE que significan "no molestes".
const MOTIVOS = {
  2: 'pantalla completa', // QUNS_BUSY
  3: 'un juego', // QUNS_RUNNING_D3D_FULL_SCREEN
  4: 'una presentación', // QUNS_PRESENTATION_MODE
};

const LIBRE = Object.freeze({ ocupado: false, motivo: null });

/** Traduce la salida del script. Ante cualquier cosa rara, "libre": mejor avisar de más que nunca. */
function interpretar(salida) {
  let datos;
  try {
    datos = JSON.parse(String(salida).trim());
  } catch {
    return LIBRE;
  }
  if (datos?.micro === true) return { ocupado: true, motivo: 'una llamada' };
  const motivo = MOTIVOS[datos?.estado];
  return motivo ? { ocupado: true, motivo } : LIBRE;
}

/** @returns {Promise<{ocupado: boolean, motivo: string|null}>} */
function comprobarOcupado() {
  if (process.platform !== 'win32') return Promise.resolve(LIBRE);
  const codificado = Buffer.from(SCRIPT, 'utf16le').toString('base64');
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', codificado],
      { timeout: 8000, windowsHide: true },
      (err, salida) => resolve(err ? LIBRE : interpretar(salida)),
    );
  });
}

module.exports = { comprobarOcupado, interpretar };
