import React, { useState, useEffect } from 'react';
import { Producto } from '../types';
import { ModalProducto } from './ModalProducto';

export const Inventario: React.FC = () => {
  const [busqueda, setBusqueda] = useState<string>('');
  const [productos, setProductos] = useState<Producto[]>([]);
  const [cargandoSync, setCargandoSync] = useState<boolean>(false);
  const [mensajeSync, setMensajeSync] = useState<string>('');

  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [prodEditando, setProdEditando] = useState<Producto | null>(null);

  useEffect(() => {
    cargarProductos(busqueda);
  }, [busqueda]);

  const cargarProductos = async (term: string) => {
    if (!window.api) return;
    const res = await window.api.buscarProductosInventario(term);
    setProductos(res || []);
  };

  const handleSync = async () => {
    if (!window.api) return;
    setCargandoSync(true);
    setMensajeSync('Sincronizando...');
    const res = await window.api.sincronizarCatalogo();
    setCargandoSync(false);

    if (res.success) {
      setMensajeSync(`✅ ${res.count} productos actualizados.`);
      cargarProductos(busqueda);
    } else {
      setMensajeSync(`❌ ${res.error}`);
    }
  };

  const handleGuardarProducto = async (formProd: Producto) => {
    if (!window.api) return;

    if (prodEditando && prodEditando.id) {
      const res = await window.api.editarProducto(prodEditando.id, formProd);
      if (res.success) {
        setModalAbierto(false);
        cargarProductos(busqueda);
      } else {
        alert(res.error);
      }
    } else {
      const res = await window.api.agregarProducto(formProd);
      if (res.success) {
        setModalAbierto(false);
        cargarProductos(busqueda);
      } else {
        alert(res.error);
      }
    }
  };

  const handleEliminar = async (id: number) => {
    if (!window.api || !confirm('¿Estás seguro de eliminar este producto?')) return;
    const res = await window.api.eliminarProducto(id);
    if (res.success) {
      cargarProductos(busqueda);
    } else {
      alert(res.error);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '10px' }}>
          <input
            type="text"
            placeholder="Buscar por artículo o código de barras..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            style={{ width: '350px', padding: '10px', borderRadius: '4px', border: '1px solid #cbd5e0' }}
          />
          <button
            onClick={handleSync}
            disabled={cargandoSync}
            style={{ padding: '10px 15px', backgroundColor: '#3182ce', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
          >
            {cargandoSync ? 'Sincronizando...' : '🔄 Sincronizar con Django'}
          </button>
          {mensajeSync && <span style={{ alignSelf: 'center', fontSize: '13px', color: '#4a5568' }}>{mensajeSync}</span>}
        </div>

        <button
          onClick={() => { setProdEditando(null); setModalAbierto(true); }}
          style={{ padding: '10px 20px', backgroundColor: '#38a169', color: 'white', border: 'none', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer' }}
        >
          ➕ Agregar Producto
        </button>
      </div>

      <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: 'white', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
        <thead>
          <tr style={{ backgroundColor: '#f7fafc', borderBottom: '2px solid #e2e8f0', textAlign: 'left' }}>
            <th style={{ padding: '12px' }}>Código</th>
            <th style={{ padding: '12px' }}>Artículo</th>
            <th style={{ padding: '12px' }}>Costo</th>
            <th style={{ padding: '12px' }}>Precio</th>
            <th style={{ padding: '12px' }}>Stock</th>
            <th style={{ padding: '12px', textAlign: 'center' }}>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {productos.length > 0 ? (
            productos.map((p) => (
              <tr key={p.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                <td style={{ padding: '12px', fontFamily: 'monospace' }}>{p.codigo_barras}</td>
                <td style={{ padding: '12px', fontWeight: '500' }}>{p.articulo}</td>
                <td style={{ padding: '12px' }}>${p.costo.toFixed(2)}</td>
                <td style={{ padding: '12px', fontWeight: 'bold', color: '#2b6cb0' }}>${p.precio.toFixed(2)}</td>
                <td style={{ padding: '12px', color: p.stock < 5 ? '#e53e3e' : '#2d3748' }}>{p.stock}</td>
                <td style={{ padding: '12px', textAlign: 'center' }}>
                  <button
                    onClick={() => { setProdEditando(p); setModalAbierto(true); }}
                    style={{ marginRight: '8px', padding: '6px 12px', backgroundColor: '#d69e2e', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                  >
                    ✏️ Editar
                  </button>
                  <button
                    onClick={() => handleEliminar(p.id!)}
                    style={{ padding: '6px 12px', backgroundColor: '#e53e3e', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                  >
                    🗑️ Eliminar
                  </button>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={6} style={{ textAlign: 'center', padding: '30px', color: '#a0aec0' }}>
                No se encontraron productos en el inventario local.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <ModalProducto
        abierto={modalAbierto}
        productoEditando={prodEditando}
        onCerrar={() => setModalAbierto(false)}
        onGuardar={handleGuardarProducto}
      />
    </div>
  );
};