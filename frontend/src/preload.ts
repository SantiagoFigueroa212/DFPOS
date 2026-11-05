import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('api', {
  ping: () => ipcRenderer.invoke('ping'),
  sincronizarCatalogo: () => ipcRenderer.invoke('sincronizar-catalogo'),
  buscarProductosInventario: (term: string) => ipcRenderer.invoke('buscar-productos-inventario', term),
  agregarProducto: (prod: any) => ipcRenderer.invoke('agregar-producto', prod),
  editarProducto: (id: number, prod: any) => ipcRenderer.invoke('editar-producto', id, prod),
  eliminarProducto: (id: number) => ipcRenderer.invoke('eliminar-producto', id),
  registrarUsuario: (u: string, p: string, code: string) => ipcRenderer.invoke('registrar-usuario', u, p, code),
  loginUsuario: (u: string, p: string) => ipcRenderer.invoke('login-usuario', u, p),
  procesarVenta: (payload: any) => ipcRenderer.invoke('procesar-venta', payload),
  obtenerCierreCaja: (usuarioId?: number) => ipcRenderer.invoke('obtener-cierre-caja', usuarioId),
});