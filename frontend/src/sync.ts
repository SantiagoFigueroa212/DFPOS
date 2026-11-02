import axios from 'axios';
import { getDb } from './database';

const DJANGO_API_URL = 'http://127.0.0.1:8000/api'; // Ajusta si tu puerto o puerto de Django es distinto

export async function sincronizarCatalogo() {
  try {
    // 1. Petición a la API de Django para traer productos
    const response = await axios.get(`${DJANGO_API_URL}/productos/`);
    const productos = response.data;

    const db = getDb();
    
    // 2. Transacción para guardar/actualizar el catálogo en SQLite local
    const insertStmt = db.prepare(`
      INSERT INTO productos (id, articulo, codigo_barras, precio, costo, stock, actualizado_en)
      VALUES (@id, @articulo, @codigo_barras, @precio, @costo, @stock, DATETIME('now'))
      ON CONFLICT(codigo_barras) DO UPDATE SET
        articulo = excluded.articulo,
        precio = excluded.precio,
        costo = excluded.costo,
        stock = excluded.stock,
        actualizado_en = DATETIME('now')
    `);

    const transaction = db.transaction((listaProductos) => {
      for (const prod of listaProductos) {
        insertStmt.run({
          id: prod.id,
          articulo: prod.articulo,
          codigo_barras: prod.codigo_barras,
          precio: prod.precio,
          costo: prod.costo,
          stock: prod.stock,
        });
      }
    });

    transaction(productos);

    return { success: true, count: productos.length };
  } catch (error: any) {
    console.error('Error al sincronizar con Django:', error.message);
    return { success: false, error: error.message };
  }
}

export function buscarProductoPorCodigo(codigo: string) {
  const db = getDb();
  const stmt = db.prepare('SELECT * FROM productos WHERE codigo_barras = ?');
  return stmt.get(codigo);
}