import axios from 'axios';
import { getDb } from './database';

const CLOUD_API_URL = process.env.CLOUD_API_URL;
const POS_SYNC_TOKEN = process.env.POS_SYNC_TOKEN;

export async function sincronizarCatalogo() {
  if (!CLOUD_API_URL || !POS_SYNC_TOKEN) {
    return { success: false, error: 'Falta configurar CLOUD_API_URL o POS_SYNC_TOKEN en .env' };
  }

  try {
    const response = await axios.get(`${CLOUD_API_URL}/productos/`, {
      headers: { 'X-Terminal-Token': POS_SYNC_TOKEN },
    });
    const productos = response.data;
    const db = getDb();
    
    const insertStmt = db.prepare(`
      INSERT INTO productos (id, articulo, codigo_barras, precio, costo, stock, actualizado_en, sincronizado)
      VALUES (@id, @articulo, @codigo_barras, @precio, @costo, @stock, DATETIME('now'), 1)
      ON CONFLICT(codigo_barras) DO UPDATE SET
        articulo = excluded.articulo,
        precio = excluded.precio,
        costo = excluded.costo,
        stock = excluded.stock,
        actualizado_en = DATETIME('now'),
        sincronizado = 1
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
      INSERT INTO productos (articulo, codigo_barras, precio, costo, stock, actualizado_en, sincronizado)
      VALUES (?, ?, ?, ?, ?, DATETIME('now'), 0)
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
      SET articulo = ?, codigo_barras = ?, precio = ?, costo = ?, stock = ?, actualizado_en = DATETIME('now'), sincronizado = 0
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

// 🛒 Registrar Venta (Descuenta stock, genera Folio Único, guarda Venta y encola para Nube)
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
        SET stock = stock - ?, actualizado_en = DATETIME('now'), sincronizado = 0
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

      // 4. Encolar venta en ventas_pendientes (Outbox para sincronización con la nube)
      const payloadNube = {
        folio,
        fecha: new Date().toISOString(),
        subtotal: Number((data.total / 1.16).toFixed(2)),
        iva: Number((data.total - data.total / 1.16).toFixed(2)),
        total: Number(data.total.toFixed(2)),
        metodo_pago: data.metodo_pago,
        cajero: data.usuario_name,
        items: data.items.map((item) => ({
          codigo_barras: item.codigo_barras || '',
          descripcion: item.articulo,
          cantidad: item.cantidad,
          precio_unitario: Number(item.precio_unitario.toFixed(2)),
          importe: Number(item.subtotal.toFixed(2)),
        })),
      };

      const stmtPendiente = db.prepare(`
        INSERT OR REPLACE INTO ventas_pendientes (folio, payload_json, creado_en)
        VALUES (?, ?, DATETIME('now', 'localtime'))
      `);
      stmtPendiente.run(folio, JSON.stringify(payloadNube));

      return { folio, ventaId };
    });

    const resultado = realizarVenta(payload);

    // Intento inmediato asíncrono en segundo plano (sin bloquear el ticket si no hay internet)
    sincronizarNubePendientes();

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

// ☁️ Worker de Sincronización Resiliente hacia la Nube (Ventas e Inventario)
let sincronizandoNube = false;

export async function sincronizarNubePendientes() {
  if (!CLOUD_API_URL || !POS_SYNC_TOKEN) return;
  if (sincronizandoNube) return;
  sincronizandoNube = true;

  try {
    const db = getDb();
    if (!db) return;

    // 1. Subir ventas pendientes (lotes de 25)
    const pendientes = db
      .prepare('SELECT folio, payload_json FROM ventas_pendientes ORDER BY creado_en ASC LIMIT 25')
      .all() as { folio: string; payload_json: string }[];

    if (pendientes.length > 0) {
      const loteVentas = pendientes.map((row) => JSON.parse(row.payload_json));
      const resVentas = await axios.post(
        `${CLOUD_API_URL}/sync/ventas`,
        { ventas: loteVentas },
        {
          headers: { 'X-Terminal-Token': POS_SYNC_TOKEN },
          timeout: 8000,
        }
      );

      if (resVentas.status >= 200 && resVentas.status < 300) {
        const stmtBorrar = db.prepare('DELETE FROM ventas_pendientes WHERE folio = ?');
        const eliminarLote = db.transaction((folios: string[]) => {
          for (const f of folios) stmtBorrar.run(f);
        });
        eliminarLote(pendientes.map((p) => p.folio));
      }
    }

    // 2. Subir inventario modificado (lotes de 50)
    const productosModificados = db
      .prepare('SELECT id, codigo_barras, articulo, precio, stock FROM productos WHERE sincronizado = 0 LIMIT 50')
      .all() as { id: number; codigo_barras: string; articulo: string; precio: number; stock: number }[];

    if (productosModificados.length > 0) {
      const loteProductos = productosModificados.map((p) => ({
        id_local: p.id,
        codigo_barras: p.codigo_barras || null,
        nombre: p.articulo,
        precio: Number(p.precio.toFixed(2)),
        stock: p.stock,
      }));

      const resProductos = await axios.post(
        `${CLOUD_API_URL}/sync/inventario`,
        { productos: loteProductos },
        {
          headers: { 'X-Terminal-Token': POS_SYNC_TOKEN },
          timeout: 8000,
        }
      );

      if (resProductos.status >= 200 && resProductos.status < 300) {
        const stmtMarcar = db.prepare('UPDATE productos SET sincronizado = 1 WHERE id = ?');
        const marcarLote = db.transaction((ids: number[]) => {
          for (const id of ids) stmtMarcar.run(id);
        });
        marcarLote(productosModificados.map((p) => p.id));
      }
    }
  } catch (error) {
    // Sin conexión o servidor aún apagado: los registros quedan intactos en SQLite para el próximo ciclo
  } finally {
    sincronizandoNube = false;
  }
}

export function iniciarWorkerSincronizacion(intervaloMs = 30000) {
  setTimeout(() => {
    sincronizarNubePendientes();
  }, 5000);

  setInterval(() => {
    sincronizarNubePendientes();
  }, intervaloMs);
}