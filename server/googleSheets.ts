/**
 * Helper para leer datos de Google Sheets y parsearlos como turnos.
 * 
 * Google Sheets expone un CSV público en:
 * https://docs.google.com/spreadsheets/d/{SHEET_ID}/export?format=csv&gid={SHEET_ID}
 */

export interface SheetRow {
  fecha: string;
  dia: string;
  horaInicio: string;
  horaFin: string;
  agenteAsignado: string;
  cedeTurno: string;
  turnoCedidoA: string;
  ticketsPendientes: string;
}

export interface ParsedShift {
  shiftDate: string;
  startTime: string;
  endTime: string;
  agentEmail: string;
  cedesTurn: boolean;
  cedesToEmail: string | null;
  adminNotes: string;
}

/**
 * Extrae el SHEET_ID de una URL de Google Sheets
 * Ej: https://docs.google.com/spreadsheets/d/1mofSrqcm7ZysM_OfClqUA_vt37YPS-utskw7tDogRfQ/edit?usp=sharing
 * Retorna: 1mofSrqcm7ZysM_OfClqUA_vt37YPS-utskw7tDogRfQ
 */
function extractSheetId(url: string): string {
  const match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!match) throw new Error("URL de Google Sheets inválida");
  return match[1];
}

/**
 * Convierte una cadena "Sí" o "No" a booleano
 */
function parseBoolean(value: string): boolean {
  return value?.toLowerCase().trim() === "sí" || value?.toLowerCase().trim() === "si";
}

/**
 * Normaliza un email (minúsculas y trim)
 */
function normalizeEmail(email: string): string {
  return email?.toLowerCase().trim() || "";
}

/**
 * Parsea una fila del CSV a un turno
 */
function parseRow(row: Record<string, string>): ParsedShift | null {
  // Normalizar nombres de columnas (case-insensitive)
  const normalize = (key: string) => key.toLowerCase().trim().replace(/\s+/g, "");
  const normalized: Record<string, string> = {};
  
  for (const [key, value] of Object.entries(row)) {
    normalized[normalize(key)] = value || "";
  }

  // Extraer valores
  const fecha = normalized["fecha"] || "";
  const horaInicio = normalized["horainicio"] || "";
  const horaFin = normalized["horafin"] || "";
  const agenteAsignado = normalized["agenteasignado"] || "";
  const cedeTurno = normalized["cedeturno"] || "";
  const turnoCedidoA = normalized["turnocedidoa"] || "";
  const ticketsPendientes = normalized["ticketspendientes"] || "";

  // Validar campos obligatorios
  if (!fecha || !horaInicio || !horaFin || !agenteAsignado) {
    return null;
  }

  // Validar formato de fecha (YYYY-MM-DD)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return null;
  }

  // Validar formato de hora (HH:MM)
  if (!/^\d{2}:\d{2}$/.test(horaInicio) || !/^\d{2}:\d{2}$/.test(horaFin)) {
    return null;
  }

  const cedesShift = parseBoolean(cedeTurno);
  const cedesToEmail = cedesShift && turnoCedidoA ? normalizeEmail(turnoCedidoA) : null;

  return {
    shiftDate: fecha,
    startTime: horaInicio,
    endTime: horaFin,
    agentEmail: normalizeEmail(agenteAsignado),
    cedesTurn: cedesShift,
    cedesToEmail,
    adminNotes: ticketsPendientes ? `Tickets pendientes: ${ticketsPendientes}` : "",
  };
}

/**
 * Lee datos de Google Sheets y retorna array de turnos parseados
 * @param sheetUrl URL de la hoja de Google Sheets compartida
 * @returns Array de turnos parseados
 */
export async function readGoogleSheet(sheetUrl: string): Promise<ParsedShift[]> {
  try {
    const sheetId = extractSheetId(sheetUrl);
    
    // URL de exportación CSV (sin necesidad de API key para hojas públicas)
    const csvUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv`;
    
    const response = await fetch(csvUrl);
    if (!response.ok) {
      throw new Error(`Error al descargar Google Sheets: ${response.statusText}`);
    }

    const csv = await response.text();
    const lines = csv.split("\n").map((line) => line.trim()).filter((line) => line);

    if (lines.length < 2) {
      throw new Error("Google Sheets está vacío o no tiene datos");
    }

    // Parsear header
    const headers = lines[0].split(",").map((h) => h.trim().toLowerCase().replace(/"/g, ""));
    
    // Parsear filas
    const shifts: ParsedShift[] = [];
    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(",").map((v) => v.trim().replace(/"/g, ""));
      const row: Record<string, string> = {};

      headers.forEach((header, idx) => {
        row[header] = values[idx] || "";
      });

      const shift = parseRow(row);
      if (shift) {
        shifts.push(shift);
      }
    }

    return shifts;
  } catch (error) {
    console.error("[GoogleSheets] Error:", error);
    throw error;
  }
}

/**
 * Sincroniza turnos desde Google Sheets con la base de datos
 * Elimina turnos existentes de la fecha y carga los nuevos
 */
export async function syncShiftsFromSheet(
  sheetUrl: string,
  db: any,
  shiftsTable: any,
  shiftRecordsTable: any
): Promise<{ created: number; updated: number; errors: string[] }> {
  const shifts = await readGoogleSheet(sheetUrl);
  const errors: string[] = [];
  let created = 0;
  let updated = 0;

  for (const shift of shifts) {
    try {
      // Buscar si ya existe un turno con la misma fecha, hora y agente
      const existing = await db
        .select()
        .from(shiftsTable)
        .where(
          (q: any) =>
            q.and(
              q.eq(shiftsTable.shiftDate, shift.shiftDate),
              q.eq(shiftsTable.startTime, shift.startTime),
              q.eq(shiftsTable.agentEmail, shift.agentEmail)
            )
        )
        .limit(1);

      if (existing.length > 0) {
        // Actualizar
        await db
          .update(shiftsTable)
          .set({
            endTime: shift.endTime,
            cedesTurn: shift.cedesTurn,
            cedesToEmail: shift.cedesToEmail,
            adminNotes: shift.adminNotes,
          })
          .where((q: any) => q.eq(shiftsTable.id, existing[0].id));
        updated++;
      } else {
        // Crear
        await db.insert(shiftsTable).values(shift);
        created++;
      }
    } catch (error) {
      errors.push(`Error procesando turno ${shift.agentEmail} en ${shift.shiftDate}: ${error}`);
    }
  }

  return { created, updated, errors };
}
