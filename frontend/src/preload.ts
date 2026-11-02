import { contextBridge, ipcRenderer } from 'electron';

// Expone una API segura hacia el entorno de React (window.api)
contextBridge.exposeInMainWorld('api', {
  ping: () => ipcRenderer.invoke('ping'),
  sincronizarCatalogo: () => ipcRenderer.invoke('sincronizar-catalogo'),
  buscarProducto: (codigo: string) => ipcRenderer.invoke('buscar-producto', codigo),
});