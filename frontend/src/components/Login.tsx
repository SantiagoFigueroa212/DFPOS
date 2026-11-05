import React, { useState } from 'react';
import { UsuarioSesion } from '../types';

interface Props {
  onLoginSuccess: (usuario: UsuarioSesion) => void;
}

export const Login: React.FC<Props> = ({ onLoginSuccess }) => {
  const [esRegistro, setEsRegistro] = useState<boolean>(false);
  const [username, setUsername] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [codigoMaestro, setCodigoMaestro] = useState<string>('');
  const [error, setError] = useState<string>('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!username.trim() || !password.trim()) {
      setError('Ingresa usuario y contraseña.');
      return;
    }

    if (esRegistro) {
      const res = await window.api?.registrarUsuario(username, password, codigoMaestro);
      if (res?.success) {
        alert(`¡Usuario registrado como ${res.rol?.toUpperCase()}!`);
        setEsRegistro(false);
        setPassword('');
      } else {
        setError(res?.error || 'Error al registrar.');
      }
    } else {
      const res = await window.api?.loginUsuario(username, password);
      if (res?.success && res.user) {
        onLoginSuccess({
          id: res.user.id,
          username: res.user.username,
          rol: res.user.rol as 'manager' | 'empleado',
        });
      } else {
        setError(res?.error || 'Credenciales incorrectas.');
      }
    }
  };

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', backgroundColor: '#f0f2f5' }}>
      <div style={{ width: '360px', padding: '30px', backgroundColor: 'white', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
        <h2 style={{ textAlign: 'center', color: '#1a202c', marginBottom: '20px' }}>
          {esRegistro ? 'Registrar Nuevo Usuario' : 'Iniciar Sesión'}
        </h2>

        {error && (
          <div style={{ padding: '10px', backgroundColor: '#fed7d7', color: '#9b2c2c', borderRadius: '4px', marginBottom: '15px', fontSize: '14px' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', fontSize: '14px', marginBottom: '5px', fontWeight: 'bold' }}>Usuario:</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              style={{ width: '100%', padding: '8px', boxSizing: 'border-box', borderRadius: '4px', border: '1px solid #ccc' }}
            />
          </div>

          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', fontSize: '14px', marginBottom: '5px', fontWeight: 'bold' }}>Contraseña:</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{ width: '100%', padding: '8px', boxSizing: 'border-box', borderRadius: '4px', border: '1px solid #ccc' }}
            />
          </div>

          {esRegistro && (
            <div style={{ marginBottom: '15px' }}>
              <label style={{ display: 'block', fontSize: '14px', marginBottom: '5px', fontWeight: 'bold' }}>Código Maestro:</label>
              <input
                type="password"
                value={codigoMaestro}
                onChange={(e) => setCodigoMaestro(e.target.value)}
                style={{ width: '100%', padding: '8px', boxSizing: 'border-box', borderRadius: '4px', border: '1px solid #ccc' }}
              />
            </div>
          )}

          <button
            type="submit"
            style={{ width: '100%', padding: '10px', backgroundColor: '#3182ce', color: 'white', border: 'none', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer', marginTop: '10px' }}
          >
            {esRegistro ? 'Registrar Cuenta' : 'Ingresar al POS'}
          </button>
        </form>

        <hr style={{ margin: '20px 0', border: 'none', borderTop: '1px solid #e2e8f0' }} />

        <button
          onClick={() => { setEsRegistro(!esRegistro); setError(''); }}
          style={{ width: '100%', background: 'none', border: 'none', color: '#2b6cb0', cursor: 'pointer', fontSize: '14px' }}
        >
          {esRegistro ? '¿Ya tienes cuenta? Inicia Sesión' : '¿No tienes cuenta? Regístrate aquí'}
        </button>
      </div>
    </div>
  );
};