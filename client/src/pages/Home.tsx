import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  Search,
  Clock,
  CheckCircle2,
  AlertCircle,
  CircleDot,
  Plus,
  X,
  CalendarDays,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { useLocation } from "wouter";

// ── Helpers ──────────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string; icon: React.ReactNode }> = {
    pending: {
      label: "Pendiente",
      cls: "bg-amber-500/20 text-amber-300 border border-amber-500/30",
      icon: <CircleDot className="w-3 h-3" />,
    },
    active: {
      label: "En turno",
      cls: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30",
      icon: <CircleDot className="w-3 h-3 animate-pulse" />,
    },
    completed: {
      label: "Completado",
      cls: "bg-blue-500/20 text-blue-300 border border-blue-500/30",
      icon: <CheckCircle2 className="w-3 h-3" />,
    },
  };
  const s = map[status] ?? map.pending;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${s.cls}`}>
      {s.icon}
      {s.label}
    </span>
  );
}

function formatDate(dateStr: string) {
  const [year, month, day] = dateStr.split("-").map(Number);
  const d = new Date(year, month - 1, day);
  return d.toLocaleDateString("es-ES", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
}

// ── Componente de tarjeta de turno ────────────────────────────────────────────

interface ShiftCardProps {
  shift: any;
  agentEmail: string;
  onRefresh: () => void;
}

function ShiftCard({ shift, agentEmail, onRefresh }: ShiftCardProps) {
  const [showReport, setShowReport] = useState(false);
  const [foundClean, setFoundClean] = useState<boolean | null>(null);
  const [tickets, setTickets] = useState<string[]>([]);
  const [newTicket, setNewTicket] = useState("");
  const [wantsToCede, setWantsToCede] = useState(false);
  const [cedesToEmail, setCedesToEmail] = useState("");
  const [showCedePendingModal, setShowCedePendingModal] = useState(false);
  const [cedePendingEmail, setCedePendingEmail] = useState("");

  const utils = trpc.useUtils();
  const agentsQuery = trpc.shifts.getAgents.useQuery();
  const agents = agentsQuery.data || [];

  const markActiveMutation = trpc.shifts.markActive.useMutation({
    onSuccess: () => {
      toast.success("¡Turno activado! Ahora responde las preguntas iniciales.");
      setShowReport(true);
      utils.shifts.byAgent.invalidate();
      onRefresh();
    },
    onError: (e) => toast.error(e.message),
  });

  const submitMutation = trpc.shifts.submitRecord.useMutation({
    onSuccess: () => {
      toast.success("Turno iniciado. Ahora puedes trabajar.");
      utils.shifts.byAgent.invalidate();
      onRefresh();
      setShowReport(false);
      setFoundClean(null);
      setTickets([]);
    },
    onError: (e) => toast.error(e.message),
  });

  const finishMutation = trpc.shifts.finishShift.useMutation({
    onSuccess: () => {
      toast.success("Turno finalizado correctamente");
      utils.shifts.byAgent.invalidate();
      onRefresh();
    },
    onError: (e) => toast.error(e.message),
  });

  const cedeMutation = trpc.shifts.cedeShift.useMutation({
    onSuccess: () => {
      toast.success("Turno cedido correctamente");
      utils.shifts.byAgent.invalidate();
      onRefresh();
      setShowReport(false);
      setWantsToCede(false);
      setCedesToEmail("");
      setFoundClean(null);
      setTickets([]);
    },
    onError: (e) => toast.error(e.message),
  });

  const addTicket = () => {
    const t = newTicket.trim();
    if (!t) return;
    if (tickets.includes(t)) { toast.error("Ese ticket ya fue agregado"); return; }
    setTickets([...tickets, t]);
    setNewTicket("");
  };

  const removeTicket = (t: string) => setTickets(tickets.filter((x) => x !== t));

  const handleSubmitReport = () => {
    if (foundClean === null) { toast.error("Indica si encontraste todo limpio"); return; }
    if (!foundClean && tickets.length === 0) { toast.error("Agrega al menos un número de ticket pendiente"); return; }
    submitMutation.mutate({
      shiftId: shift.id,
      agentEmail,
      foundClean,
      pendingTickets: foundClean ? [] : tickets,
    });
  };

  const record = shift.record;
  const pendingTickets: string[] = record?.pendingTickets ?? [];

  return (
    <div className="elegant-card overflow-hidden animate-fade-in-up">
      {/* Franja de color según estado */}
      <div
        className={`h-1 w-full ${
          shift.status === "active"
            ? "bg-emerald-500"
            : shift.status === "completed"
            ? "bg-blue-500"
            : "bg-amber-500"
        }`}
      />

      <div className="p-5">
        {/* Cabecera */}
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <CalendarDays className="w-4 h-4 text-primary" />
              <span className="text-sm text-muted-foreground capitalize">{formatDate(shift.shiftDate)}</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-primary" />
              <span className="text-xl font-bold text-foreground tabular-nums">
                {shift.startTime} – {shift.endTime}
              </span>
            </div>
          </div>
          <StatusBadge status={shift.status} />
        </div>

        {/* Reporte completado */}
        {shift.status === "completed" && record && (
          <div className="mt-3 p-3 rounded-lg bg-secondary/30 border border-border space-y-2">
            <div className="flex items-center gap-2">
              {record.foundClean ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-400" />
              )}
              <span className={`text-sm font-medium ${record.foundClean ? "text-emerald-400" : "text-amber-400"}`}>
                {record.foundClean ? "Turno recibido limpio" : "Se encontraron tickets pendientes"}
              </span>
            </div>
            {!record.foundClean && pendingTickets.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {pendingTickets.map((t: string) => (
                  <span
                    key={t}
                    className="inline-flex items-center px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-mono"
                  >
                    #{t}
                  </span>
                ))}
              </div>
            )}
            {record.markedActiveAt && (
              <p className="text-xs text-muted-foreground/60 mt-1">
                Activado: {new Date(record.markedActiveAt).toLocaleString("es-ES")}
              </p>
            )}
          </div>
        )}

        {/* Botón para marcar turno activo (solo si está pendiente) */}
        {shift.status === "pending" && !showReport && (
          <div className="flex gap-2 mt-3">
            <Button
              onClick={() => markActiveMutation.mutate({ shiftId: shift.id, agentEmail })}
              disabled={markActiveMutation.isPending}
              className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90 font-semibold gap-2"
            >
              {markActiveMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CircleDot className="w-4 h-4" />
              )}
              Marcar que estoy en turno
            </Button>
            <Button
              onClick={() => setShowCedePendingModal(true)}
              variant="outline"
              className="flex-1 border-amber-500/30 text-amber-300 hover:bg-amber-500/10 font-semibold gap-2"
            >
              ⚠ Ceder turno
            </Button>
          </div>
        )}

        {/* Botón para finalizar turno (solo si está en turno y no hay formulario abierto) */}
        {shift.status === "active" && !showReport && (
          <Button
            onClick={() => finishMutation.mutate({ shiftId: shift.id, agentEmail })}
            disabled={finishMutation.isPending}
            className="w-full mt-3 bg-emerald-600 text-white hover:bg-emerald-700 font-semibold gap-2"
          >
            {finishMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            Finalizar turno
          </Button>
        )}

        {/* Formulario de reporte al iniciar turno */}
        {(shift.status === "pending" || shift.status === "active") && showReport && (
          <div className="mt-4 space-y-4 border-t border-border pt-4">
            <p className="text-sm font-semibold text-foreground">Preguntas iniciales del turno</p>

            {/* ¿Encontraste todo limpio? */}
            <div>
              <Label className="text-muted-foreground text-xs uppercase tracking-wider mb-2 block">
                ¿Encontraste todo limpio al recibir el turno?
              </Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => { setFoundClean(true); setTickets([]); }}
                  className={`py-2.5 px-4 rounded-lg border text-sm font-medium transition-all ${
                    foundClean === true
                      ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300"
                      : "border-border text-muted-foreground hover:border-emerald-500/30 hover:text-emerald-300"
                  }`}
                >
                  ✓ Sí, todo limpio
                </button>
                <button
                  onClick={() => setFoundClean(false)}
                  className={`py-2.5 px-4 rounded-lg border text-sm font-medium transition-all ${
                    foundClean === false
                      ? "bg-amber-500/20 border-amber-500/50 text-amber-300"
                      : "border-border text-muted-foreground hover:border-amber-500/30 hover:text-amber-300"
                  }`}
                >
                  ⚠ No, hay pendientes
                </button>
              </div>
            </div>

            {/* Tickets pendientes */}
            {foundClean === false && (
              <div>
                <Label className="text-muted-foreground text-xs uppercase tracking-wider mb-2 block">
                  Números de tickets pendientes del agente anterior
                </Label>
                <div className="flex gap-2 mb-2">
                  <Input
                    placeholder="Ej: 123456"
                    value={newTicket}
                    onChange={(e) => setNewTicket(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addTicket()}
                    className="bg-input border-border text-foreground placeholder:text-muted-foreground/50 font-mono"
                  />
                  <Button
                    onClick={addTicket}
                    size="sm"
                    variant="outline"
                    className="border-primary/30 text-primary hover:bg-primary/10 px-3"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
                {tickets.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 p-2.5 rounded-lg bg-secondary/30 border border-border">
                    {tickets.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-mono"
                      >
                        #{t}
                        <button onClick={() => removeTicket(t)} className="hover:text-red-400 transition-colors">
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Opción de ceder turno */}
            <div>
              <Label className="text-muted-foreground text-xs uppercase tracking-wider mb-2 block">
                ¿Deseas ceder este turno a otro agente?
              </Label>
              <div className="grid grid-cols-2 gap-2 mb-3">
                <button
                  onClick={() => { setWantsToCede(false); setCedesToEmail(""); }}
                  className={`py-2.5 px-4 rounded-lg border text-sm font-medium transition-all ${
                    !wantsToCede
                      ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300"
                      : "border-border text-muted-foreground hover:border-emerald-500/30 hover:text-emerald-300"
                  }`}
                >
                  ✓ No, continúo
                </button>
                <button
                  onClick={() => setWantsToCede(true)}
                  className={`py-2.5 px-4 rounded-lg border text-sm font-medium transition-all ${
                    wantsToCede
                      ? "bg-amber-500/20 border-amber-500/50 text-amber-300"
                      : "border-border text-muted-foreground hover:border-amber-500/30 hover:text-amber-300"
                  }`}
                >
                  ⚠ Sí, cedo el turno
                </button>
              </div>
              {wantsToCede && (
                <div className="mb-3">
                  <Label className="text-muted-foreground text-xs uppercase tracking-wider mb-2 block">
                    Selecciona el agente que recibirá el turno
                  </Label>
                  <select
                    value={cedesToEmail}
                    onChange={(e) => setCedesToEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-input text-foreground placeholder:text-muted-foreground/50"
                  >
                    <option value="">-- Selecciona un agente --</option>
                    {agents.filter((a: string) => a !== agentEmail).map((agent: string) => (
                      <option key={agent} value={agent}>
                        {agent}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Botones de acción */}
            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => {
                  setShowReport(false);
                  setFoundClean(null);
                  setTickets([]);
                }}
                className="flex-1 border-border text-foreground hover:bg-secondary"
              >
                Cancelar
              </Button>
              {wantsToCede ? (
                <Button
                  onClick={() => {
                    if (!cedesToEmail) {
                      toast.error("Selecciona un agente para ceder el turno");
                      return;
                    }
                    cedeMutation.mutate({
                      shiftId: shift.id,
                      agentEmail,
                      cedesToEmail,
                    });
                  }}
                  disabled={cedeMutation.isPending || !cedesToEmail}
                  className="flex-1 bg-amber-600 text-white hover:bg-amber-700 font-semibold gap-2"
                >
                  {cedeMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : null}
                  Ceder turno
                </Button>
              ) : (
                <Button
                  onClick={handleSubmitReport}
                  disabled={submitMutation.isPending || foundClean === null}
                  className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90 font-semibold gap-2"
                >
                  {submitMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : null}
                  Confirmar y continuar
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Modal para ceder turno pending */}
        {showCedePendingModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-background border border-border rounded-lg p-6 max-w-sm w-full mx-4 space-y-4">
              <h3 className="text-lg font-semibold text-foreground">Ceder turno</h3>
              <p className="text-sm text-muted-foreground">
                Selecciona el agente que recibira este turno
              </p>
              <select
                value={cedePendingEmail}
                onChange={(e) => setCedePendingEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-input text-foreground placeholder:text-muted-foreground/50"
              >
                <option value="">-- Selecciona un agente --</option>
                {agents.filter((a: string) => a !== agentEmail).map((agent: string) => (
                  <option key={agent} value={agent}>
                    {agent}
                  </option>
                ))}
              </select>
              <div className="flex gap-2 pt-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowCedePendingModal(false);
                    setCedePendingEmail("");
                  }}
                  className="flex-1 border-border text-foreground hover:bg-secondary"
                >
                  Cancelar
                </Button>
                <Button
                  onClick={() => {
                    if (!cedePendingEmail) {
                      toast.error("Selecciona un agente");
                      return;
                    }
                    cedeMutation.mutate({
                      shiftId: shift.id,
                      agentEmail,
                      cedesToEmail: cedePendingEmail,
                    });
                    setShowCedePendingModal(false);
                    setCedePendingEmail("");
                  }}
                  disabled={cedeMutation.isPending || !cedePendingEmail}
                  className="flex-1 bg-amber-600 text-white hover:bg-amber-700 font-semibold gap-2"
                >
                  {cedeMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : null}
                  Ceder
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Página principal ──────────────────────────────────────────────────────────

export default function Home() {
  const [agentEmail, setAgentEmail] = useState("");
  const [searching, setSearching] = useState(false);
  const [, setLocation] = useLocation();

  const shiftsQuery = trpc.shifts.byAgent.useQuery(
    { email: agentEmail },
    { enabled: false }
  );

  const handleSearch = async () => {
    if (!agentEmail.trim()) {
      toast.error("Ingresa tu correo electrónico");
      return;
    }
    setSearching(true);
    await shiftsQuery.refetch();
    setSearching(false);
  };

  const handleAdminAccess = () => {
    setLocation("/admin");
  };

  const shifts = (shiftsQuery.data || []).filter((s: any) => !s.cedesTurn);
  const today = new Date().toISOString().split("T")[0];

  const todayShifts = shifts.filter((s: any) => s.shiftDate === today);
  const upcomingShifts = shifts.filter((s: any) => s.shiftDate > today);
  const pastShifts = shifts.filter((s: any) => s.shiftDate < today);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border sticky top-0 z-40 bg-background/95 backdrop-blur-sm">
        <div className="container max-w-6xl mx-auto px-4 py-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Gestión de Turnos</h1>
            <p className="text-sm text-muted-foreground">Portal de Agentes</p>
          </div>
          <div className="flex gap-2">
            <Button
              onClick={() => setLocation("/supervision")}
              variant="outline"
              className="border-border text-foreground hover:bg-secondary gap-2"
            >
              <Clock className="w-4 h-4" />
              Dashboard
            </Button>
            <Button
              onClick={handleAdminAccess}
              variant="outline"
              className="border-border text-foreground hover:bg-secondary gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              Admin
            </Button>
          </div>
        </div>
      </header>

      {/* Contenido principal */}
      <main className="container max-w-6xl mx-auto px-4 py-8">
        {!searching && shiftsQuery.data === undefined ? (
          // Búsqueda inicial
          <div className="max-w-md mx-auto">
            <div className="elegant-card p-8 text-center">
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Clock className="w-8 h-8 text-primary" />
              </div>
              <h2 className="text-2xl font-bold text-foreground mb-2">Consulta tus turnos</h2>
              <p className="text-muted-foreground text-sm mb-6">
                Ingresa tu correo electrónico para ver tus turnos asignados y gestionar tu actividad.
              </p>
              <div className="space-y-3">
                <Input
                  type="email"
                  placeholder="tu.correo@empresa.com"
                  value={agentEmail}
                  onChange={(e) => setAgentEmail(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                  className="bg-input border-border text-foreground placeholder:text-muted-foreground/50"
                />
                <Button
                  onClick={handleSearch}
                  disabled={searching}
                  className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-semibold gap-2"
                >
                  {searching ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Search className="w-4 h-4" />
                  )}
                  Buscar
                </Button>
              </div>
            </div>
          </div>
        ) : shiftsQuery.isLoading ? (
          <div className="flex justify-center items-center py-12">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          </div>
        ) : shifts.length === 0 ? (
          <div className="max-w-md mx-auto elegant-card p-8 text-center">
            <AlertCircle className="w-12 h-12 text-amber-400 mx-auto mb-3" />
            <h3 className="text-lg font-semibold text-foreground mb-2">No hay turnos asignados</h3>
            <p className="text-muted-foreground text-sm mb-4">
              No se encontraron turnos para {agentEmail}
            </p>
            <Button
              onClick={() => {
                setAgentEmail("");
              }}
              variant="outline"
              className="border-border text-foreground hover:bg-secondary"
            >
              Buscar otro correo
            </Button>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Turnos de hoy */}
            {todayShifts.length > 0 && (
              <section>
                <h2 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">
                  <span className="w-2 h-2 bg-primary rounded-full" />
                  Hoy
                </h2>
                <div className="grid gap-4">
                  {todayShifts.map((shift: any) => (
                    <ShiftCard
                      key={shift.id}
                      shift={shift}
                      agentEmail={agentEmail}
                      onRefresh={() => shiftsQuery.refetch()}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Próximos turnos */}
            {upcomingShifts.length > 0 && (
              <section>
                <h2 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">
                  <span className="w-2 h-2 bg-primary rounded-full" />
                  Próximos
                </h2>
                <div className="grid gap-4">
                  {upcomingShifts.map((shift: any) => (
                    <ShiftCard
                      key={shift.id}
                      shift={shift}
                      agentEmail={agentEmail}
                      onRefresh={() => shiftsQuery.refetch()}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Turnos anteriores */}
            {pastShifts.length > 0 && (
              <section>
                <h2 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">
                  <span className="w-2 h-2 bg-primary rounded-full" />
                  Anteriores
                </h2>
                <div className="grid gap-4">
                  {pastShifts.map((shift: any) => (
                    <ShiftCard
                      key={shift.id}
                      shift={shift}
                      agentEmail={agentEmail}
                      onRefresh={() => shiftsQuery.refetch()}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
