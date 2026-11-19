import Database from 'better-sqlite3';
import path from 'path';
import { app } from 'electron';

let db: Database.Database;

export function initDatabase() {
  const dbPath = path.join(app.getPath('userData'), 'caja_local.db');
  db = new Database(dbPath);

  db.exec(`
    CREATE TABLE IF NOT EXISTS productos (
      id INTEGER PRIMARY KEY,
      articulo TEXT NOT NULL,
      codigo_barras TEXT UNIQUE NOT NULL,
      precio REAL NOT NULL,
      costo REAL NOT NULL,
      stock INTEGER NOT NULL,
      actualizado_en TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_productos_articulo ON productos(articulo);
    CREATE INDEX IF NOT EXISTS idx_productos_codigo ON productos(codigo_barras);

    CREATE TABLE IF NOT EXISTS ventas_pendientes (
      folio TEXT PRIMARY KEY,
      payload_json TEXT NOT NULL,
      creado_en TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      rol TEXT NOT NULL CHECK(rol IN ('manager', 'empleado')),
      creado_en TEXT NOT NULL
    );
    
    CREATE TABLE IF NOT EXISTS ventas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      folio TEXT UNIQUE NOT NULL,
      usuario_id INTEGER NOT NULL,
      usuario_name TEXT NOT NULL,
      metodo_pago TEXT NOT NULL CHECK(metodo_pago IN ('efectivo', 'tarjeta')),
      total REAL NOT NULL,
      monto_recibido REAL NOT NULL,
      cambio REAL NOT NULL,
      creado_en TEXT NOT NULL,
      FOREIGN KEY(usuario_id) REFERENCES usuarios(id)
    );

    CREATE TABLE IF NOT EXISTS venta_detalles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      venta_id INTEGER NOT NULL,
      producto_id INTEGER NOT NULL,
      articulo TEXT NOT NULL,
      codigo_barras TEXT NOT NULL,
      precio_unitario REAL NOT NULL,
      costo_unitario REAL NOT NULL,
      cantidad INTEGER NOT NULL,
      subtotal REAL NOT NULL,
      FOREIGN KEY(venta_id) REFERENCES ventas(id)
    );
    CREATE TABLE IF NOT EXISTS cierres_caja (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fecha_cierre TEXT NOT NULL,
      total_efectivo REAL NOT NULL,
      total_tarjeta REAL NOT NULL,
      total_ventas REAL NOT NULL,
      total_tickets INTEGER NOT NULL,
      cerrado_por TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS configuracion (
      clave TEXT PRIMARY KEY,
      valor TEXT NOT NULL
    );
  `);
  try {
    db.exec(`ALTER TABLE productos ADD COLUMN sincronizado INTEGER NOT NULL DEFAULT 0;`);
  } catch (e) {
    // La columna ya existe, ignorar
  }

  console.log('Base de datos SQLite local lista en:', dbPath);
}

export function getDb() {
  return db;
}