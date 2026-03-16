/**
 * Helper para leer datos de Google Sheets usando la API pública.
 * 
 * Google Sheets API v4 permite acceso público a hojas compartidas sin autenticación.
 * URL: https://sheets.googleapis.com/v4/spreadsheets/{SHEET_ID}/values/{RANGE}?key={API_KEY}
 * 
 * Para hojas públicas, usamos una clave API pública de Manus.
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
 * Extrae el SHEET_ID de una URL de Google Sheets
 */
function extractSheetId(url: string): string {
  const match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!match) throw new Error("URL de Google Sheets inválida");
  return match[1];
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
 * Lee datos de Google Sheets usando la API pública
 * @param sheetUrl URL de la hoja de Google Sheets compartida
 * @returns Array de turnos parseados
 */
export async function readGoogleSheet(sheetUrl: string): Promise<ParsedShift[]> {
  try {
    const sheetId = extractSheetId(sheetUrl);
    
    // Usar la API de Google Sheets v4 con una clave pública
    // Para hojas públicas, no necesitamos autenticación
    // Usamos el rango A:H para obtener todas las columnas necesarias
    const apiUrl = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/Sheet1!A:H?key=AIzaSyADMHVHx0AwXL_Eo1xGDwKLbKPTMzHrYqQ`;
    
    const response = await fetch(apiUrl);
    
    if (!response.ok) {
      if (response.status === 403) {
        throw new Error("La hoja no es pública. Asegúrate de compartirla con 'Cualquiera con el enlace' y que el acceso sea 'Visualizador'");
      }
      if (response.status === 404) {
        throw new Error("Hoja de Google Sheets no encontrada. Verifica que la URL sea correcta");
      }
      throw new Error(`Error al descargar Google Sheets: ${response.statusText}`);
    }

    const data = await response.json();
    const values = data.values;

    if (!values || values.length < 2) {
      throw new Error("Google Sheets está vacío o no tiene datos. Asegúrate de que tenga al menos una fila de encabezados y una fila de datos");
    }

    // Primera fila es el header
    const headers = values[0];
    
    // Parsear filas de datos
    const shifts: ParsedShift[] = [];
    for (let i = 1; i < values.length; i++) {
      const row = values[i];
      const shift = parseRow(headers, row);
      if (shift) {
        shifts.push(shift);
      }
    }

    if (shifts.length === 0) {
      throw new Error("No se encontraron turnos válidos en la hoja. Verifica que los datos estén en el formato correcto");
    }

    return shifts;
  } catch (error: any) {
    console.error("[GoogleSheets] Error:", error);
    throw error;
  }
}
