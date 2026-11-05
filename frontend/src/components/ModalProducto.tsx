import React, { useState, useEffect } from 'react';
import { Producto } from '../types';

interface Props {
  abierto: boolean;
  productoEditando: Producto | null;
  onCerrar: () => void;
  onGuardar: (prod: Producto) => void;
}

export const ModalProducto: React.FC<Props> = ({ abierto, productoEditando, onCerrar, onGuardar }) => {
  const [formProd, setFormProd] = useState<Producto>({ articulo: '', codigo_barras: '', precio: 0, costo: 0, stock: 0 });

  useEffect(() => {
    if (productoEditando) {
      setFormProd({ ...productoEditando });
    } else {
      setFormProd({ articulo: '', codigo_barras: '', precio: 0, costo: 0, stock: 0 });
    }
  }, [productoEditando, abierto]);

  if (!abierto) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onGuardar(formProd);
  };

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
      <div style={{ backgroundColor: 'white', padding: '25px', borderRadius: '8px', width: '400px' }}>
        <h3>{productoEditando ? '✏️ Editar Producto' : '➕ Nuevo Producto'}</h3>
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 'bold' }}>Artículo / Nombre:</label>
            <input
              type="text"
              required
              value={formProd.articulo}
              onChange={(e) => setFormProd({ ...formProd, articulo: e.target.value })}
              style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}
            />
          </div>

          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 'bold' }}>Código de Barras:</label>
            <input
              type="text"
              required
              value={formProd.codigo_barras}
              onChange={(e) => setFormProd({ ...formProd, codigo_barras: e.target.value })}
              style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}
            />
          </div>

          <div style={{ display: 'flex', gap: '10px', marginBottom: '12px' }}>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 'bold' }}>Costo ($):</label>
              <input
                type="number"
                step="0.01"
                required
                value={formProd.costo}
                onChange={(e) => setFormProd({ ...formProd, costo: parseFloat(e.target.value) || 0 })}
                style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 'bold' }}>Precio ($):</label>
              <input
                type="number"
                step="0.01"
                required
                value={formProd.precio}
                onChange={(e) => setFormProd({ ...formProd, precio: parseFloat(e.target.value) || 0 })}
                style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}
              />
            </div>
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 'bold' }}>Stock Inicial / Actual:</label>
            <input
              type="number"
              required
              value={formProd.stock}
              onChange={(e) => setFormProd({ ...formProd, stock: parseInt(e.target.value) || 0 })}
              style={{ width: '100%', padding: '8px', boxSizing: 'border-box' }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button type="button" onClick={onCerrar} style={{ padding: '8px 15px', backgroundColor: '#e2e8f0', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>
              Cancelar
            </button>
            <button type="submit" style={{ padding: '8px 15px', backgroundColor: '#3182ce', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>
              Guardar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};