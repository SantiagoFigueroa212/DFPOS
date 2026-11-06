import axios from 'axios';
import { getDb } from './database';
import { imprimirTicketRAW, TicketData } from './printer';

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

export interface ItemVentaPayload {
  producto_id: number;
  articulo: string;
  codigo_barras: string;
  precio_unitario: number;
  costo_unitario: number;
  cantidad: number;
  subtotal: number;
}

export interface VentaPayload {
  usuario_id: number;
  usuario_name: string;
  metodo_pago: 'efectivo' | 'tarjeta';
  total: number;
  monto_recibido: number;
  cambio: number;
  items: ItemVentaPayload[];
}

// 🛒 Registrar Venta (Descuenta stock, genera Folio Único y guarda Venta)
export function procesarVentaLocal(payload: VentaPayload) {
  const db = getDb();

  // Generación de Folio Único sin dependencias externas
  const randomHex = Math.floor(Math.random() * 0xffffff).toString(16).padEnd(6, '0').toUpperCase();
  const folio = `DF-${Date.now().toString().slice(-6)}-${randomHex}`;

  try {
    const realizarVenta = db.transaction((data: VentaPayload) => {
      // 1. Insertar Cabecera de la Venta
      const stmtVenta = db.prepare(`
        INSERT INTO ventas (folio, usuario_id, usuario_name, metodo_pago, total, monto_recibido, cambio, creado_en)
        VALUES (?, ?, ?, ?, ?, ?, ?, DATETIME('now', 'localtime'))
      `);
      const resVenta = stmtVenta.run(
        folio,
        data.usuario_id,
        data.usuario_name,
        data.metodo_pago,
        data.total,
        data.monto_recibido,
        data.cambio
      );
      const ventaId = resVenta.lastInsertRowid;

      // 2. Prepare statements para detalles y stock
      const stmtDetalle = db.prepare(`
        INSERT INTO venta_detalles (venta_id, producto_id, articulo, codigo_barras, precio_unitario, costo_unitario, cantidad, subtotal)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const stmtRestarStock = db.prepare(`
        UPDATE productos 
        SET stock = stock - ? 
        WHERE id = ?
      `);

      // 3. Insertar detalles y descontar stock por producto
      for (const item of data.items) {
        stmtDetalle.run(
          ventaId,
          item.producto_id,
          item.articulo,
          item.codigo_barras,
          item.precio_unitario,
          item.costo_unitario,
          item.cantidad,
          item.subtotal
        );

        stmtRestarStock.run(item.cantidad, item.producto_id);
      }

      return { folio, ventaId };
    });

    const resultado = realizarVenta(payload);
    return { success: true, folio: resultado.folio };
  } catch (error: any) {
    console.error('Error al procesar la venta:', error.message);
    return { success: false, error: 'Error interno al registrar la venta.' };
  }
}

// 📊 Consulta para Cierre de Caja del turno/día actual
export function obtenerCierreCajaActual(usuarioId?: number) {
  const db = getDb();
  try {
    // 1. Obtener la fecha/hora del último cierre realizado
    const ultimoCierreStmt = db.prepare('SELECT fecha_cierre FROM cierres_caja ORDER BY id DESC LIMIT 1');
    const ultimoCierre = ultimoCierreStmt.get() as { fecha_cierre: string } | undefined;

    const fechaInicio = ultimoCierre ? ultimoCierre.fecha_cierre : '1970-01-01 00:00:00';

    // 2. Sumar ventas entre el último cierre y el momento actual
    const stmt = db.prepare(`
      SELECT 
        SUM(CASE WHEN metodo_pago = 'efectivo' THEN total ELSE 0 END) as total_efectivo,
        SUM(CASE WHEN metodo_pago = 'tarjeta' THEN total ELSE 0 END) as total_tarjeta,
        SUM(total) as total_ventas,
        COUNT(id) as total_tickets
      FROM ventas 
      WHERE creado_en > ?
    `);

    const resultado = stmt.get(fechaInicio) as any;

    return {
      success: true,
      fecha_ultimo_cierre: ultimoCierre ? ultimoCierre.fecha_cierre : 'Inicio de operaciones',
      cierre: {
        total_efectivo: resultado.total_efectivo || 0,
        total_tarjeta: resultado.total_tarjeta || 0,
        total_ventas: resultado.total_ventas || 0,
        total_tickets: resultado.total_tickets || 0,
      },
    };
  } catch (error: any) {
    return { success: false, error: 'Error al consultar acumulado de caja.' };
  }
}

export function guardarCierreCaja(cerradoPor: string, datos: { total_efectivo: number; total_tarjeta: number; total_ventas: number; total_tickets: number }) {
  const db = getDb();
  try {
    const stmt = db.prepare(`
      INSERT INTO cierres_caja (fecha_cierre, total_efectivo, total_tarjeta, total_ventas, total_tickets, cerrado_por)
      VALUES (DATETIME('now', 'localtime'), ?, ?, ?, ?, ?)
    `);
    stmt.run(datos.total_efectivo, datos.total_tarjeta, datos.total_ventas, datos.total_tickets, cerradoPor);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: 'Error al registrar el cierre de caja.' };
  }
}