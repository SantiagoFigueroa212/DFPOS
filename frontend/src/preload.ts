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
  obtenerCierreCaja: () => ipcRenderer.invoke('obtener-cierre-caja'),
  guardarCierreCaja: (usuario: string, datos: any) => ipcRenderer.invoke('guardar-cierre-caja', usuario, datos),
  imprimirTicket: (ticketData: any) => ipcRenderer.invoke('imprimir-ticket', ticketData),
  imprimirCierre: (datosCierre: any) => ipcRenderer.invoke('imprimir-cierre', datosCierre),
});