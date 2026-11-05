import { getDb } from './database';

const MASTER_CODE_MANAGER = 'ADMIN123';
const MASTER_CODE_EMPLEADO = 'EMP123';

export function registrarUsuario(username: string, password: string, codigoMaestro: string) {
  const db = getDb();
  let rol = '';

  if (codigoMaestro === MASTER_CODE_MANAGER) {
    rol = 'manager';
  } else if (codigoMaestro === MASTER_CODE_EMPLEADO) {
    rol = 'empleado';
  } else {
    return { success: false, error: 'Código maestro incorrecto.' };
  }

  try {
    const stmt = db.prepare(`
      INSERT INTO usuarios (username, password, rol, creado_en)
      VALUES (?, ?, ?, DATETIME('now'))
    `);
    stmt.run(username.trim().toLowerCase(), password, rol);
    return { success: true, rol };
  } catch (err: any) {
    if (err.message.includes('UNIQUE')) {
      return { success: false, error: 'El nombre de usuario ya existe.' };
    }
    return { success: false, error: 'Error al registrar usuario.' };
  }
}

export function loginUsuario(username: string, password: string) {
  const db = getDb();
  const stmt = db.prepare('SELECT id, username, rol FROM usuarios WHERE username = ? AND password = ?');
  const user = stmt.get(username.trim().toLowerCase(), password) as { id: number; username: string; rol: string } | undefined;

  if (user) {
    return { success: true, user };
  }
  return { success: false, error: 'Usuario o contraseña incorrectos.' };
}