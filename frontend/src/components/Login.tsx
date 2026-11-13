import React, { useState, useEffect } from 'react';
import { UsuarioSesion } from '../types';

interface Props {
  onLoginExitoso: (user: UsuarioSesion) => void;
}

export const Login: React.FC<Props> = ({ onLoginExitoso }) => {
  const [cargando, setCargando] = useState<boolean>(true);
  const [esPrimerArranque, setEsPrimerArranque] = useState<boolean>(false);
  const [modoRegistroEmpleado, setModoRegistroEmpleado] = useState<boolean>(false);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [codigoEmpleado, setCodigoEmpleado] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    verificarEstadoInicial();
  }, []);

  const verificarEstadoInicial = async () => {
    if (window.api && window.api.existenUsuarios) {
      try {
        const existen = await window.api.existenUsuarios();
        setEsPrimerArranque(!existen);
      } catch (e) {
        console.error('Error verificando usuarios:', e);
      }
    }
    setCargando(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!window.api) return;

    // 1. FLUJO DE PRIMERA VEZ: Crear Manager + Definir Código Maestro de Empleados
    if (esPrimerArranque) {
      const res = await window.api.configurarPrimerArranque(username, password, codigoEmpleado);
      if (res.success) {
        alert('🎉 ¡Sistema configurado! Tu cuenta de Manager y el código maestro para empleados han sido guardados.');
        setEsPrimerArranque(false);
        setPassword('');
        setCodigoEmpleado('');
      } else {
        setError(res.error || 'Error en la configuración inicial.');
      }
      return;
    }

    // 2. FLUJO DE AUTO-REGISTRO DE EMPLEADO CON CÓDIGO
    if (modoRegistroEmpleado) {
      const res = await window.api.registrarUsuario(username, password, codigoEmpleado);
      if (res.success) {
        alert('✅ Cuenta de EMPLEADO creada correctamente. Ahora inicia sesión.');
        setModoRegistroEmpleado(false);
        setPassword('');
        setCodigoEmpleado('');
      } else {
        setError(res.error || 'Error al registrar empleado.');
      }
      return;
    }

    // 3. FLUJO DE LOGIN NORMAL
    const res = await window.api.loginUsuario(username, password);
    if (res.success && res.user) {
      onLoginExitoso(res.user as UsuarioSesion);
    } else {
      setError(res.error || 'Usuario o contraseña incorrectos.');
    }
  };

  if (cargando) {
    return (
      <div style={{ height: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', backgroundColor: '#1a202c', color: 'white' }}>
        Cargando sistema...
      </div>
    );
  }

  return (
    <div style={{ height: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', backgroundColor: '#1a202c' }}>
      <div style={{ backgroundColor: 'white', padding: '40px', borderRadius: '10px', width: '410px', boxShadow: '0 10px 25px rgba(0,0,0,0.3)' }}>
        <h2 style={{ margin: '0 0 5px 0', textAlign: 'center', color: '#2d3748' }}>Deportes Figueroa</h2>
        <p style={{ margin: '0 0 20px 0', textAlign: 'center', color: '#718096', fontSize: '14px' }}>
          {esPrimerArranque
            ? 'Configuración Inicial del Sistema'
            : modoRegistroEmpleado
            ? 'Alta de Empleado en Turno'
            : 'Punto de Venta - Iniciar Sesión'}
        </p>

        {esPrimerArranque && (
          <div style={{ backgroundColor: '#ebf8ff', border: '1px solid #90cdf4', color: '#2b6cb0', padding: '12px', borderRadius: '6px', fontSize: '13px', marginBottom: '20px', lineHeight: '1.4' }}>
            <strong>¡Bienvenido! Es tu primera vez accediendo.</strong><br />
            Crea tu cuenta de <strong>Manager Principal</strong> y define un <strong>Código Maestro</strong> que servirá para autorizar el registro de empleados cuando no estés en tienda.
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 'bold', marginBottom: '5px', color: '#4a5568' }}>
              {esPrimerArranque ? 'Usuario del Manager:' : 'Usuario:'}
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={esPrimerArranque ? 'Ej. admin_figueroa' : 'Ingresa tu usuario'}
              style={{ width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #cbd5e0', boxSizing: 'border-box' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 'bold', marginBottom: '5px', color: '#4a5568' }}>
              {esPrimerArranque ? 'Contraseña de tu cuenta:' : 'Contraseña:'}
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              style={{ width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #cbd5e0', boxSizing: 'border-box' }}
            />
          </div>

          {(esPrimerArranque || modoRegistroEmpleado) && (
            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 'bold', marginBottom: '5px', color: '#4a5568' }}>
                {esPrimerArranque
                  ? 'Define el Código Maestro para Empleados:'
                  : 'Código Maestro de Autorización:'}
              </label>
              <input
                type="password"
                required
                value={codigoEmpleado}
                onChange={(e) => setCodigoEmpleado(e.target.value)}
                placeholder={esPrimerArranque ? 'Clave secreta para dar de alta cajeros' : 'Solicítalo al Manager'}
                style={{ width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #cbd5e0', boxSizing: 'border-box' }}
              />
            </div>
          )}

          {error && (
            <div style={{ color: '#e53e3e', fontSize: '13px', textAlign: 'center', backgroundColor: '#fff5f5', padding: '8px', borderRadius: '4px' }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            style={{
              marginTop: '5px',
              padding: '12px',
              backgroundColor: esPrimerArranque ? '#38a169' : '#3182ce',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              fontSize: '16px',
              fontWeight: 'bold',
              cursor: 'pointer',
            }}
          >
            {esPrimerArranque
              ? 'Guardar Configuración y Crear Manager'
              : modoRegistroEmpleado
              ? 'Registrar Empleado'
              : 'Entrar a Caja'}
          </button>
        </form>

        {!esPrimerArranque && (
          <div style={{ marginTop: '20px', textAlign: 'center' }}>
            <button
              type="button"
              onClick={() => {
                setModoRegistroEmpleado(!modoRegistroEmpleado);
                setError('');
              }}
              style={{ background: 'none', border: 'none', color: '#3182ce', cursor: 'pointer', fontSize: '13px', textDecoration: 'underline' }}
            >
              {modoRegistroEmpleado ? '← Volver a Iniciar Sesión' : '¿Eres empleado nuevo? Regístrate con código'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};