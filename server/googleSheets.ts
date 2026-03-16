/**
 * Helper para parsear archivos Excel y CSV subidos.
 */

import * as XLSX from "xlsx";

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
function parseRow(headers: string[], values: any[]): ParsedShift | null {
  // Crear mapa de índices (case-insensitive)
  const normalize = (s: string) => s.toLowerCase().trim().replace(/\s+/g, "");
  const headerMap: Record<string, number> = {};
  
  headers.forEach((h, idx) => {
    headerMap[normalize(h)] = idx;
  });

  // Extraer valores por índice
  const getVal = (key: string) => {
    const idx = headerMap[normalize(key)];
    const val = values[idx];
    return val ? String(val).trim() : "";
  };

  const fecha = getVal("fecha");
  const horaInicio = getVal("horainicio");
  const horaFin = getVal("horafin");
  const agenteAsignado = getVal("agenteasignado");
  const cedeTurno = getVal("cedeturno");
  const turnoCedidoA = getVal("turnocedidoa");
  const ticketsPendientes = getVal("ticketspendientes");

  // Validar campos obligatorios
  if (!fecha || !horaInicio || !horaFin) {
    return null;
  }
  
  // Si el agente es "Sin asignación" o está vacío, saltar esta fila
  if (!agenteAsignado || agenteAsignado.toLowerCase().includes("sin asignación")) {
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
  
  // Validar que el email sea válido
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(agenteAsignado)) {
    return null;
  }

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
 * Parsea un archivo Excel o CSV
 * @param fileBuffer Buffer del archivo subido
 * @param fileName Nombre del archivo (para detectar tipo)
 * @returns Array de turnos parseados
 */
export async function parseExcelFile(fileBuffer: Buffer, fileName: string): Promise<ParsedShift[]> {
  try {
    if (!fileBuffer || fileBuffer.length === 0) {
      throw new Error("El archivo está vacío");
    }

    // Leer el archivo con xlsx
    const workbook = XLSX.read(fileBuffer, { type: "buffer" });
    
    // Obtener la primera hoja
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
      throw new Error("El archivo no contiene hojas");
    }

    const worksheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];

    if (!data || data.length < 2) {
      throw new Error("El archivo debe tener al menos una fila de encabezados y una fila de datos");
    }

    // Primera fila es el header
    const headers = data[0].map((h: any) => String(h || "").trim());
    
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
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      const shift = parseRow(headers, row);
      if (shift) {
        shifts.push(shift);
      }
    }

    if (shifts.length === 0) {
      throw new Error("No se encontraron turnos válidos en el archivo. Verifica que los datos estén en el formato correcto");
    }

    return shifts;
  } catch (error: any) {
    console.error("[Excel Parser] Error:", error);
    throw error;
  }
}

// Mantener la función antigua para compatibilidad
export async function parseCSVContent(csvContent: string): Promise<ParsedShift[]> {
  throw new Error("Por favor usa la carga de archivos en lugar de pegar CSV");
}
