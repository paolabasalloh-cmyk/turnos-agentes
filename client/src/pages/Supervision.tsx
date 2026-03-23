import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { LogOut, Search, Filter, Clock, CheckCircle2, AlertCircle, User } from "lucide-react";
import { useLocation } from "wouter";

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    pending: { label: "Pendiente", cls: "bg-amber-500/20 text-amber-300 border border-amber-500/30" },
    active: { label: "En Turno", cls: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" },
    completed: { label: "Completado", cls: "bg-blue-500/20 text-blue-300 border border-blue-500/30" },
  };
  const s = map[status] ?? map.pending;
  return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${s.cls}`}>{s.label}</span>;
}

function CleanStatusBadge({ foundClean }: { foundClean: boolean | null }) {
  if (foundClean === null) return <span className="text-xs text-muted-foreground">Sin reportar</span>;
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${
      foundClean 
        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" 
        : "bg-red-500/20 text-red-300 border border-red-500/30"
    }`}>
      {foundClean ? <CheckCircle2 className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
      {foundClean ? "Limpio" : "Con Pendientes"}
    </span>
  );
}

export default function Supervision() {
  const [, setLocation] = useLocation();
  const [filterDate, setFilterDate] = useState(new Date().toISOString().split("T")[0]);
  const [searchAgent, setSearchAgent] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | "pending" | "active" | "completed">("all");

  const { data: shifts = [], isLoading, refetch } = trpc.shifts.list.useQuery(
    { date: filterDate, pin: "" },
    { refetchInterval: 5000 } // Actualizar cada 5 segundos
  );

  // Filtrar turnos
  const filteredShifts = shifts.filter((shift: any) => {
    const matchesAgent = shift.agentEmail.toLowerCase().includes(searchAgent.toLowerCase());
    const matchesStatus = filterStatus === "all" || shift.status === filterStatus;
    return matchesAgent && matchesStatus;
  });

  // Estadísticas
  const stats = {
    total: shifts.length,
    active: shifts.filter((s: any) => s.status === "active").length,
    completed: shifts.filter((s: any) => s.status === "completed").length,
    pending: shifts.filter((s: any) => s.status === "pending").length,
    withIssues: shifts.filter((s: any) => s.record?.foundClean === false).length,
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b border-primary/20 bg-background/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-foreground">Supervisión de Turnos</h1>
              <p className="text-muted-foreground text-sm mt-1">Monitoreo en tiempo real</p>
            </div>
            <Button
              onClick={() => setLocation("/")}
              variant="ghost"
              className="text-muted-foreground hover:text-foreground gap-2"
            >
              <LogOut className="w-4 h-4" />
              Salir
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
          <Card className="elegant-card">
            <CardContent className="pt-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-primary">{stats.total}</div>
                <p className="text-xs text-muted-foreground mt-2">Turnos Totales</p>
              </div>
            </CardContent>
          </Card>
          <Card className="elegant-card">
            <CardContent className="pt-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-emerald-400">{stats.active}</div>
                <p className="text-xs text-muted-foreground mt-2">En Turno</p>
              </div>
            </CardContent>
          </Card>
          <Card className="elegant-card">
            <CardContent className="pt-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-blue-400">{stats.completed}</div>
                <p className="text-xs text-muted-foreground mt-2">Completados</p>
              </div>
            </CardContent>
          </Card>
          <Card className="elegant-card">
            <CardContent className="pt-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-amber-400">{stats.pending}</div>
                <p className="text-xs text-muted-foreground mt-2">Pendientes</p>
              </div>
            </CardContent>
          </Card>
          <Card className="elegant-card">
            <CardContent className="pt-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-red-400">{stats.withIssues}</div>
                <p className="text-xs text-muted-foreground mt-2">Con Pendientes</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filtros */}
        <div className="elegant-card p-6 mb-8">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <label className="text-sm font-medium text-foreground/70 mb-2 block">Fecha</label>
              <Input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="bg-background/50 border-primary/20"
              />
            </div>
            <div className="flex-1">
              <label className="text-sm font-medium text-foreground/70 mb-2 block">Buscar Agente</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Nombre o email..."
                  value={searchAgent}
                  onChange={(e) => setSearchAgent(e.target.value)}
                  className="pl-10 bg-background/50 border-primary/20"
                />
              </div>
            </div>
            <div className="flex-1">
              <label className="text-sm font-medium text-foreground/70 mb-2 block">Estado</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as any)}
                className="w-full px-3 py-2 bg-background/50 border border-primary/20 rounded-md text-foreground text-sm"
              >
                <option value="all">Todos</option>
                <option value="pending">Pendientes</option>
                <option value="active">En Turno</option>
                <option value="completed">Completados</option>
              </select>
            </div>
          </div>
        </div>

        {/* Lista de Turnos */}
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="elegant-card p-6 animate-pulse h-24" />
            ))}
          </div>
        ) : filteredShifts.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-16 h-16 rounded-full bg-muted/30 flex items-center justify-center mx-auto mb-4">
              <Clock className="w-8 h-8 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground text-lg">No hay turnos para esta búsqueda</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredShifts.map((shift: any) => (
              <Card key={shift.id} className="elegant-card overflow-hidden">
                <CardContent className="p-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4 items-center">
                    {/* Hora */}
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Horario</p>
                      <p className="font-semibold text-foreground">{shift.startTime} - {shift.endTime}</p>
                    </div>

                    {/* Agente */}
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Agente</p>
                      <p className="font-semibold text-foreground text-sm break-all">{shift.agentEmail.split("@")[0]}</p>
                    </div>

                    {/* Estado */}
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Estado</p>
                      <StatusBadge status={shift.status} />
                    </div>

                    {/* Limpio */}
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Condición</p>
                      <CleanStatusBadge foundClean={shift.record?.foundClean ?? null} />
                    </div>

                    {/* Tickets Pendientes */}
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Tickets Pendientes</p>
                      {shift.record?.pendingTickets && shift.record.pendingTickets.length > 0 ? (
                        <Badge variant="secondary" className="bg-red-500/20 text-red-300 border-red-500/30">
                          {shift.record.pendingTickets.length}
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">Ninguno</span>
                      )}
                    </div>

                    {/* Detalles */}
                    <div className="text-right">
                      {shift.record?.pendingTickets && shift.record.pendingTickets.length > 0 && (
                        <div className="text-xs text-muted-foreground">
                          <p className="font-mono text-red-400">{shift.record.pendingTickets.join(", ")}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
