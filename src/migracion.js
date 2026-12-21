'use strict';

const fs = require('node:fs');
const path = require('node:path');

// La app se llamaba «Descansa la Vista» y guardaba sus datos en %APPDATA%\Descansa la Vista.
// Ahora se llama Ulu (%APPDATA%\Ulu). La primera vez se COPIAN los ajustes y las
// estadísticas: la carpeta vieja no se toca, por si hiciera falta volver atrás.
const CARPETA_ANTIGUA = 'Descansa la Vista';
const ARCHIVOS = ['ajustes.json', 'estadisticas.json'];

/**
 * @param {string} carpetaNueva la userData actual (…\AppData\Roaming\Ulu)
 * @returns {string[]} los archivos copiados (vacío si no había nada que migrar)
 */
function migrarDatosAntiguos(carpetaNueva) {
  const antigua = path.join(path.dirname(carpetaNueva), CARPETA_ANTIGUA);
  // Si Ulu ya tiene datos propios, nunca se pisan.
  if (ARCHIVOS.some((f) => fs.existsSync(path.join(carpetaNueva, f)))) return [];
  const copiados = [];
  for (const f of ARCHIVOS) {
    const origen = path.join(antigua, f);
    if (!fs.existsSync(origen)) continue;
    fs.mkdirSync(carpetaNueva, { recursive: true });
    fs.copyFileSync(origen, path.join(carpetaNueva, f));
    copiados.push(f);
  }
  return copiados;
}

module.exports = { migrarDatosAntiguos, CARPETA_ANTIGUA };
