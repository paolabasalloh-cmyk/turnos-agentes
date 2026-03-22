/**
 * Helper para exportar turnos a Excel
 */

import * as XLSX from "xlsx";

export interface ShiftForExport {
  shiftDate: string;
  startTime: string;
  endTime: string;
  agentEmail: string;
  cedesTurn: boolean;
  cedesToEmail: string | null;
  adminNotes: string | null;
}

/**
 * Genera un archivo Excel con los turnos
 * @param shifts Array de turnos a exportar
 * @param startDate Fecha de inicio de la semana
 * @param endDate Fecha de fin de la semana
 * @returns Buffer del archivo Excel
 */
export function generateShiftsExcel(shifts: ShiftForExport[], startDate: string, endDate: string): Buffer {
  // Preparar datos para el Excel
  const data = shifts.map((shift) => ({
    Fecha: shift.shiftDate,
    "Hora Inicio": shift.startTime,
    "Hora Fin": shift.endTime,
    "Agente Asignado": shift.agentEmail,
    "Cede Turno": shift.cedesTurn ? "Sí" : "No",
    "Turno Cedido A": shift.cedesToEmail || "",
    Observaciones: shift.adminNotes || "",
  }));

  // Crear workbook
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.json_to_sheet(data);

  // Configurar ancho de columnas
  const columnWidths = [
    { wch: 12 }, // Fecha
    { wch: 12 }, // Hora Inicio
    { wch: 12 }, // Hora Fin
    { wch: 30 }, // Agente Asignado
    { wch: 12 }, // Cede Turno
    { wch: 30 }, // Turno Cedido A
    { wch: 30 }, // Observaciones
  ];
  worksheet["!cols"] = columnWidths;

  // Agregar hoja al workbook
  XLSX.utils.book_append_sheet(workbook, worksheet, "Turnos");

  // Generar buffer
  const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
  return buffer;
}

/**
 * Calcula el rango de una semana a partir de una fecha
 * @param date Fecha en formato YYYY-MM-DD
 * @returns { startDate, endDate } en formato YYYY-MM-DD
 */
export function getWeekRange(date: string): { startDate: string; endDate: string } {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Ajusta para que lunes sea el primer día

  const startDate = new Date(d.setDate(diff));
  const endDate = new Date(d.setDate(diff + 6));

  const formatDate = (date: Date) => date.toISOString().split("T")[0];

  return {
    startDate: formatDate(startDate),
    endDate: formatDate(endDate),
  };
}
