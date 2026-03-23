import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  CheckCircle2,
  AlertCircle,
  CircleDot,
} from "lucide-react";
import { useLocation } from "wouter";

export default function Supervision() {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0]);
  const [, setLocation] = useLocation();

  const shiftsQuery = trpc.shifts.supervision.useQuery({ date: selectedDate }, { refetchInterval: 5000 });
  const shifts = shiftsQuery.data || [];

  const handlePreviousDay = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() - 1);
    setSelectedDate(d.toISOString().split("T")[0]);
  };

  const handleNextDay = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + 1);
    setSelectedDate(d.toISOString().split("T")[0]);
  };

  const handleToday = () => {
    setSelectedDate(new Date().toISOString().split("T")[0]);
  };

  const formatDate = (dateStr: string) => {
    const [year, month, day] = dateStr.split("-").map(Number);
    const d = new Date(year, month - 1, day);
    return d.toLocaleDateString("es-ES", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  };

  const getStatusBadge = (status: string) => {
    const map: Record<string, { label: string; color: string; icon: string }> = {
      pending: { label: "Pendiente", color: "bg-amber-500/20 text-amber-300 border border-amber-500/30", icon: "●" },
      active: { label: "En turno", color: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30", icon: "●" },
      completed: { label: "Completado", color: "bg-blue-500/20 text-blue-300 border border-blue-500/30", icon: "✓" },
      cedido: { label: "Cedido", color: "bg-purple-500/20 text-purple-300 border border-purple-500/30", icon: "→" },
    };
    const s = map[status] || map.pending;
    return { ...s };
  };

  const getCleanStatus = (foundClean: boolean | null) => {
    if (foundClean === null) return { label: "-", color: "text-muted-foreground" };
    if (foundClean === true) return { label: "Sí", color: "text-emerald-400" };
    return { label: "No", color: "text-amber-400" };
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border sticky top-0 z-40 bg-background/95 backdrop-blur-sm">
        <div className="container max-w-7xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-foreground">Dashboard de Supervisión</h1>
              <p className="text-sm text-muted-foreground">Monitoreo de turnos en tiempo real</p>
            </div>
            <Button
              onClick={() => setLocation("/")}
              variant="outline"
              className="border-border text-foreground hover:bg-secondary gap-2"
            >
              ← Volver
            </Button>
          </div>
        </div>
      </header>

      {/* Contenido principal */}
      <main className="container max-w-7xl mx-auto px-4 py-8">
        {/* Controles de fecha */}
        <div className="flex items-center gap-4 mb-8 p-4 rounded-lg bg-secondary/30 border border-border">
          <Button
            onClick={handlePreviousDay}
            variant="outline"
            size="sm"
            className="border-border"
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>

          <div className="flex-1">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground mb-2 block">
              Fecha
            </Label>
            <div className="flex items-center gap-3">
              <Input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-input border-border text-foreground max-w-xs"
              />
              <span className="text-sm text-muted-foreground capitalize">
                {formatDate(selectedDate)}
              </span>
            </div>
          </div>

          <Button
            onClick={handleToday}
            variant="outline"
            size="sm"
            className="border-border"
          >
            Hoy
          </Button>

          <Button
            onClick={handleNextDay}
            variant="outline"
            size="sm"
            className="border-border"
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>

        {/* Tabla de turnos */}
        <div className="rounded-lg border border-border overflow-hidden bg-card">
          {shifts.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <Clock className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p>No hay turnos registrados para esta fecha</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-secondary/50 border-b border-border">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold text-foreground">Hora Inicio UY</th>
                    <th className="px-4 py-3 text-left font-semibold text-foreground">Hora Fin UY</th>
                    <th className="px-4 py-3 text-left font-semibold text-foreground">Agente</th>
                    <th className="px-4 py-3 text-center font-semibold text-foreground">Estado</th>
                    <th className="px-4 py-3 text-center font-semibold text-foreground">¿Limpio?</th>
                    <th className="px-4 py-3 text-left font-semibold text-foreground">Tickets Pendientes</th>
                    <th className="px-4 py-3 text-left font-semibold text-foreground">Marcado Activo</th>
                    <th className="px-4 py-3 text-left font-semibold text-foreground">Completado</th>
                  </tr>
                </thead>
                <tbody>
                  {shifts.map((shift: any, idx: number) => {
                    const statusBadge = getStatusBadge(shift.status);
                    const cleanStatus = getCleanStatus(shift.foundClean);

                    return (
                      <tr
                        key={shift.id}
                        className={`border-b border-border hover:bg-secondary/20 transition-colors ${
                          idx % 2 === 0 ? "bg-background/50" : "bg-secondary/10"
                        }`}
                      >
                        <td className="px-4 py-3 font-mono text-foreground">{shift.startTime}</td>
                        <td className="px-4 py-3 font-mono text-foreground">{shift.endTime}</td>
                        <td className="px-4 py-3 text-foreground text-sm">{shift.agentEmail}</td>
                        <td className="px-4 py-3 text-center">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusBadge.color}`}>
                            {statusBadge.icon} {statusBadge.label}
                          </span>
                        </td>
                        <td className={`px-4 py-3 text-center font-semibold ${cleanStatus.color}`}>
                          {cleanStatus.label}
                        </td>
                        <td className="px-4 py-3 text-foreground text-sm">
                          {shift.pendingTickets && shift.pendingTickets.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {shift.pendingTickets.map((ticket: string) => (
                                <span
                                  key={ticket}
                                  className="inline-flex px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-mono"
                                >
                                  #{ticket}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-foreground text-xs">
                          {shift.markedActiveAt ? new Date(shift.markedActiveAt).toLocaleString("es-ES") : "-"}
                        </td>
                        <td className="px-4 py-3 text-foreground text-xs">
                          {shift.completedAt ? new Date(shift.completedAt).toLocaleString("es-ES") : "-"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Estadísticas */}
        {shifts.length > 0 && (
          <div className="grid grid-cols-5 gap-4 mt-8">
            <div className="p-4 rounded-lg bg-secondary/30 border border-border">
              <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Total Turnos</p>
              <p className="text-2xl font-bold text-foreground">{shifts.length}</p>
            </div>
            <div className="p-4 rounded-lg bg-secondary/30 border border-border">
              <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">En Turno</p>
              <p className="text-2xl font-bold text-emerald-400">
                {shifts.filter((s: any) => s.status === "active").length}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-secondary/30 border border-border">
              <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Completados</p>
              <p className="text-2xl font-bold text-blue-400">
                {shifts.filter((s: any) => s.status === "completed").length}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-secondary/30 border border-border">
              <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Con Pendientes</p>
              <p className="text-2xl font-bold text-amber-400">
                {shifts.filter((s: any) => s.foundClean === false).length}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-secondary/30 border border-border">
              <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Cedidos</p>
              <p className="text-2xl font-bold text-purple-400">
                {shifts.filter((s: any) => s.status === "cedido").length}
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
