import axios from 'axios';
import { getDb } from './database';

const DJANGO_API_URL = 'http://127.0.0.1:8000/api';

export async function sincronizarCatalogo() {
  try {
    const response = await axios.get(`${DJANGO_API_URL}/productos/`);
    const productos = response.data;
    const db = getDb();
    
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

// 🔍 Búsqueda rápida paginada/limitada a 50 resultados
export function buscarProductosInventario(termino: string) {
  const db = getDb();
  if (!termino.trim()) {
    const stmt = db.prepare('SELECT * FROM productos ORDER BY id DESC LIMIT 50');
    return stmt.all();
  }

  const query = `%${termino.trim()}%`;
  const stmt = db.prepare(`
    SELECT * FROM productos 
    WHERE articulo LIKE ? OR codigo_barras LIKE ? 
    ORDER BY id DESC LIMIT 50
  `);
  return stmt.all(query, query);
}

// ➕ Agregar producto
export function agregarProductoLocal(prod: { articulo: string; codigo_barras: string; precio: number; costo: number; stock: number }) {
  const db = getDb();
  try {
    const stmt = db.prepare(`
      INSERT INTO productos (articulo, codigo_barras, precio, costo, stock, actualizado_en)
      VALUES (?, ?, ?, ?, ?, DATETIME('now'))
    `);
    const result = stmt.run(prod.articulo, prod.codigo_barras, prod.precio, prod.costo, prod.stock);
    return { success: true, id: result.lastInsertRowid };
  } catch (err: any) {
    if (err.message.includes('UNIQUE')) {
      return { success: false, error: 'El código de barras ya existe.' };
    }
    return { success: false, error: 'Error al agregar producto.' };
  }
}

// ✏️ Editar producto
export function editarProductoLocal(id: number, prod: { articulo: string; codigo_barras: string; precio: number; costo: number; stock: number }) {
  const db = getDb();
  try {
    const stmt = db.prepare(`
      UPDATE productos 
      SET articulo = ?, codigo_barras = ?, precio = ?, costo = ?, stock = ?, actualizado_en = DATETIME('now')
      WHERE id = ?
    `);
    stmt.run(prod.articulo, prod.codigo_barras, prod.precio, prod.costo, prod.stock, id);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: 'Error al actualizar producto.' };
  }
}

// 🗑️ Eliminar producto
export function eliminarProductoLocal(id: number) {
  const db = getDb();
  try {
    const stmt = db.prepare('DELETE FROM productos WHERE id = ?');
    stmt.run(id);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: 'Error al eliminar producto.' };
  }
}