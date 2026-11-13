import crypto from 'crypto';
import { getDb } from './database';

const SALT_DF = 'DFPOS_2026_GUADALAJARA_SALT';

function hashSeguro(texto: string): string {
  return crypto.createHash('sha256').update(`${SALT_DF}:${texto.trim()}`).digest('hex');
}

// 1. Verificar si ya existe al menos un usuario en la BD
export function existenUsuarios(): boolean {
  const db = getDb();
  const row = db.prepare('SELECT COUNT(*) as total FROM usuarios').get() as { total: number };
  return row.total > 0;
}

// 2. Configuración inicial (Primer arranque): Crea el Manager Principal y guarda el hash del Código de Empleados
export function configurarPrimerArranque(username: string, password: string, codigoEmpleadosDefinido: string) {
  const db = getDb();

  if (existenUsuarios()) {
    return { success: false, error: 'El sistema ya fue configurado previamente.' };
  }

  if (!username.trim() || !password.trim() || !codigoEmpleadosDefinido.trim()) {
    return { success: false, error: 'Todos los campos son obligatorios.' };
  }

  try {
    const setupTx = db.transaction(() => {
      // Crear Manager Principal
      const passHash = hashSeguro(password);
      db.prepare(`
        INSERT INTO usuarios (username, password, rol, creado_en)
        VALUES (?, ?, 'manager', DATETIME('now', 'localtime'))
      `).run(username.trim(), passHash);

      // Guardar Hash del Código Maestro de Empleados en tabla configuracion
      const codigoHash = hashSeguro(codigoEmpleadosDefinido);
      db.prepare(`
        INSERT OR REPLACE INTO configuracion (clave, valor)
        VALUES ('hash_codigo_empleado', ?)
      `).run(codigoHash);
    });

    setupTx();
    return { success: true };
  } catch (err: any) {
    return { success: false, error: 'Error al guardar la configuración inicial.' };
  }
}

// 3. Auto-registro de empleado (cuando el Manager no está en tienda)
export function registrarUsuario(username: string, password: string, codigoEmpleado: string) {
  const db = getDb();

  if (!username.trim() || !password.trim() || !codigoEmpleado.trim()) {
    return { success: false, error: 'Completa todos los campos.' };
  }

  // Obtener el hash del código maestro guardado en la BD
  const configRow = db.prepare("SELECT valor FROM configuracion WHERE clave = 'hash_codigo_empleado'").get() as { valor: string } | undefined;

  if (!configRow) {
    return { success: false, error: 'No hay un código de autorización configurado.' };
  }

  if (hashSeguro(codigoEmpleado) !== configRow.valor) {
    return { success: false, error: 'Código de autorización de empleado inválido.' };
  }

  try {
    const passwordHash = hashSeguro(password);
    db.prepare(`
      INSERT INTO usuarios (username, password, rol, creado_en)
      VALUES (?, ?, 'empleado', DATETIME('now', 'localtime'))
    `).run(username.trim(), passwordHash);
    return { success: true, rol: 'empleado' };
  } catch (err: any) {
    if (err.message.includes('UNIQUE')) {
      return { success: false, error: 'Ese nombre de usuario ya existe.' };
    }
    return { success: false, error: 'Error al registrar usuario.' };
  }
}

// 4. Inicio de Sesión
export function loginUsuario(username: string, password: string) {
  const db = getDb();
  try {
    const passwordHash = hashSeguro(password);
    const user = db.prepare(`
      SELECT id, username, rol FROM usuarios 
      WHERE username = ? AND password = ?
    `).get(username.trim(), passwordHash) as { id: number; username: string; rol: string } | undefined;

    if (!user) {
      return { success: false, error: 'Usuario o contraseña incorrectos.' };
    }

    return { success: true, user };
  } catch (err) {
    return { success: false, error: 'Error interno al iniciar sesión.' };
  }
}

// 5. Funciones exclusivas del Manager
export function listarUsuarios() {
  const db = getDb();
  try {
    const users = db.prepare('SELECT id, username, rol, creado_en FROM usuarios ORDER BY id ASC').all();
    return { success: true, usuarios: users };
  } catch (err) {
    return { success: false, error: 'Error al obtener la lista de usuarios.' };
  }
}

export function crearUsuarioPorManager(username: string, password: string, rol: 'manager' | 'empleado') {
  const db = getDb();
  if (!username.trim() || !password.trim()) {
    return { success: false, error: 'Usuario y contraseña requeridos.' };
  }

  try {
    const passwordHash = hashSeguro(password);
    db.prepare(`
      INSERT INTO usuarios (username, password, rol, creado_en)
      VALUES (?, ?, ?, DATETIME('now', 'localtime'))
    `).run(username.trim(), passwordHash, rol);
    return { success: true };
  } catch (err: any) {
    if (err.message.includes('UNIQUE')) {
      return { success: false, error: 'Ese nombre de usuario ya está en uso.' };
    }
    return { success: false, error: 'Error al crear el usuario.' };
  }
}

export function actualizarCodigoEmpleados(nuevoCodigo: string) {
  const db = getDb();
  if (!nuevoCodigo.trim()) {
    return { success: false, error: 'El nuevo código no puede estar vacío.' };
  }
  try {
    const codigoHash = hashSeguro(nuevoCodigo);
    db.prepare(`
      INSERT OR REPLACE INTO configuracion (clave, valor)
      VALUES ('hash_codigo_empleado', ?)
    `).run(codigoHash);
    return { success: true };
  } catch (err) {
    return { success: false, error: 'Error al actualizar el código.' };
  }
}

export function eliminarUsuario(id: number) {
  const db = getDb();
  try {
    db.prepare('DELETE FROM usuarios WHERE id = ?').run(id);
    return { success: true };
  } catch (err) {
    return { success: false, error: 'Error al eliminar el usuario.' };
  }
}