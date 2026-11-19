import 'dotenv/config'
import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'path';
import { initDatabase } from './database';
import { imprimirTicketRAW, imprimirTicketCierreRAW } from './printer';
import { 
  sincronizarCatalogo, 
  buscarProductosInventario, 
  agregarProductoLocal, 
  editarProductoLocal, 
  eliminarProductoLocal,
  procesarVentaLocal,
  obtenerCierreCajaActual,
  guardarCierreCaja,
  iniciarWorkerSincronizacion,
  
} from './sync';
import { registrarUsuario,
  loginUsuario,
  existenUsuarios, 
  listarUsuarios, 
  crearUsuarioPorManager,
  actualizarCodigoEmpleados,
  eliminarUsuario,
  configurarPrimerArranque,
 } from './auth';

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'Deportes Figueroa - POS',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.setMenu(null);

  mainWindow.loadFile(path.join(__dirname, '../public/index.html'));

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  initDatabase();
  iniciarWorkerSincronizacion(30000);
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC Handlers
ipcMain.handle('ping', () => 'Conexión exitosa');
ipcMain.handle('sincronizar-catalogo', async () => await sincronizarCatalogo());
ipcMain.handle('buscar-productos-inventario', (_, term: string) => buscarProductosInventario(term));
ipcMain.handle('agregar-producto', (_, prod: any) => agregarProductoLocal(prod));
ipcMain.handle('editar-producto', (_, id: number, prod: any) => editarProductoLocal(id, prod));
ipcMain.handle('eliminar-producto', (_, id: number) => eliminarProductoLocal(id));
ipcMain.handle('registrar-usuario', (_, u: string, p: string, c: string) => registrarUsuario(u, p, c));
ipcMain.handle('login-usuario', (_, u: string, p: string) => loginUsuario(u, p));
ipcMain.handle('procesar-venta', (_, payload: any) => procesarVentaLocal(payload));
ipcMain.handle('obtener-cierre-caja', () => obtenerCierreCajaActual());
ipcMain.handle('guardar-cierre-caja', (_, u: string, datos: any) => guardarCierreCaja(u, datos));
ipcMain.handle('imprimir-ticket', async (_, ticketData: any) => {return await imprimirTicketRAW(ticketData);});
ipcMain.handle('imprimir-cierre', async (_, datosCierre: any) => {return await imprimirTicketCierreRAW(datosCierre);});
ipcMain.handle('existen-usuarios', () => existenUsuarios());
ipcMain.handle('listar-usuarios', () => listarUsuarios());
ipcMain.handle('crear-usuario-manager', (_, u: string, p: string, rol: 'manager' | 'empleado') => crearUsuarioPorManager(u, p, rol));
ipcMain.handle('eliminar-usuario', (_, id: number) => eliminarUsuario(id));
ipcMain.handle('configurar-primer-arranque', (_, u: string, p: string, cod: string) => configurarPrimerArranque(u, p, cod));
ipcMain.handle('actualizar-codigo-empleados', (_, cod: string) => actualizarCodigoEmpleados(cod));
