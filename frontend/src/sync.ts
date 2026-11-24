import axios from 'axios';
import { getDb } from './database';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;

export async function sincronizarCatalogo() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
    return { success: false, error: 'Faltan variables de Supabase en .env' };
  }

  try {
    const response = await axios.get(`${SUPABASE_URL}/rest/v1/productos?select=*`, {
      headers: {
        apikey: SUPABASE_SERVICE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
      },
    });
    const productos = response.data;
    const db = getDb();

    const insertStmt = db.prepare(`
      INSERT INTO productos (id, articulo, codigo_barras, precio, costo, stock, actualizado_en, sincronizado)
      VALUES (@id, @articulo, @codigo_barras, @precio, @costo, @stock, @actualizado_en, 1)
      ON CONFLICT(codigo_barras) DO UPDATE SET
        articulo = excluded.articulo,
        precio = excluded.precio,
        costo = excluded.costo,
        stock = excluded.stock,
        actualizado_en = excluded.actualizado_en,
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
          actualizado_en: prod.actualizado_en || new Date().toISOString(),
        });
      }
    });

    transaction(productos);
    return { success: true, count: productos.length };
  } catch (error: any) {
    console.error('Error al sincronizar catálogo:', error.message);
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
    sincronizarNubePendientes();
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
    sincronizarNubePendientes();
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

// 🛒 Registrar Venta (Descuenta stock, genera Folio Único, guarda Venta y encola para Supabase)
export function procesarVentaLocal(payload: VentaPayload) {
  const db = getDb();

  const randomHex = Math.floor(Math.random() * 0xffffff).toString(16).padEnd(6, '0').toUpperCase();
  const folio = `DF-${Date.now().toString().slice(-6)}-${randomHex}`;
  const creadoEnISO = new Date().toISOString();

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

      // 4. Encolar paquete espejo en ventas_pendientes
      const payloadNube = {
        venta: {
          folio,
          usuario_id: data.usuario_id,
          usuario_name: data.usuario_name,
          metodo_pago: data.metodo_pago,
          total: Number(data.total.toFixed(2)),
          monto_recibido: Number(data.monto_recibido.toFixed(2)),
          cambio: Number(data.cambio.toFixed(2)),
          creado_en: creadoEnISO,
        },
        detalles: data.items.map((item) => ({
          folio_venta: folio,
          producto_id: item.producto_id,
          articulo: item.articulo,
          codigo_barras: item.codigo_barras,
          precio_unitario: Number(item.precio_unitario.toFixed(2)),
          costo_unitario: Number(item.costo_unitario.toFixed(2)),
          cantidad: item.cantidad,
          subtotal: Number(item.subtotal.toFixed(2)),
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

    // Intento inmediato en segundo plano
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
    const ultimoCierreStmt = db.prepare('SELECT fecha_cierre FROM cierres_caja ORDER BY id DESC LIMIT 1');
    const ultimoCierre = ultimoCierreStmt.get() as { fecha_cierre: string } | undefined;

    const fechaInicio = ultimoCierre ? ultimoCierre.fecha_cierre : '1970-01-01 00:00:00';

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

// ☁️ Worker de Sincronización Resiliente directo hacia Supabase (HTTPS)
let sincronizandoNube = false;

export async function sincronizarNubePendientes() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) return;
  if (sincronizandoNube) return;
  sincronizandoNube = true;

  const headersSupabase = {
    apikey: SUPABASE_SERVICE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates',
  };

  try {
    const db = getDb();
    if (!db) return;

    // 1. Subir inventario modificado a tabla espejo 'productos' (lotes de 50)
    const productosModificados = db
      .prepare('SELECT id, articulo, codigo_barras, precio, costo, stock, actualizado_en FROM productos WHERE sincronizado = 0 LIMIT 50')
      .all() as { id: number; articulo: string; codigo_barras: string; precio: number; costo: number; stock: number; actualizado_en: string }[];

    if (productosModificados.length > 0) {
      const loteProductos = productosModificados.map((p) => ({
        id: p.id,
        articulo: p.articulo,
        codigo_barras: p.codigo_barras,
        precio: Number(p.precio.toFixed(2)),
        costo: Number(p.costo.toFixed(2)),
        stock: p.stock,
        actualizado_en: new Date(p.actualizado_en + 'Z').toISOString(),
      }));

      const resProductos = await axios.post(
        `${SUPABASE_URL}/rest/v1/productos?on_conflict=id`,
        loteProductos,
        { headers: headersSupabase, timeout: 8000 }
      );

      if (resProductos.status >= 200 && resProductos.status < 300) {
        const stmtMarcar = db.prepare('UPDATE productos SET sincronizado = 1 WHERE id = ?');
        const marcarLote = db.transaction((ids: number[]) => {
          for (const id of ids) stmtMarcar.run(id);
        });
        marcarLote(productosModificados.map((p) => p.id));
      }
    }

    // 2. Subir ventas pendientes a tablas espejo 'ventas' y 'venta_detalles' (lotes de 20)
    const pendientes = db
      .prepare('SELECT folio, payload_json FROM ventas_pendientes ORDER BY creado_en ASC LIMIT 20')
      .all() as { folio: string; payload_json: string }[];

    if (pendientes.length > 0) {
      const parsed = pendientes.map((row) => JSON.parse(row.payload_json));
      const loteVentas = parsed.map((p) => p.venta);
      const loteDetalles = parsed.flatMap((p) => p.detalles);

      const resVentas = await axios.post(
        `${SUPABASE_URL}/rest/v1/ventas?on_conflict=folio`,
        loteVentas,
        { headers: headersSupabase, timeout: 8000 }
      );

      if (resVentas.status >= 200 && resVentas.status < 300) {
        if (loteDetalles.length > 0) {
          await axios.post(
            `${SUPABASE_URL}/rest/v1/venta_detalles`,
            loteDetalles,
            { headers: headersSupabase, timeout: 8000 }
          );
        }

        const stmtBorrar = db.prepare('DELETE FROM ventas_pendientes WHERE folio = ?');
        const eliminarLote = db.transaction((folios: string[]) => {
          for (const f of folios) stmtBorrar.run(f);
        });
        eliminarLote(pendientes.map((p) => p.folio));
      }
    }
  } catch (error) {
    // Sin conexión a internet: los datos esperan intactos en SQLite hasta el próximo ciclo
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