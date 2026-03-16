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
  ChevronRight,
  Plus,
  X,
  ShieldCheck,
  CalendarDays,
  Loader2,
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

  const utils = trpc.useUtils();

  const markActiveMutation = trpc.shifts.markActive.useMutation({
    onSuccess: () => {
      toast.success("¡Turno activado! Bienvenido a tu gestión.");
      utils.shifts.byAgent.invalidate();
      onRefresh();
    },
    onError: (e) => toast.error(e.message),
  });

  const submitMutation = trpc.shifts.submitRecord.useMutation({
    onSuccess: () => {
      toast.success("Reporte enviado correctamente");
      utils.shifts.byAgent.invalidate();
      onRefresh();
      setShowReport(false);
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

        {/* Cedido */}
        {shift.cedesTurn && shift.cedesToEmail && (
          <div className="flex items-center gap-2 mb-3 p-2.5 rounded-lg bg-secondary/40 border border-border">
            <ChevronRight className="w-4 h-4 text-primary flex-shrink-0" />
            <p className="text-xs text-muted-foreground">
              Turno cedido a: <span className="text-foreground font-medium">{shift.cedesToEmail}</span>
            </p>
          </div>
        )}

        {/* Reporte existente (completado) */}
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

        {/* Acciones para turno pendiente */}
        {shift.status === "pending" && (
          <Button
            onClick={() => markActiveMutation.mutate({ shiftId: shift.id, agentEmail })}
            disabled={markActiveMutation.isPending}
            className="w-full mt-3 bg-primary text-primary-foreground hover:bg-primary/90 font-semibold gap-2"
          >
            {markActiveMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CircleDot className="w-4 h-4" />
            )}
            Marcar que estoy en turno
          </Button>
        )}

        {/* Acciones para turno activo */}
        {shift.status === "active" && !showReport && (
          <Button
            onClick={() => setShowReport(true)}
            variant="outline"
            className="w-full mt-3 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10 gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            Completar turno y reportar
          </Button>
        )}

        {/* Formulario de reporte */}
        {shift.status === "active" && showReport && (
          <div className="mt-4 space-y-4 border-t border-border pt-4">
            <p className="text-sm font-semibold text-foreground">Reporte de recepción de turno</p>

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
                        <button onClick={() => removeTicket(t)} className="hover:text-red-400 transition-colors ml-0.5">
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => { setShowReport(false); setFoundClean(null); setTickets([]); }}
                className="text-muted-foreground hover:text-foreground"
              >
                Cancelar
              </Button>
              <Button
                onClick={handleSubmitReport}
                disabled={submitMutation.isPending || foundClean === null}
                className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90 font-semibold gap-2"
              >
                {submitMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                Enviar reporte
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Página principal ──────────────────────────────────────────────────────────

export default function Home() {
  const [, setLocation] = useLocation();
  const [emailInput, setEmailInput] = useState("");
  const [searchEmail, setSearchEmail] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const { data: shifts = [], isLoading, error } = trpc.shifts.byAgent.useQuery(
    { email: searchEmail },
    { enabled: searchEmail.length > 0 }
  );

  const handleSearch = () => {
    const email = emailInput.trim().toLowerCase();
    if (!email || !email.includes("@")) {
      toast.error("Ingresa un correo electrónico válido");
      return;
    }
    setSearchEmail(email);
  };

  const today = new Date().toISOString().split("T")[0];
  const todayShifts = shifts.filter((s) => s.shiftDate === today);
  const upcomingShifts = shifts.filter((s) => s.shiftDate > today);
  const pastShifts = shifts.filter((s) => s.shiftDate < today);

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="border-b border-border bg-card/30 backdrop-blur-sm">
        <div className="container py-5 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground leading-tight">Gestión de Turnos</h1>
            <p className="text-xs text-muted-foreground mt-0.5 tracking-wide">Portal de Agentes</p>
          </div>
          <button
            onClick={() => setLocation("/admin")}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors px-3 py-1.5 rounded-lg border border-border hover:border-primary/30"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Admin
          </button>
        </div>
      </header>

      <main className="container py-10">
        {/* Hero / Buscador */}
        <div className="max-w-xl mx-auto text-center mb-12">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 mb-5">
            <Clock className="w-7 h-7 text-primary" />
          </div>
          <h2 className="text-3xl font-bold text-foreground mb-2">Consulta tus turnos</h2>
          <p className="text-muted-foreground mb-8">
            Ingresa tu correo electrónico para ver tus turnos asignados y gestionar tu actividad.
          </p>

          <div className="flex gap-2">
            <Input
              type="email"
              placeholder="tu.correo@empresa.com"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              className="bg-input border-border text-foreground placeholder:text-muted-foreground/50 text-base h-12"
            />
            <Button
              onClick={handleSearch}
              className="bg-primary text-primary-foreground hover:bg-primary/90 h-12 px-5 gap-2 font-semibold"
            >
              <Search className="w-4 h-4" />
              <span className="hidden sm:inline">Buscar</span>
            </Button>
          </div>
        </div>

        {/* Separador dorado */}
        {searchEmail && <div className="gold-divider mb-10" />}

        {/* Resultados */}
        {isLoading && (
          <div className="flex items-center justify-center py-16 gap-3">
            <Loader2 className="w-6 h-6 text-primary animate-spin" />
            <span className="text-muted-foreground">Buscando turnos...</span>
          </div>
        )}

        {!isLoading && searchEmail && shifts.length === 0 && (
          <div className="text-center py-16">
            <div className="w-16 h-16 rounded-full bg-muted/20 flex items-center justify-center mx-auto mb-4">
              <Search className="w-8 h-8 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground text-lg">No se encontraron turnos</p>
            <p className="text-muted-foreground/60 text-sm mt-1">
              No hay turnos asignados para <span className="text-foreground font-mono">{searchEmail}</span>
            </p>
          </div>
        )}

        {!isLoading && shifts.length > 0 && (
          <div className="max-w-2xl mx-auto space-y-10">
            {/* Turnos de hoy */}
            {todayShifts.length > 0 && (
              <section>
                <div className="flex items-center gap-2 mb-4">
                  <span className="w-2 h-2 rounded-full bg-primary" />
                  <h3 className="text-sm font-semibold text-primary uppercase tracking-widest">Hoy</h3>
                </div>
                <div className="space-y-3">
                  {todayShifts.map((s) => (
                    <ShiftCard
                      key={s.id}
                      shift={s}
                      agentEmail={searchEmail}
                      onRefresh={() => setRefreshKey((k) => k + 1)}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Próximos turnos */}
            {upcomingShifts.length > 0 && (
              <section>
                <div className="flex items-center gap-2 mb-4">
                  <span className="w-2 h-2 rounded-full bg-blue-400" />
                  <h3 className="text-sm font-semibold text-blue-400 uppercase tracking-widest">Próximos</h3>
                </div>
                <div className="space-y-3">
                  {upcomingShifts.map((s) => (
                    <ShiftCard
                      key={s.id}
                      shift={s}
                      agentEmail={searchEmail}
                      onRefresh={() => setRefreshKey((k) => k + 1)}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Turnos pasados */}
            {pastShifts.length > 0 && (
              <section>
                <div className="flex items-center gap-2 mb-4">
                  <span className="w-2 h-2 rounded-full bg-muted-foreground" />
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest">Anteriores</h3>
                </div>
                <div className="space-y-3 opacity-70">
                  {pastShifts.map((s) => (
                    <ShiftCard
                      key={s.id}
                      shift={s}
                      agentEmail={searchEmail}
                      onRefresh={() => setRefreshKey((k) => k + 1)}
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
