/**
 * Helper para parsear CSV pegado manualmente desde Google Sheets.
 * El usuario copia el contenido de su hoja de Google Sheets y lo pega en un textarea.
 */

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
 * Parsea CSV manualmente (simple pero funcional)
 */
function parseCSV(csv: string): string[][] {
  const lines = csv.split("\n").map(line => line.trim()).filter(line => line);
  return lines.map(line => {
    // Manejo simple de comillas en CSV
    const result: string[] = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      const nextChar = line[i + 1];

      if (char === '"') {
        if (inQuotes && nextChar === '"') {
          current += '"';
          i++; // Skip next quote
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === "," && !inQuotes) {
        result.push(current.trim());
        current = "";
      } else {
        current += char;
      }
    }

    result.push(current.trim());
    return result;
  });
}

/**
 * Convierte "Sí" o "Si" a booleano
 */
function parseBoolean(value: string): boolean {
  return value?.toLowerCase().trim() === "sí" || value?.toLowerCase().trim() === "si";
}

/**
 * Normaliza un email
 */
function normalizeEmail(email: string): string {
  return email?.toLowerCase().trim() || "";
}

/**
 * Parsea una fila del sheet a un turno
 */
function parseRow(headers: string[], values: string[]): ParsedShift | null {
  // Crear mapa de índices (case-insensitive)
  const normalize = (s: string) => s.toLowerCase().trim().replace(/\s+/g, "");
  const headerMap: Record<string, number> = {};
  
  headers.forEach((h, idx) => {
    headerMap[normalize(h)] = idx;
  });

  // Extraer valores por índice
  const getVal = (key: string) => values[headerMap[normalize(key)]] || "";

  const fecha = getVal("fecha");
  const horaInicio = getVal("horainicio");
  const horaFin = getVal("horafin");
  const agenteAsignado = getVal("agenteasignado");
  const cedeTurno = getVal("cedeturno");
  const turnoCedidoA = getVal("turnocedidoa");
  const ticketsPendientes = getVal("ticketspendientes");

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
 * Parsea CSV pegado manualmente
 * @param csvContent Contenido CSV pegado por el usuario
 * @returns Array de turnos parseados
 */
export async function parseCSVContent(csvContent: string): Promise<ParsedShift[]> {
  try {
    if (!csvContent || csvContent.trim().length === 0) {
      throw new Error("El contenido CSV está vacío");
    }

    const rows = parseCSV(csvContent);

    if (rows.length < 2) {
      throw new Error("El CSV debe tener al menos una fila de encabezados y una fila de datos");
    }

    // Primera fila es el header
    const headers = rows[0];
    
    // Validar que tenga las columnas mínimas
    const normalize = (s: string) => s.toLowerCase().trim().replace(/\s+/g, "");
    const headerNormalized = headers.map(normalize);
    const requiredColumns = ["fecha", "horainicio", "horafin", "agenteasignado"];
    
    for (const col of requiredColumns) {
      if (!headerNormalized.includes(col)) {
        throw new Error(`Falta la columna requerida: ${col}`);
      }
    }

    // Parsear filas de datos
    const shifts: ParsedShift[] = [];
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const shift = parseRow(headers, row);
      if (shift) {
        shifts.push(shift);
      }
    }

    if (shifts.length === 0) {
      throw new Error("No se encontraron turnos válidos en el CSV. Verifica que los datos estén en el formato correcto");
    }

    return shifts;
  } catch (error: any) {
    console.error("[CSV Parser] Error:", error);
    throw error;
  }
}
