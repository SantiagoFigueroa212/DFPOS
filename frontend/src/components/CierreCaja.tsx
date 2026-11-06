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
  const [fechaUltimoCierre, setFechaUltimoCierre] = useState<string>('');
  const [cargando, setCargando] = useState<boolean>(false);

  useEffect(() => {
    cargarCierre();
  }, []);

  const cargarCierre = async () => {
    if (!window.api) return;
    setCargando(true);
    const res = await window.api.obtenerCierreCaja();
    setCargando(false);

    if (res.success && res.cierre) {
      setCierre(res.cierre);
      setFechaUltimoCierre(res.fecha_ultimo_cierre || 'Inicio');
    }
  };

  const handleHacerCierreDefinitivo = async () => {
    if (cierre.total_tickets === 0) {
      alert('⚠️ No hay ventas registradas desde el último cierre.');
      return;
    }

    if (!confirm('¿Confirmas realizar el cierre de caja? Esto imprimirá el ticket de comprobación y reiniciará el acumulador.')) {
      return;
    }

    if (window.api) {
      const fechaActualStr = new Date().toLocaleString('es-MX', { hour12: true });

      // 1. Mandar a imprimir el comprobante físico de cierre
      await window.api.imprimirCierre({
        fecha_inicio: fechaUltimoCierre,
        fecha_cierre: fechaActualStr,
        cajero: usuario.username,
        total_efectivo: cierre.total_efectivo,
        total_tarjeta: cierre.total_tarjeta,
        total_ventas: cierre.total_ventas,
        total_tickets: cierre.total_tickets,
      });

      // 2. Guardar el corte en la base de datos
      const res = await window.api.guardarCierreCaja(usuario.username, cierre);

      if (res.success) {
        alert('🎉 ¡Cierre de caja registrado e impreso exitosamente!');
        cargarCierre();
      } else {
        alert(`❌ Error al guardar cierre: ${res.error}`);
      }
    }
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h2 style={{ margin: 0 }}>📊 Cierre de Caja General</h2>
          <span style={{ fontSize: '13px', color: '#718096' }}>
            Ventas desde el último corte: <strong>{fechaUltimoCierre}</strong>
          </span>
        </div>
        <button
          onClick={cargarCierre}
          disabled={cargando}
          style={{ padding: '8px 16px', backgroundColor: '#e2e8f0', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
        >
          {cargando ? 'Actualizando...' : '🔄 Actualizar Totales'}
        </button>
      </div>

      {/* TARJETAS DE MÉTRICAS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '20px', marginBottom: '25px' }}>
        <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', borderLeft: '5px solid #38a169' }}>
          <div style={{ fontSize: '14px', color: '#718096', fontWeight: 'bold' }}>💵 EFECTIVO EN CAJA</div>
          <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#276749', marginTop: '5px' }}>
            ${cierre.total_efectivo.toFixed(2)}
          </div>
          <div style={{ fontSize: '12px', color: '#a0aec0', marginTop: '5px' }}>Total a entregar en físico</div>
        </div>

        <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', borderLeft: '5px solid #3182ce' }}>
          <div style={{ fontSize: '14px', color: '#718096', fontWeight: 'bold' }}>💳 TARJETA / TRANSFERENCIAS</div>
          <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#2b6cb0', marginTop: '5px' }}>
            ${cierre.total_tarjeta.toFixed(2)}
          </div>
          <div style={{ fontSize: '12px', color: '#a0aec0', marginTop: '5px' }}>Vouchers y bautizos bancarios</div>
        </div>
      </div>

      {/* TOTAL ACUMULADO */}
      <div style={{ backgroundColor: '#2d3748', color: 'white', padding: '25px', borderRadius: '8px', boxShadow: '0 2px 6px rgba(0,0,0,0.15)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '25px' }}>
        <div>
          <div style={{ fontSize: '16px', color: '#cbd5e0' }}>TOTAL VENDIDO EN ESTE CORTE</div>
          <div style={{ fontSize: '13px', color: '#a0aec0', marginTop: '4px' }}>
            Transacciones realizadas: <strong>{cierre.total_tickets} tickets</strong>
          </div>
        </div>
        <div style={{ fontSize: '38px', fontWeight: 'bold', color: '#68d391' }}>
          ${cierre.total_ventas.toFixed(2)}
        </div>
      </div>

      {/* BOTÓN DEFINITIVO DE CORTE */}
      <button
        onClick={handleHacerCierreDefinitivo}
        disabled={cierre.total_tickets === 0}
        style={{
          width: '100%',
          padding: '16px',
          backgroundColor: cierre.total_tickets === 0 ? '#cbd5e0' : '#e53e3e',
          color: 'white',
          border: 'none',
          borderRadius: '6px',
          fontSize: '18px',
          fontWeight: 'bold',
          cursor: cierre.total_tickets === 0 ? 'not-allowed' : 'pointer',
        }}
      >
        🔒 REALIZAR CORTE Y CIERRE DE CAJA (REINICIAR CONTADOR)
      </button>
    </div>
  );
};