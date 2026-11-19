import React, { useState, useEffect, useRef } from 'react';
import { Producto, UsuarioSesion } from '../types';


interface Props {
  usuario: UsuarioSesion;
}
interface ItemCarrito {
  producto: Producto;
  cantidad: number;
  subtotal: number;
}

export const Ventas: React.FC<Props> = ({usuario}) => {
  // Buscador y sugerencias
  const [busqueda, setBusqueda] = useState<string>('');
  const [sugerencias, setSugerencias] = useState<Producto[]>([]);
  const [productoSeleccionado, setProductoSeleccionado] = useState<Producto | null>(null);

  // Carrito de compras
  const [carrito, setCarrito] = useState<ItemCarrito[]>([]);
  const [itemSeleccionadoIndex, setItemSeleccionadoIndex] = useState<number | null>(null);

  // Modal de Pago
  const [modalPagoAbierto, setModalPagoAbierto] = useState<boolean>(false);
  const [metodoPago, setMetodoPago] = useState<'efectivo' | 'tarjeta'>('efectivo');
  const [montoRecibido, setMontoRecibido] = useState<string>('');

  const inputBusquedaRef = useRef<HTMLInputElement>(null);
  const inputEfectivoRef = useRef<HTMLInputElement>(null);

  // Enfocar automáticamente el escáner al abrir la vista de Ventas
  useEffect(() => {
    inputBusquedaRef.current?.focus();
  }, []);

  // Buscar sugerencias mientras escribe
  useEffect(() => {
    if (!busqueda.trim()) {
      setSugerencias([]);
      setProductoSeleccionado(null);
      return;
    }

    const timer = setTimeout(async () => {
      if (window.api) {
        const res = await window.api.buscarProductosInventario(busqueda);
        setSugerencias(res || []);
        if (res && res.length > 0) {
          const exacto = res.find((p) => p.codigo_barras === busqueda.trim());
          setProductoSeleccionado(exacto || res[0]);
        } else {
          setProductoSeleccionado(null);
        }
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [busqueda]);

  // Enfocar el input de efectivo al abrir el modal en modo efectivo
  useEffect(() => {
    if (modalPagoAbierto && metodoPago === 'efectivo') {
      setTimeout(() => inputEfectivoRef.current?.focus(), 50);
    }
  }, [modalPagoAbierto, metodoPago]);

  const handleAgregarAlCarrito = (prod: Producto) => {
    if (prod.stock <= 0) {
      alert('⚠️ Producto sin stock disponible.');
      setBusqueda('');
      setSugerencias([]);
      setProductoSeleccionado(null);
      setTimeout(() => inputBusquedaRef.current?.focus(), 10);
      return;
    }

    setCarrito((prevCarrito) => {
      const existeIndex = prevCarrito.findIndex((item) => item.producto.id === prod.id);

      if (existeIndex !== -1) {
        const nuevoCarrito = [...prevCarrito];
        const itemExistente = nuevoCarrito[existeIndex];
        
        if (itemExistente.cantidad + 1 > prod.stock) {
          alert(`⚠️ No puedes agregar más. Stock disponible: ${prod.stock}`);
          return prevCarrito;
        }

        const nuevaCant = itemExistente.cantidad + 1;
        nuevoCarrito[existeIndex] = {
          ...itemExistente,
          cantidad: nuevaCant,
          subtotal: nuevaCant * prod.precio,
        };
        return nuevoCarrito;
      } else {
        return [...prevCarrito, { producto: prod, cantidad: 1, subtotal: prod.precio }];
      }
    });

    setBusqueda('');
    setSugerencias([]);
    setProductoSeleccionado(null);
    setTimeout(() => inputBusquedaRef.current?.focus(), 10);
  };

  // Manejar escaneo rápido (sin esperar los 150ms del debounce cuando el escáner envía Enter)
  const handleKeyDownBusqueda = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();

    const termino = busqueda.trim();
    if (!termino) return;

    // 1. Si ya coincidió exactamente en memoria, agregar al instante
    if (productoSeleccionado && productoSeleccionado.codigo_barras === termino) {
      handleAgregarAlCarrito(productoSeleccionado);
      return;
    }

    // 2. Si el escáner envió Enter antes de los 150ms de búsqueda, consultar directo a SQLite
    if (window.api) {
      const res = await window.api.buscarProductosInventario(termino);
      if (res && res.length > 0) {
        const exacto = res.find((p) => p.codigo_barras === termino);
        if (exacto) {
          handleAgregarAlCarrito(exacto);
          return;
        }
        if (productoSeleccionado) {
          handleAgregarAlCarrito(productoSeleccionado);
          return;
        }
      }
    }

    // 3. Si no hubo coincidencia, limpiar y mantener el foco listo para el siguiente escaneo
    setBusqueda('');
    setSugerencias([]);
    setProductoSeleccionado(null);
    inputBusquedaRef.current?.focus();
  };

  const handleModificarCantidad = (index: number, cambio: number) => {
    setCarrito((prevCarrito) => {
      const nuevo = [...prevCarrito];
      const item = nuevo[index];
      const nuevaCant = item.cantidad + cambio;

      if (nuevaCant > item.producto.stock) {
        alert(`⚠️ Stock máximo disponible: ${item.producto.stock}`);
        return prevCarrito;
      }

      if (nuevaCant <= 0) {
        return prevCarrito.filter((_, i) => i !== index);
      }

      nuevo[index] = {
        ...item,
        cantidad: nuevaCant,
        subtotal: nuevaCant * item.producto.precio,
      };
      return nuevo;
    });
  };

  const handleEliminarItem = (index: number) => {
    setCarrito((prev) => prev.filter((_, i) => i !== index));
    if (itemSeleccionadoIndex === index) setItemSeleccionadoIndex(null);
  };

  const handleCancelarCompra = () => {
    if (carrito.length === 0) return;
    if (confirm('¿Deseas cancelar la venta y vaciar la lista?')) {
      limpiarVenta();
    }
  };

  const limpiarVenta = () => {
    setCarrito([]);
    setItemSeleccionadoIndex(null);
    setBusqueda('');
    setSugerencias([]);
    setProductoSeleccionado(null);
    setModalPagoAbierto(false);
    setMontoRecibido('');
    setMetodoPago('efectivo');
    setTimeout(() => inputBusquedaRef.current?.focus(), 50);
  };

  const totalVenta = carrito.reduce((acc, item) => acc + item.subtotal, 0);
  const recibidoNum = parseFloat(montoRecibido) || 0;
  const cambio = recibidoNum - totalVenta;

  const handleFinalizarVenta = async () => {
    if (metodoPago === 'efectivo' && recibidoNum < totalVenta) {
      alert('⚠️ El monto recibido es menor al total de la venta.');
      return;
    }

    if (!window.api) return;

    const fechaActual = new Date().toLocaleString('es-MX', { hour12: true });

    const payload = {
      usuario_id: usuario.id,
      usuario_name: usuario.username,
      metodo_pago: metodoPago,
      total: totalVenta,
      monto_recibido: metodoPago === 'efectivo' ? recibidoNum : totalVenta,
      cambio: metodoPago === 'efectivo' ? cambio : 0,
      items: carrito.map((item) => ({
        producto_id: item.producto.id!,
        articulo: item.producto.articulo,
        codigo_barras: item.producto.codigo_barras,
        precio_unitario: item.producto.precio,
        costo_unitario: item.producto.costo,
        cantidad: item.cantidad,
        subtotal: item.subtotal,
      })),
    };

    const res = await window.api.procesarVenta(payload);

    if (res.success && res.folio) {
      // 🖨️ Mandar a imprimir el ticket automáticamente
      await window.api.imprimirTicket({
        folio: res.folio,
        fecha: fechaActual,
        cajero: usuario.username,
        metodo_pago: metodoPago,
        items: payload.items,
        total: totalVenta,
        pago: recibidoNum,
        cambio: cambio,
      });

      alert(`🎉 ¡Venta Exitosa!\nFolio Generado: ${res.folio}`);
      limpiarVenta();
    } else {
      alert(`❌ Error al procesar venta: ${res.error}`);
    }
  };

  return (
    <div style={{ display: 'flex', gap: '20px', height: 'calc(100vh - 160px)' }}>
      {/* SECCIÓN IZQUIERDA: Buscador y Sugerencias */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '15px' }}>
        <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
          <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px', fontSize: '15px' }}>
            🔍 Buscar / Escanear Producto:
          </label>
          <div style={{ display: 'flex', gap: '10px' }}>
            <input
              ref={inputBusquedaRef}
              type="text"
              autoFocus
              placeholder="Escanea el código de barras o escribe el nombre..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              style={{ flex: 1, padding: '12px', fontSize: '15px', borderRadius: '4px', border: '1px solid #cbd5e0' }}
              onKeyDown={handleKeyDownBusqueda}
            />
          </div>

          {productoSeleccionado && (
            <div style={{ marginTop: '15px', padding: '12px', backgroundColor: '#ebf8ff', border: '1px solid #90cdf4', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong style={{ fontSize: '16px', color: '#2b6cb0' }}>{productoSeleccionado.articulo}</strong>
                <div style={{ fontSize: '13px', color: '#4a5568', marginTop: '4px' }}>
                  Código: <span style={{ fontFamily: 'monospace' }}>{productoSeleccionado.codigo_barras}</span>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#2d3748' }}>
                  ${productoSeleccionado.precio.toFixed(2)}
                </div>
                <div style={{ fontSize: '13px', fontWeight: 'bold', color: productoSeleccionado.stock > 0 ? '#38a169' : '#e53e3e' }}>
                  Stock: {productoSeleccionado.stock} unidades
                </div>
              </div>
              <button
                onClick={() => handleAgregarAlCarrito(productoSeleccionado)}
                style={{ padding: '8px 16px', backgroundColor: '#3182ce', color: 'white', border: 'none', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer' }}
              >
                ➕ Agregar
              </button>
            </div>
          )}
        </div>

        <div style={{ flex: 1, backgroundColor: 'white', padding: '15px', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', overflowY: 'auto' }}>
          <h4 style={{ margin: '0 0 10px 0', color: '#4a5568' }}>Resultados de consulta ({sugerencias.length}):</h4>
          {sugerencias.map((prod) => (
            <div
              key={prod.id}
              onClick={() => handleAgregarAlCarrito(prod)}
              style={{
                padding: '10px 12px',
                borderBottom: '1px solid #edf2f7',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                cursor: 'pointer',
                backgroundColor: productoSeleccionado?.id === prod.id ? '#edf2f7' : 'transparent',
              }}
            >
              <div>
                <div style={{ fontWeight: '500' }}>{prod.articulo}</div>
                <div style={{ fontSize: '12px', color: '#718096' }}>{prod.codigo_barras}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 'bold' }}>${prod.precio.toFixed(2)}</div>
                <div style={{ fontSize: '12px', color: prod.stock > 0 ? '#38a169' : '#e53e3e' }}>Disponibles: {prod.stock}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* SECCIÓN DERECHA: Carrito de Compra */}
      <div style={{ width: '550px', backgroundColor: 'white', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '15px 20px', backgroundColor: '#edf2f7', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: '18px', color: '#2d3748' }}>🛒 Lista de Venta Actual</h3>
          <button
            onClick={handleCancelarCompra}
            disabled={carrito.length === 0}
            style={{ padding: '6px 12px', backgroundColor: carrito.length === 0 ? '#cbd5e0' : '#e53e3e', color: 'white', border: 'none', borderRadius: '4px', cursor: carrito.length === 0 ? 'not-allowed' : 'pointer', fontWeight: 'bold' }}
          >
            ❌ Cancelar Compra
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ backgroundColor: '#f7fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', fontSize: '13px' }}>
                <th style={{ padding: '10px' }}>Producto</th>
                <th style={{ padding: '10px', textAlign: 'center' }}>Cant.</th>
                <th style={{ padding: '10px', textAlign: 'right' }}>Precio</th>
                <th style={{ padding: '10px', textAlign: 'right' }}>Subtotal</th>
                <th style={{ padding: '10px', textAlign: 'center' }}>Editar</th>
              </tr>
            </thead>
            <tbody>
              {carrito.length > 0 ? (
                carrito.map((item, index) => (
                  <tr
                    key={index}
                    onClick={() => setItemSeleccionadoIndex(index)}
                    style={{
                      borderBottom: '1px solid #edf2f7',
                      backgroundColor: itemSeleccionadoIndex === index ? '#feebc8' : 'transparent',
                    }}
                  >
                    <td style={{ padding: '10px', fontSize: '14px' }}>
                      <div style={{ fontWeight: 'bold' }}>{item.producto.articulo}</div>
                      <div style={{ fontSize: '11px', color: '#718096' }}>{item.producto.codigo_barras}</div>
                    </td>
                    <td style={{ padding: '10px', textAlign: 'center', fontWeight: 'bold' }}>{item.cantidad}</td>
                    <td style={{ padding: '10px', textAlign: 'right' }}>${item.producto.precio.toFixed(2)}</td>
                    <td style={{ padding: '10px', textAlign: 'right', fontWeight: 'bold', color: '#2b6cb0' }}>${item.subtotal.toFixed(2)}</td>
                    <td style={{ padding: '10px', textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: '4px', justifyContent: 'center' }}>
                        <button onClick={() => handleModificarCantidad(index, 1)} style={{ padding: '2px 8px', cursor: 'pointer' }}>➕</button>
                        <button onClick={() => handleModificarCantidad(index, -1)} style={{ padding: '2px 8px', cursor: 'pointer' }}>➖</button>
                        <button onClick={() => handleEliminarItem(index)} style={{ padding: '2px 8px', backgroundColor: '#fed7d7', border: 'none', borderRadius: '3px', cursor: 'pointer' }}>🗑️</button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '40px', color: '#a0aec0' }}>
                    Escanea o agrega productos para iniciar la venta.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* PARTE INFERIOR: Total a Pagar y Abrir Modal de Cobro */}
        <div style={{ padding: '20px', borderTop: '2px solid #e2e8f0', backgroundColor: '#f7fafc', borderRadius: '0 0 8px 8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
            <span style={{ fontSize: '20px', fontWeight: 'bold', color: '#4a5568' }}>Total de Venta:</span>
            <span style={{ fontSize: '32px', fontWeight: 'bold', color: '#2b6cb0' }}>
              ${totalVenta.toFixed(2)}
            </span>
          </div>

          <button
            disabled={carrito.length === 0}
            onClick={() => setModalPagoAbierto(true)}
            style={{
              width: '100%',
              padding: '14px',
              backgroundColor: carrito.length === 0 ? '#cbd5e0' : '#38a169',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              fontSize: '18px',
              fontWeight: 'bold',
              cursor: carrito.length === 0 ? 'not-allowed' : 'pointer',
            }}
          >
            💵 Cobrar Venta
          </button>
        </div>
      </div>

      {/* MODAL DE PAGO / COBRO */}
      {modalPagoAbierto && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: 'white', padding: '30px', borderRadius: '8px', width: '450px', boxShadow: '0 4px 20px rgba(0,0,0,0.2)' }}>
            <h2 style={{ margin: '0 0 20px 0', textAlign: 'center', color: '#2d3748' }}>💳 Procesar Pago</h2>

            <div style={{ padding: '15px', backgroundColor: '#ebf8ff', borderRadius: '6px', textAlign: 'center', marginBottom: '20px' }}>
              <span style={{ fontSize: '14px', color: '#4a5568' }}>Total a cobrar:</span>
              <div style={{ fontSize: '36px', fontWeight: 'bold', color: '#2b6cb0' }}>${totalVenta.toFixed(2)}</div>
            </div>

            {/* Selector de Método de Pago */}
            <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
              <button
                type="button"
                onClick={() => { setMetodoPago('efectivo'); setMontoRecibido(''); }}
                style={{
                  flex: 1,
                  padding: '12px',
                  borderRadius: '6px',
                  border: metodoPago === 'efectivo' ? '2px solid #3182ce' : '1px solid #cbd5e0',
                  backgroundColor: metodoPago === 'efectivo' ? '#ebf8ff' : 'white',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                }}
              >
                💵 Efectivo
              </button>
              <button
                type="button"
                onClick={() => setMetodoPago('tarjeta')}
                style={{
                  flex: 1,
                  padding: '12px',
                  borderRadius: '6px',
                  border: metodoPago === 'tarjeta' ? '2px solid #3182ce' : '1px solid #cbd5e0',
                  backgroundColor: metodoPago === 'tarjeta' ? '#ebf8ff' : 'white',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                }}
              >
                💳 Tarjeta / Transf.
              </button>
            </div>

            {/* Opciones según el método de pago elegido */}
            {metodoPago === 'efectivo' ? (
              <div>
                <div style={{ marginBottom: '15px' }}>
                  <label style={{ display: 'block', fontSize: '14px', fontWeight: 'bold', marginBottom: '5px' }}>
                    Monto Recibido ($):
                  </label>
                  <input
                    ref={inputEfectivoRef}
                    type="number"
                    step="0.50"
                    placeholder="0.00"
                    value={montoRecibido}
                    onChange={(e) => setMontoRecibido(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleFinalizarVenta();
                    }}
                    style={{ width: '100%', padding: '12px', fontSize: '20px', fontWeight: 'bold', boxSizing: 'border-box', borderRadius: '6px', border: '1px solid #cbd5e0' }}
                  />
                </div>

                <div style={{ padding: '15px', backgroundColor: cambio >= 0 ? '#f0fff4' : '#fff5f5', border: `1px solid ${cambio >= 0 ? '#9ae6b4' : '#feb2b2'}`, borderRadius: '6px', textAlign: 'center', marginBottom: '20px' }}>
                  <span style={{ fontSize: '14px', color: '#4a5568' }}>Cambio a entregar:</span>
                  <div style={{ fontSize: '30px', fontWeight: 'bold', color: cambio >= 0 ? '#38a169' : '#e53e3e' }}>
                    ${cambio >= 0 ? cambio.toFixed(2) : '0.00'}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => setModalPagoAbierto(false)}
                    style={{ flex: 1, padding: '12px', backgroundColor: '#e2e8f0', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={recibidoNum < totalVenta}
                    onClick={handleFinalizarVenta}
                    style={{
                      flex: 1,
                      padding: '12px',
                      backgroundColor: recibidoNum < totalVenta ? '#cbd5e0' : '#38a169',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      fontWeight: 'bold',
                      fontSize: '16px',
                      cursor: recibidoNum < totalVenta ? 'not-allowed' : 'pointer',
                    }}
                  >
                    ✅ Completar Venta
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <p style={{ textAlign: 'center', color: '#4a5568', fontSize: '14px', marginBottom: '25px' }}>
                  Procesa el cobro en la terminal bancaria externa o verifica la transferencia.
                </p>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => setModalPagoAbierto(false)}
                    style={{ flex: 1, padding: '12px', backgroundColor: '#e2e8f0', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleFinalizarVenta}
                    style={{ flex: 1, padding: '12px', backgroundColor: '#38a169', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', fontSize: '16px', cursor: 'pointer' }}
                  >
                    ✅ Confirmar Venta
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};