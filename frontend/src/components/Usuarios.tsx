import React, { useState, useEffect } from 'react';
import { UsuarioSesion } from '../types';

interface UsuarioItem {
  id: number;
  username: string;
  rol: 'manager' | 'empleado';
  creado_en: string;
}

interface Props {
  usuarioActual: UsuarioSesion;
}

export const Usuarios: React.FC<Props> = ({ usuarioActual }) => {
  const [usuarios, setUsuarios] = useState<UsuarioItem[]>([]);
  const [nuevoUser, setNuevoUser] = useState('');
  const [nuevaPass, setNuevaPass] = useState('');
  const [nuevoRol, setNuevoRol] = useState<'empleado' | 'manager'>('empleado');
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  useEffect(() => {
    cargarUsuarios();
  }, []);

  const cargarUsuarios = async () => {
    if (!window.api) return;
    const res = await window.api.listarUsuarios();
    if (res.success && res.usuarios) {
      setUsuarios(res.usuarios);
    }
  };

  const handleCrear = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensaje(null);
    if (!window.api) return;

    const res = await window.api.crearUsuarioPorManager(nuevoUser, nuevaPass, nuevoRol);
    if (res.success) {
      setMensaje({ tipo: 'ok', texto: `Usuario "${nuevoUser}" creado correctamente.` });
      setNuevoUser('');
      setNuevaPass('');
      setNuevoRol('empleado');
      cargarUsuarios();
    } else {
      setMensaje({ tipo: 'error', texto: res.error || 'No se pudo crear el usuario.' });
    }
  };

  const handleEliminar = async (user: UsuarioItem) => {
    if (user.id === usuarioActual.id) {
      alert('⚠️ No puedes eliminar tu propia cuenta mientras tienes la sesión iniciada.');
      return;
    }

    if (!confirm(`¿Seguro que deseas eliminar permanentemente al usuario "${user.username}"?`)) {
      return;
    }

    if (window.api) {
      const res = await window.api.eliminarUsuario(user.id);
      if (res.success) {
        cargarUsuarios();
      } else {
        alert(`❌ ${res.error}`);
      }
    }
  };

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '25px' }}>
      <h2 style={{ margin: 0, color: '#2d3748' }}>👥 Administración de Usuarios y Permisos</h2>

      {/* FORMULARIO PARA CREAR NUEVO USUARIO */}
      <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
        <h3 style={{ margin: '0 0 15px 0', fontSize: '16px', color: '#4a5568' }}>➕ Registrar Nuevo Integrante</h3>
        
        <form onSubmit={handleCrear} style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '180px' }}>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 'bold', marginBottom: '4px' }}>Usuario:</label>
            <input
              type="text"
              required
              placeholder="Ej. juan_caja"
              value={nuevoUser}
              onChange={(e) => setNuevoUser(e.target.value)}
              style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #cbd5e0', boxSizing: 'border-box' }}
            />
          </div>

          <div style={{ flex: 1, minWidth: '180px' }}>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 'bold', marginBottom: '4px' }}>Contraseña:</label>
            <input
              type="password"
              required
              placeholder="••••••••"
              value={nuevaPass}
              onChange={(e) => setNuevaPass(e.target.value)}
              style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #cbd5e0', boxSizing: 'border-box' }}
            />
          </div>

          <div style={{ width: '160px' }}>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 'bold', marginBottom: '4px' }}>Rol / Nivel:</label>
            <select
              value={nuevoRol}
              onChange={(e) => setNuevoRol(e.target.value as 'empleado' | 'manager')}
              style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #cbd5e0', backgroundColor: 'white' }}
            >
              <option value="empleado">Empleado (Caja)</option>
              <option value="manager">Manager (Total)</option>
            </select>
          </div>

          <button
            type="submit"
            style={{ padding: '10px 20px', backgroundColor: '#38a169', color: 'white', border: 'none', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer', height: '39px' }}
          >
            Guardar Usuario
          </button>
        </form>

        {mensaje && (
          <div style={{ marginTop: '12px', padding: '10px', borderRadius: '4px', fontSize: '14px', backgroundColor: mensaje.tipo === 'ok' ? '#f0fff4' : '#fff5f5', color: mensaje.tipo === 'ok' ? '#276749' : '#c53030' }}>
            {mensaje.texto}
          </div>
        )}
      </div>

      {/* TABLA DE AUDITORÍA DE USUARIOS ACTIVOS */}
      <div style={{ backgroundColor: 'white', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', overflow: 'hidden' }}>
        <div style={{ padding: '15px 20px', backgroundColor: '#edf2f7', borderBottom: '1px solid #e2e8f0' }}>
          <h3 style={{ margin: 0, fontSize: '16px', color: '#2d3748' }}>📋 Cuentas Activas en esta Terminal ({usuarios.length})</h3>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ backgroundColor: '#f7fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', fontSize: '13px', color: '#4a5568' }}>
              <th style={{ padding: '12px 20px' }}>ID</th>
              <th style={{ padding: '12px 20px' }}>Usuario</th>
              <th style={{ padding: '12px 20px' }}>Rol</th>
              <th style={{ padding: '12px 20px' }}>Fecha de Alta</th>
              <th style={{ padding: '12px 20px', textAlign: 'center' }}>Acción</th>
            </tr>
          </thead>
          <tbody>
            {usuarios.map((u) => (
              <tr key={u.id} style={{ borderBottom: '1px solid #edf2f7' }}>
                <td style={{ padding: '12px 20px', color: '#718096' }}>#{u.id}</td>
                <td style={{ padding: '12px 20px', fontWeight: 'bold' }}>
                  {u.username} {u.id === usuarioActual.id && <span style={{ fontSize: '11px', color: '#3182ce' }}>(Tú)</span>}
                </td>
                <td style={{ padding: '12px 20px' }}>
                  <span style={{
                    padding: '4px 10px',
                    borderRadius: '12px',
                    fontSize: '12px',
                    fontWeight: 'bold',
                    backgroundColor: u.rol === 'manager' ? '#ebf8ff' : '#edf2f7',
                    color: u.rol === 'manager' ? '#2b6cb0' : '#4a5568',
                  }}>
                    {u.rol.toUpperCase()}
                  </span>
                </td>
                <td style={{ padding: '12px 20px', fontSize: '13px', color: '#4a5568' }}>{u.creado_en}</td>
                <td style={{ padding: '12px 20px', textAlign: 'center' }}>
                  {u.id !== usuarioActual.id ? (
                    <button
                      onClick={() => handleEliminar(u)}
                      style={{ padding: '6px 12px', backgroundColor: '#fed7d7', color: '#c53030', border: 'none', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer' }}
                    >
                      🗑️ Eliminar
                    </button>
                  ) : (
                    <span style={{ fontSize: '12px', color: '#a0aec0' }}>Sesión actual</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};