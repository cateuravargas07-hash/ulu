'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('vista', {
  pedirEstado: () => ipcRenderer.invoke('estado'),
  alEstado: (fn) => ipcRenderer.on('estado', (_e, s) => fn(s)),
  accion: (nombre) => ipcRenderer.send('accion', nombre),
  guardarAjustes: (parcial) => ipcRenderer.invoke('ajustes:guardar', parcial),
  terminarDescanso: (resultado) => ipcRenderer.send('descanso:fin', resultado),
});
