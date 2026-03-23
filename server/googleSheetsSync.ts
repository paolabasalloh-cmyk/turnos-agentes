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

/**
 * Sincroniza datos de un turno a Google Sheets
 */
export async function syncShiftToGoogleSheets(data: ShiftSyncData): Promise<boolean> {
  try {
    const response = await fetch(GOOGLE_APPS_SCRIPT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      console.error("[GoogleSheets] Error syncing data:", response.statusText);
      return false;
    }

    const result = await response.json();
    console.log("[GoogleSheets] Sync successful:", result);
    return result.success === true;
  } catch (error) {
    console.error("[GoogleSheets] Failed to sync shift:", error);
    return false;
  }
}
