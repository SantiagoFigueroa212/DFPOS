import { exec } from 'child_process';
import fs from 'fs';
import path from 'path';
import { app } from 'electron';

export interface TicketData {
  folio: string;
  fecha: string;
  cajero: string;
  metodo_pago: string;
  items: Array<{ articulo: string; cantidad: number; precio: number; subtotal: number }>;
  total: number;
  pago?: number;
  cambio?: number;
}

// Comandos de control ESC/POS
const ESC = '\x1B';
const GS = '\x1D';

const CMD = {
  RESET: `${ESC}@`,
  ALIGN_LEFT: `${ESC}a\x00`,
  ALIGN_CENTER: `${ESC}a\x01`,
  ALIGN_RIGHT: `${ESC}a\x02`,
  BOLD_ON: `${ESC}E\x01`,
  BOLD_OFF: `${ESC}E\x00`,
  TEXT_NORMAL: `${GS}! \x00`,
  TEXT_DOUBLE_HEIGHT: `${GS}!\x01`,
  TEXT_BIG: `${GS}!\x11`,
  DRAWER_KICK: '\x1Bp\x00\x19\xFF',
  CUT_FULL: `${GS}V\x41\x00`,
};

export function generarComandosEscPos(data: TicketData): Buffer {
  let p = '';

  if (data.metodo_pago === 'efectivo') {
    p += CMD.DRAWER_KICK;
  }

  // 1. Inicializar
  p += CMD.RESET;

  // 2. Encabezado centrado
  p += CMD.ALIGN_CENTER;
  p += CMD.BOLD_ON + CMD.TEXT_BIG + "Deportes Figueroa\n" + CMD.BOLD_OFF + CMD.TEXT_NORMAL;
  p += "--------------------------------\n";
  p += `Folio: ${data.folio}\n`;
  p += `Fecha: ${data.fecha}\n`;
  p += `Cajero: ${data.cajero}\n`;
  p += `Método de Pago: ${data.metodo_pago.toUpperCase()}\n`;
  p += "--------------------------------\n";

  // 3. Detalle de productos
  p += CMD.ALIGN_LEFT;
  for (const item of data.items) {
    const articuloLinea = item.articulo.length > 30 ? item.articulo.substring(0, 30) : item.articulo;
    p += `${articuloLinea}\n`;
    const detalle = `  ${item.cantidad} x $${item.precio.toFixed(2)}`;
    const subtotalStr = `$${item.subtotal.toFixed(2)}`;
    const espacios = 32 - (detalle.length + subtotalStr.length);
    p += `${detalle}${' '.repeat(Math.max(1, espacios))}${subtotalStr}\n`;
  }

  // 4. Totales
  p += "--------------------------------\n";
  p += CMD.ALIGN_RIGHT + CMD.BOLD_ON;
  p += `TOTAL: $${data.total.toFixed(2)}\n`;

  if (data.metodo_pago === 'efectivo' && data.pago !== undefined && data.cambio !== undefined) {
    p += `PAGO: $${data.pago.toFixed(2)}\n`;
    p += `CAMBIO: $${data.cambio.toFixed(2)}\n`;
  }
  p += CMD.BOLD_OFF;

  // 5. Pie de página fiscal e información del negocio
  p += "\n" + CMD.ALIGN_CENTER;
  p += "Síguenos en:\n";
  p += "Teléfono: 3311943062\n";
  p += "Facebook: Deportes Figueroa\n";
  p += "--------------------------------\n";
  p += "FIMN820828FS2\n";
  p += "C. JOSE MARIA MORELOS 243\n";
  p += "COL. ZONA CENTRO\n";
  p += "GUADALAJARA, JAL. CP 44100\n";
  p += "REGIMEN FISCAL\n";
  p += "Incorporación Fiscal\n\n";
  p += "¡Gracias por tu compra!\n\n";
  p += "No se admiten devoluciones ni cambios\nen productos no defectuosos.\n\n\n";

  // 6. Corte de papel
  p += CMD.CUT_FULL;

  return Buffer.from(p, 'binary');
}

// Función para enviar a la impresora en Windows usando PowerShell/Raw Print sin bloqueo de driver USB
export async function imprimirTicketRAW(data: TicketData, nombreImpresora?: string): Promise<{ success: boolean; error?: string }> {
  try {
    const buffer = generarComandosEscPos(data);
    const tempFilePath = path.join(app.getPath('temp'), `ticket_${Date.now()}.bin`);
    
    fs.writeFileSync(tempFilePath, buffer);

    // Si no se especifica nombre de impresora, envía a la predeterminada de Windows
    const printerName = nombreImpresora || 'POS-58';

    // Comando PowerShell para enviar raw buffer a la cola de impresión de Windows
    const cmd = `powershell -Command "Get-Content '${tempFilePath}' -Encoding Byte | Out-Printer -Name '${printerName}'"`;

    return new Promise((resolve) => {
      exec(cmd, (error) => {
        // Limpiar archivo temporal
        if (fs.existsSync(tempFilePath)) {
          fs.unlinkSync(tempFilePath);
        }

        if (error) {
          console.error('Error al imprimir:', error);
          // Fallback a guardar copia de respaldo local si falla la impresora física
          resolve({ success: false, error: 'No se pudo enviar el ticket a la impresora.' });
        } else {
          resolve({ success: true });
        }
      });
    });
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export interface TicketCierreData {
  fecha_inicio: string;
  fecha_cierre: string;
  cajero: string;
  total_efectivo: number;
  total_tarjeta: number;
  total_ventas: number;
  total_tickets: number;
}

export function generarComandosCierreEscPos(data: TicketCierreData): Buffer {
  let p = '';
  p += CMD.DRAWER_KICK;

  // 1. Inicializar y Encabezado
  p += CMD.RESET;
  p += CMD.ALIGN_CENTER;
  p += CMD.BOLD_ON + CMD.TEXT_BIG + "Deportes Figueroa\n" + CMD.BOLD_OFF;
  p += CMD.BOLD_ON + "CORTE / CIERRE DE CAJA\n" + CMD.BOLD_OFF + CMD.TEXT_NORMAL;
  p += "================================\n";

  // 2. Información General
  p += CMD.ALIGN_LEFT;
  p += `Realizado por: ${data.cajero}\n`;
  p += `Inicio Periodo: ${data.fecha_inicio}\n`;
  p += `Fecha Corte:    ${data.fecha_cierre}\n`;
  p += "--------------------------------\n";

  // 3. Resumen de Desglose
  p += CMD.BOLD_ON;
  p += `Tickets Cobrados: ${data.total_tickets}\n\n`;
  p += `💵 Efectivo en Caja: $${data.total_efectivo.toFixed(2)}\n`;
  p += `💳 Tarjeta / Transf: $${data.total_tarjeta.toFixed(2)}\n`;
  p += "--------------------------------\n";
  p += CMD.TEXT_BIG + `TOTAL: $${data.total_ventas.toFixed(2)}\n` + CMD.TEXT_NORMAL;
  p += CMD.BOLD_OFF;

  // 4. Firmas de Entrega / Conformidad
  p += "\n\n";
  p += CMD.ALIGN_CENTER;
  p += "___________________________\n";
  p += "Firma Cajero (Entrega)\n\n\n";
  p += "___________________________\n";
  p += "Firma Manager (Recibe)\n\n";
  p += "================================\n\n\n";

  // 5. Corte de papel
  p += CMD.CUT_FULL;

  return Buffer.from(p, 'binary');
}

export async function imprimirTicketCierreRAW(data: TicketCierreData, nombreImpresora?: string): Promise<{ success: boolean; error?: string }> {
  try {
    const buffer = generarComandosCierreEscPos(data);
    const tempFilePath = path.join(app.getPath('temp'), `cierre_${Date.now()}.bin`);
    
    fs.writeFileSync(tempFilePath, buffer);
    const printerName = nombreImpresora || 'POS-58';
    const cmd = `powershell -Command "Get-Content '${tempFilePath}' -Encoding Byte | Out-Printer -Name '${printerName}'"`;

    return new Promise((resolve) => {
      exec(cmd, (error) => {
        if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);
        if (error) {
          console.error('Error al imprimir cierre:', error);
          resolve({ success: false, error: 'No se pudo enviar el cierre a la impresora.' });
        } else {
          resolve({ success: true });
        }
      });
    });
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}