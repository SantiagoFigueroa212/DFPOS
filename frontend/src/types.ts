export interface UsuarioSesion {
  id: number;
  username: string;
  rol: 'manager' | 'empleado';
}

export interface Producto {
  id?: number;
  articulo: string;
  codigo_barras: string;
  precio: number;
  costo: number;
  stock: number;
}