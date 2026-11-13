import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { UsuarioSesion } from './types';
import { Login } from './components/Login';
import { Inventario } from './components/Inventario';
import { Ventas } from './components/Ventas'
import { CierreCaja } from './components/CierreCaja';
import { Usuarios } from './components/Usuarios';

declare global {
  interface Window {
    api?: {
      ping: () => Promise<string>;
      sincronizarCatalogo: () => Promise<{ success: boolean; count?: number; error?: string }>;
      buscarProductosInventario: (term: string) => Promise<any[]>;
      agregarProducto: (prod: any) => Promise<{ success: boolean; error?: string }>;
      editarProducto: (id: number, prod: any) => Promise<{ success: boolean; error?: string }>;
      eliminarProducto: (id: number) => Promise<{ success: boolean; error?: string }>;
      registrarUsuario: (u: string, p: string, code: string) => Promise<{ success: boolean; rol?: string; error?: string }>;
      loginUsuario: (u: string, p: string) => Promise<{ success: boolean; user?: { id: number; username: string; rol: string }; error?: string }>;
      procesarVenta: (payload: any) => Promise<{ success: boolean; folio?: string; error?: string }>;
      obtenerCierreCaja: () => Promise<{ success: boolean; fecha_ultimo_cierre?: string; cierre?: any; error?: string }>;
      guardarCierreCaja: (usuario: string, datos: any) => Promise<{ success: boolean; error?: string }>;
      imprimirTicket: (ticketData: any) => Promise<{ success: boolean; error?: string }>;
      imprimirCierre: (datosCierre: any) => Promise<{ success: boolean; error?: string }>;
      existenUsuarios: () => Promise<boolean>;
      listarUsuarios: () => Promise<{ success: boolean; usuarios?: any[]; error?: string }>;
      crearUsuarioPorManager: (u: string, p: string, rol: 'manager' | 'empleado') => Promise<{ success: boolean; error?: string }>;
      eliminarUsuario: (id: number) => Promise<{ success: boolean; error?: string }>;
      configurarPrimerArranque: (u: string, p: string, cod: string) => Promise<{ success: boolean; error?: string }>;
      ctualizarCodigoEmpleados: (cod: string) => Promise<{ success: boolean; error?: string }>;
    };
  }
}

const App = () => {
  const [usuario, setUsuario] = useState<UsuarioSesion | null>(null);
  const [tabActual, setTabActual] = useState<'ventas' | 'inventario' | 'cierre' | 'usuarios' >('ventas');

  if (!usuario) {
    return <Login onLoginExitoso={(u) => { setUsuario(u); setTabActual('ventas'); }} />;
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header style={{ backgroundColor: '#2d3748', color: 'white', padding: '15px 30px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ margin: 0, fontSize: '20px' }}>🛒 Deportes Figueroa</h2>
        <div>
          <span style={{ marginRight: '15px', fontSize: '14px' }}>
            Usuario: <strong>{usuario.username}</strong> | Rol: <span style={{ textTransform: 'uppercase', color: usuario.rol === 'manager' ? '#68d391' : '#f6ad55' }}>{usuario.rol}</span>
          </span>
          <button onClick={() => setUsuario(null)} style={{ backgroundColor: '#e53e3e', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer' }}>
            Cerrar Sesión
          </button>
        </div>
      </header>

      <nav style={{ backgroundColor: '#edf2f7', borderBottom: '1px solid #e2e8f0', padding: '0 30px' }}>
        <button
          onClick={() => setTabActual('ventas')}
          style={{ padding: '12px 20px', border: 'none', background: tabActual === 'ventas' ? 'white' : 'transparent', borderBottom: tabActual === 'ventas' ? '3px solid #3182ce' : 'none', fontWeight: 'bold', cursor: 'pointer' }}
        >
          🏷️ Ventas (Caja)
        </button>

        {usuario.rol === 'manager' && (
          <button
            onClick={() => setTabActual('inventario')}
            style={{ padding: '12px 20px', border: 'none', background: tabActual === 'inventario' ? 'white' : 'transparent', borderBottom: tabActual === 'inventario' ? '3px solid #3182ce' : 'none', fontWeight: 'bold', cursor: 'pointer' }}
          >
            📦 Inventario & Catálogo
          </button>
        )}

        <button
          onClick={() => setTabActual('cierre')}
          style={{ padding: '12px 20px', border: 'none', background: tabActual === 'cierre' ? 'white' : 'transparent', borderBottom: tabActual === 'cierre' ? '3px solid #3182ce' : 'none', fontWeight: 'bold', cursor: 'pointer' }}
        >
          📊 Cierre de Caja
        </button>
        {usuario.rol === 'manager' && (
          <button
            onClick={() => setTabActual('usuarios')}
            style={{
              padding: '8px 16px',
              borderRadius: '4px',
              border: 'none',
              cursor: 'pointer',
              fontWeight: 'bold',
              backgroundColor: tabActual === 'usuarios' ? '#3182ce' : '#4a5568',
              color: 'white',
            }}
          >
            👥 Usuarios
          </button>
        )}
      </nav>

      <main style={{ padding: '30px', flex: 1 }}>
        {tabActual === 'ventas' && <Ventas usuario={usuario}/>}

        {tabActual === 'inventario' && usuario.rol === 'manager' && <Inventario />}

        {tabActual === 'cierre' && <CierreCaja usuario={usuario} />}
        {tabActual === 'usuarios' && usuario.rol === 'manager' && <Usuarios usuarioActual={usuario} />}
      </main>
    </div>
  );
};

const root = createRoot(document.getElementById('root')!);
root.render(<App />);