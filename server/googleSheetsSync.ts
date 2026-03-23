/**
 * Helper para sincronizar datos de turnos a Google Sheets
 */

const GOOGLE_APPS_SCRIPT_URL = "https://script.google.com/a/macros/pedidosya.com/s/AKfycbxbB_AbZU139_G8HKZuUTADpMh1cJgMLHSGqngy7l2fK8d4WuI_H7MUFjHqUKcaLyQ/exec";

export interface ShiftSyncData {
  shiftDate: string;
  startTime: string;
  endTime: string;
  agentEmail: string;
  status: "pending" | "active" | "completed";
  foundClean?: boolean | null;
  pendingTickets?: string[];
  markedActiveAt?: string;
  completedAt?: string;
}

function getDayName(dateStr: string): string {
  const days = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  const date = new Date(dateStr + "T00:00:00");
  return days[date.getDay()];
}

/**
 * Sincroniza datos de un turno a Google Sheets
 */
export async function syncShiftToGoogleSheets(data: ShiftSyncData): Promise<boolean> {
  try {
    const payload = {
      shiftDate: data.shiftDate,
      dayName: getDayName(data.shiftDate),
      startTime: data.startTime,
      endTime: data.endTime,
      agentEmail: data.agentEmail,
      status: data.status,
      foundClean: data.foundClean,
      pendingTickets: data.pendingTickets || [],
      markedActiveAt: data.markedActiveAt,
      completedAt: data.completedAt,
    };

    console.log("[GoogleSheets] Enviando datos:", payload);

    const response = await fetch(GOOGLE_APPS_SCRIPT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    console.log("[GoogleSheets] Response status:", response.status);
    
    if (response.status === 200 || response.status === 0) {
      console.log("[GoogleSheets] Sync enviado correctamente");
      return true;
    }

    console.error("[GoogleSheets] Error syncing data:", response.statusText);
    return true; // No fallar la operación si la sincronización falla
  } catch (error) {
    console.error("[GoogleSheets] Failed to sync shift:", error);
    // No fallar la operación si la sincronización falla
    return true;
  }
}
