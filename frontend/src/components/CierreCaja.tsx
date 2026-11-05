import React, { useState, useEffect } from 'react';
import { UsuarioSesion } from '../types';

interface CierreData {
  total_efectivo: number;
  total_tarjeta: number;
  total_ventas: number;
  total_tickets: number;
}

interface Props {
  usuario: UsuarioSesion;
}

export const CierreCaja: React.FC<Props> = ({ usuario }) => {
  const [cierre, setCierre] = useState<CierreData>({
    total_efectivo: 0,
    total_tarjeta: 0,
    total_ventas: 0,
    total_tickets: 0,
  });
  const [filtrarMiTurno, setFiltrarMiTurno] = useState<boolean>(true);
  const [cargando, setCargando] = useState<boolean>(false);

  useEffect(() => {
    cargarCierre();
  }, [filtrarMiTurno]);

  const cargarCierre = async () => {
    if (!window.api) return;
    setCargando(true);
    // Si se activa el filtro se pasa el ID del usuario actual, si no, se consulta el total general del día
    const res = await window.api.obtenerCierreCaja(filtrarMiTurno ? usuario.id : undefined);
    setCargando(false);

    if (res.success && res.cierre) {
      setCierre(res.cierre);
    }
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '25px' }}>
        <h2>📊 Resumen y Cierre de Caja</h2>
        <button
          onClick={cargarCierre}
          disabled={cargando}
          style={{ padding: '8px 16px', backgroundColor: '#3182ce', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
        >
          {cargando ? 'Cargando...' : '🔄 Actualizar Datos'}
        </button>
      </div>

      {/* Selector de Filtro (Mi Turno vs. Global Día) */}
      <div style={{ backgroundColor: 'white', padding: '15px 20px', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', marginBottom: '25px', display: 'flex', alignItems: 'center', gap: '15px' }}>
        <span style={{ fontWeight: 'bold', fontSize: '14px', color: '#4a5568' }}>Ver reporte de:</span>
        <label style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}>
          <input
            type="radio"
            name="filtroCierre"
            checked={filtrarMiTurno}
            onChange={() => setFiltrarMiTurno(true)}
          />
          Mi Turno Actual (<strong>{usuario.username}</strong>)
        </label>
        <label style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}>
          <input
            type="radio"
            name="filtroCierre"
            checked={!filtrarMiTurno}
            onChange={() => setFiltrarMiTurno(false)}
          />
          Total General del Día (Todos los cajeros)
        </label>
      </div>

      {/* TARJETAS DE MÉTRICAS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '20px', marginBottom: '25px' }}>
        {/* Total Efectivo */}
        <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', borderLeft: '5px solid #38a169' }}>
          <div style={{ fontSize: '14px', color: '#718096', fontWeight: 'bold' }}>💵 EFECTIVO EN CAJA</div>
          <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#276749', marginTop: '5px' }}>
            ${cierre.total_efectivo.toFixed(2)}
          </div>
          <div style={{ fontSize: '12px', color: '#a0aec0', marginTop: '5px' }}>Monto a entregar en físico</div>
        </div>

        {/* Total Tarjeta / Transf. */}
        <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', borderLeft: '5px solid #3182ce' }}>
          <div style={{ fontSize: '14px', color: '#718096', fontWeight: 'bold' }}>💳 TARJETA / TRANSFERENCIAS</div>
          <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#2b6cb0', marginTop: '5px' }}>
            ${cierre.total_tarjeta.toFixed(2)}
          </div>
          <div style={{ fontSize: '12px', color: '#a0aec0', marginTop: '5px' }}>Vouchers y comprobantes</div>
        </div>
      </div>

      {/* TOTAL ACUMULADO */}
      <div style={{ backgroundColor: '#2d3748', color: 'white', padding: '25px', borderRadius: '8px', boxShadow: '0 2px 6px rgba(0,0,0,0.15)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: '16px', color: '#cbd5e0' }}>TOTAL DE VENTAS ACUMULADAS</div>
          <div style={{ fontSize: '13px', color: '#a0aec0', marginTop: '4px' }}>
            Transacciones realizadas: <strong>{cierre.total_tickets} tickets</strong>
          </div>
        </div>
        <div style={{ fontSize: '38px', fontWeight: 'bold', color: '#68d391' }}>
          ${cierre.total_ventas.toFixed(2)}
        </div>
      </div>
    </div>
  );
};