import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'path';
import { initDatabase } from './database';
import { sincronizarCatalogo, buscarProductoPorCodigo } from './sync';

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'Punto de Venta - Caja Registradora',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Carga directamente el archivo HTML local que compilaremos
  mainWindow.loadFile(path.join(__dirname, '../public/index.html'));

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  // Inicializa la BD SQLite local al arrancar Electron
  initDatabase();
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

// Listener de prueba para verificar comunicación IPC
ipcMain.handle('ping', () => 'Conexión exitosa entre React y Electron Main');
ipcMain.handle('sincronizar-catalogo', async () => await sincronizarCatalogo());
ipcMain.handle('buscar-producto', (_, codigo: string) => buscarProductoPorCodigo(codigo));