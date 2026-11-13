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
  existenUsuarios: () => ipcRenderer.invoke('existen-usuarios'),
  listarUsuarios: () => ipcRenderer.invoke('listar-usuarios'),
  crearUsuarioPorManager: (u: string, p: string, rol: 'manager' | 'empleado') => ipcRenderer.invoke('crear-usuario-manager', u, p, rol),
  eliminarUsuario: (id: number) => ipcRenderer.invoke('eliminar-usuario', id),
  configurarPrimerArranque: (u: string, p: string, cod: string) => ipcRenderer.invoke('configurar-primer-arranque', u, p, cod),
  actualizarCodigoEmpleados: (cod: string) => ipcRenderer.invoke('actualizar-codigo-empleados', cod),
});