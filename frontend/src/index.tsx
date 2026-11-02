import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

declare global {
  interface Window {
    api?: {
      ping: () => Promise<string>;
      sincronizarCatalogo: () => Promise<{ success: boolean; count?: number; error?: string }>;
      buscarProducto: (codigo: string) => Promise<any>;
    };
  }
}

const App = () => {
  const [mensaje, setMensaje] = useState<string>('Conectando...');
  const [codigo, setCodigo] = useState<string>('');
  const [productoEncontrado, setProductoEncontrado] = useState<any>(null);
  const [cargandoSync, setCargandoSync] = useState<boolean>(false);

  useEffect(() => {
    if (window.api) {
      window.api.ping().then(setMensaje).catch(console.error);
    } else {
      setMensaje('Modo navegador web (sin Electron)');
    }
  }, []);

  const handleSync = async () => {
    if (!window.api) return;
    setCargandoSync(true);
    setMensaje('Sincronizando catálogo con Django...');
    
    const res = await window.api.sincronizarCatalogo();
    setCargandoSync(false);

    if (res.success) {
      setMensaje(` Sincronización exitosa. ${res.count} productos listos en SQLite.`);
    } else {
      setMensaje(` Error al sincronizar: ${res.error}`);
    }
  };

  const handleBuscar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codigo.trim() || !window.api) return;
    
    const prod = await window.api.buscarProducto(codigo.trim());
    setProductoEncontrado(prod || null);
  };

  return (
    <div style={{ padding: '30px', fontFamily: 'system-ui, sans-serif' }}>
      <h1>🛒 Punto de Venta (POS) - Módulo de Caja</h1>
      
      {/* Estado del sistema */}
      <div style={{ padding: '12px', backgroundColor: '#e6fffa', border: '1px solid #319795', borderRadius: '6px', marginBottom: '20px' }}>
        <strong>Estado:</strong> {mensaje}
      </div>

      {/* Botón de Sincronización */}
      <button 
        onClick={handleSync} 
        disabled={cargandoSync}
        style={{ padding: '10px 20px', fontSize: '14px', cursor: 'pointer', backgroundColor: '#3182ce', color: 'white', border: 'none', borderRadius: '4px' }}
      >
        {cargandoSync ? 'Sincronizando...' : '🔄 Sincronizar Catalogo con Django'}
      </button>

      <hr style={{ margin: '30px 0' }} />

      {/* Prueba de Buscador por Código de Barras */}
      <h2>Prueba de Lectura (Escáner / SQLite local)</h2>
      <form onSubmit={handleBuscar} style={{ marginBottom: '15px' }}>
        <input
          type="text"
          placeholder="Escanea o ingresa código de barras..."
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          style={{ padding: '8px 12px', width: '300px', marginRight: '10px' }}
        />
        <button type="submit" style={{ padding: '8px 16px', cursor: 'pointer' }}>Buscar</button>
      </form>

      {/* Detalle del Producto Encontrado */}
      {productoEncontrado ? (
        <div style={{ padding: '15px', border: '1px solid #cbd5e0', borderRadius: '6px', backgroundColor: '#fff', maxWidth: '400px' }}>
          <h3>{productoEncontrado.articulo}</h3>
          <p><strong>Código:</strong> {productoEncontrado.codigo_barras}</p>
          <p><strong>Precio:</strong> ${productoEncontrado.precio}</p>
          <p><strong>Stock en local:</strong> {productoEncontrado.stock}</p>
        </div>
      ) : (
        codigo && <p style={{ color: '#e53e3e' }}>No se encontró ningún producto con ese código en SQLite local.</p>
      )}
    </div>
  );
};

const root = createRoot(document.getElementById('root')!);
root.render(<App />);