import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, LogOut, Calendar, Clock, User, ChevronRight, ShieldCheck, Download, Loader2 } from "lucide-react";
import { useLocation } from "wouter";

const ADMIN_PIN = "admin2024";

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    pending: { label: "Pendiente", cls: "bg-amber-500/20 text-amber-300 border border-amber-500/30" },
    active: { label: "Activo", cls: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" },
    completed: { label: "Completado", cls: "bg-blue-500/20 text-blue-300 border border-blue-500/30" },
  };
  const s = map[status] ?? map.pending;
  return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${s.cls}`}>{s.label}</span>;
}

interface ShiftFormData {
  shiftDate: string;
  startTime: string;
  endTime: string;
  agentEmail: string;
  cedesTurn: boolean;
  cedesToEmail: string;
  adminNotes: string;
}

const emptyForm: ShiftFormData = {
  shiftDate: new Date().toISOString().split("T")[0],
  startTime: "09:00",
  endTime: "10:00",
  agentEmail: "",
  cedesTurn: false,
  cedesToEmail: "",
  adminNotes: "",
};

export default function Admin() {
  const [, setLocation] = useLocation();
  const [pin, setPin] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [filterDate, setFilterDate] = useState(new Date().toISOString().split("T")[0]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<ShiftFormData>(emptyForm);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [showGoogleSheets, setShowGoogleSheets] = useState(false);
  const [googleSheetsUrl, setGoogleSheetsUrl] = useState("");

  const utils = trpc.useUtils();

  const { data: shifts = [], isLoading } = trpc.shifts.list.useQuery(
    { pin: ADMIN_PIN, date: filterDate },
    { enabled: authenticated }
  );

  const createMutation = trpc.shifts.create.useMutation({
    onSuccess: () => {
      toast.success("Turno creado correctamente");
      utils.shifts.list.invalidate();
      setShowForm(false);
      setForm(emptyForm);
    },
    onError: (e) => toast.error(e.message),
  });

  const updateMutation = trpc.shifts.update.useMutation({
    onSuccess: () => {
      toast.success("Turno actualizado");
      utils.shifts.list.invalidate();
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteMutation = trpc.shifts.delete.useMutation({
    onSuccess: () => {
      toast.success("Turno eliminado");
      utils.shifts.list.invalidate();
      setDeleteId(null);
    },
    onError: (e) => toast.error(e.message),
  });

  const uploadCSVMutation = trpc.shifts.uploadCSV.useMutation({
    onSuccess: (data: any) => {
      toast.success(data.message);
      utils.shifts.list.invalidate();
      setShowGoogleSheets(false);
      setGoogleSheetsUrl("");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const handleLogin = () => {
    if (pin === ADMIN_PIN) {
      setAuthenticated(true);
    } else {
      toast.error("PIN incorrecto");
    }
  };

  const handleSubmit = () => {
    if (!form.agentEmail || !form.shiftDate || !form.startTime || !form.endTime) {
      toast.error("Completa todos los campos obligatorios");
      return;
    }
    const payload = {
      pin: ADMIN_PIN,
      shiftDate: form.shiftDate,
      startTime: form.startTime,
      endTime: form.endTime,
      agentEmail: form.agentEmail.toLowerCase().trim(),
      cedesTurn: form.cedesTurn,
      cedesToEmail: form.cedesTurn && form.cedesToEmail ? form.cedesToEmail.toLowerCase().trim() : null,
      adminNotes: form.adminNotes || null,
    };
    if (editingId) {
      updateMutation.mutate({ ...payload, id: editingId });
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleEdit = (shift: any) => {
    setEditingId(shift.id);
    setForm({
      shiftDate: shift.shiftDate,
      startTime: shift.startTime,
      endTime: shift.endTime,
      agentEmail: shift.agentEmail,
      cedesTurn: shift.cedesTurn,
      cedesToEmail: shift.cedesToEmail ?? "",
      adminNotes: shift.adminNotes ?? "",
    });
    setShowForm(true);
  };

  const handleNewShift = () => {
    setEditingId(null);
    setForm({ ...emptyForm, shiftDate: filterDate });
    setShowForm(true);
  };

  // ── Login screen ────────────────────────────────────────────────────────────
  if (!authenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="w-full max-w-sm animate-fade-in-up">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 border border-primary/30 mb-4">
              <ShieldCheck className="w-8 h-8 text-primary" />
            </div>
            <h1 className="text-3xl font-bold text-foreground mb-1">Panel Admin</h1>
            <p className="text-muted-foreground text-sm">Gestión de Turnos</p>
          </div>
          <div className="elegant-card p-6 space-y-4">
            <div>
              <Label htmlFor="pin" className="text-muted-foreground text-xs uppercase tracking-widest mb-2 block">
                PIN de acceso
              </Label>
              <Input
                id="pin"
                type="password"
                placeholder="••••••••"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                className="bg-input border-border text-foreground placeholder:text-muted-foreground/50 text-center text-lg tracking-widest"
              />
            </div>
            <Button onClick={handleLogin} className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-semibold">
              Ingresar
            </Button>
            <button
              onClick={() => setLocation("/")}
              className="w-full text-center text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              ← Volver a vista de agentes
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Admin dashboard ─────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="container py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground leading-none">Panel de Administrador</h1>
              <p className="text-xs text-muted-foreground">Gestión de Turnos</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setLocation("/")}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
            >
              <User className="w-4 h-4" />
              <span className="hidden sm:inline">Vista Agentes</span>
            </button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setAuthenticated(false)}
              className="text-muted-foreground hover:text-foreground"
            >
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="container py-8">
        {/* Controles superiores */}
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between mb-8">
          <div>
            <h2 className="text-2xl font-bold text-foreground">Turnos del día</h2>
            <p className="text-muted-foreground text-sm mt-0.5">
              {shifts.length} turno{shifts.length !== 1 ? "s" : ""} asignado{shifts.length !== 1 ? "s" : ""}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-secondary/50 border border-border rounded-lg px-3 py-2">
              <Calendar className="w-4 h-4 text-muted-foreground" />
              <Input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="border-0 bg-transparent p-0 h-auto text-sm text-foreground focus-visible:ring-0 w-36"
              />
            </div>
            <Button onClick={handleNewShift} className="bg-primary text-primary-foreground hover:bg-primary/90 gap-2">
              <Plus className="w-4 h-4" />
              <span>Nuevo turno</span>
            </Button>
            <Button onClick={() => setShowGoogleSheets(true)} variant="outline" className="border-primary/30 text-primary hover:bg-primary/10 gap-2">
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Google Sheets</span>
            </Button>
          </div>
        </div>

        {/* Separador dorado */}
        <div className="gold-divider mb-8" />

        {/* Tabla de turnos */}
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="elegant-card p-4 animate-pulse h-16" />
            ))}
          </div>
        ) : shifts.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-16 h-16 rounded-full bg-muted/30 flex items-center justify-center mx-auto mb-4">
              <Calendar className="w-8 h-8 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground text-lg">No hay turnos para esta fecha</p>
            <p className="text-muted-foreground/60 text-sm mt-1">Crea un nuevo turno con el botón de arriba</p>
          </div>
        ) : (
          <div className="space-y-3">
            {shifts.map((shift) => (
              <div
                key={shift.id}
                className="elegant-card p-4 flex flex-col sm:flex-row sm:items-center gap-4 animate-fade-in-up"
              >
                {/* Hora */}
                <div className="flex items-center gap-2 min-w-[110px]">
                  <Clock className="w-4 h-4 text-primary flex-shrink-0" />
                  <span className="text-sm font-semibold text-foreground tabular-nums">
                    {shift.startTime} – {shift.endTime}
                  </span>
                </div>

                {/* Agente */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{shift.agentEmail}</p>
                  {shift.cedesTurn && shift.cedesToEmail && (
                    <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                      <ChevronRight className="w-3 h-3 text-primary" />
                      Cedido a: {shift.cedesToEmail}
                    </p>
                  )}
                  {shift.adminNotes && (
                    <p className="text-xs text-muted-foreground/70 mt-0.5 italic truncate">{shift.adminNotes}</p>
                  )}
                </div>

                {/* Estado */}
                <div className="flex items-center gap-3">
                  <StatusBadge status={shift.status} />
                  {shift.record && (
                    <span className={`text-xs ${shift.record.foundClean ? "text-emerald-400" : "text-amber-400"}`}>
                      {shift.record.foundClean ? "✓ Limpio" : `⚠ ${(shift.record.pendingTickets as string[] ?? []).length} ticket(s)`}
                    </span>
                  )}
                </div>

                {/* Acciones */}
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleEdit(shift)}
                    className="text-muted-foreground hover:text-foreground h-8 w-8 p-0"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeleteId(shift.id)}
                    className="text-muted-foreground hover:text-destructive h-8 w-8 p-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Modal: Crear / Editar turno */}
      <Dialog open={showForm} onOpenChange={(v) => { setShowForm(v); if (!v) { setEditingId(null); setForm(emptyForm); } }}>
        <DialogContent className="bg-card border-border text-foreground max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">
              {editingId ? "Editar turno" : "Nuevo turno"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-muted-foreground text-xs uppercase tracking-wider mb-1.5 block">Fecha *</Label>
                <Input
                  type="date"
                  value={form.shiftDate}
                  onChange={(e) => setForm({ ...form, shiftDate: e.target.value })}
                  className="bg-input border-border text-foreground"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-muted-foreground text-xs uppercase tracking-wider mb-1.5 block">Inicio *</Label>
                  <Input
                    type="time"
                    value={form.startTime}
                    onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                    className="bg-input border-border text-foreground"
                  />
                </div>
                <div>
                  <Label className="text-muted-foreground text-xs uppercase tracking-wider mb-1.5 block">Fin *</Label>
                  <Input
                    type="time"
                    value={form.endTime}
                    onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                    className="bg-input border-border text-foreground"
                  />
                </div>
              </div>
            </div>

            <div>
              <Label className="text-muted-foreground text-xs uppercase tracking-wider mb-1.5 block">Correo del agente *</Label>
              <Input
                type="email"
                placeholder="agente@empresa.com"
                value={form.agentEmail}
                onChange={(e) => setForm({ ...form, agentEmail: e.target.value })}
                className="bg-input border-border text-foreground placeholder:text-muted-foreground/50"
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg bg-secondary/30 border border-border">
              <div>
                <p className="text-sm font-medium text-foreground">¿Cede el turno?</p>
                <p className="text-xs text-muted-foreground">El agente transfiere su turno a otro</p>
              </div>
              <Switch
                checked={form.cedesTurn}
                onCheckedChange={(v) => setForm({ ...form, cedesTurn: v, cedesToEmail: v ? form.cedesToEmail : "" })}
              />
            </div>

            {form.cedesTurn && (
              <div>
                <Label className="text-muted-foreground text-xs uppercase tracking-wider mb-1.5 block">Cede turno a (correo)</Label>
                <Input
                  type="email"
                  placeholder="otro.agente@empresa.com"
                  value={form.cedesToEmail}
                  onChange={(e) => setForm({ ...form, cedesToEmail: e.target.value })}
                  className="bg-input border-border text-foreground placeholder:text-muted-foreground/50"
                />
              </div>
            )}

            <div>
              <Label className="text-muted-foreground text-xs uppercase tracking-wider mb-1.5 block">Observaciones (opcional)</Label>
              <Input
                placeholder="Notas adicionales..."
                value={form.adminNotes}
                onChange={(e) => setForm({ ...form, adminNotes: e.target.value })}
                className="bg-input border-border text-foreground placeholder:text-muted-foreground/50"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                onClick={() => { setShowForm(false); setEditingId(null); setForm(emptyForm); }}
                className="flex-1 border-border text-foreground hover:bg-secondary"
              >
                Cancelar
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={createMutation.isPending || updateMutation.isPending}
                className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
              >
                {editingId ? "Guardar cambios" : "Crear turno"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal: Confirmar eliminación */}

      {/* Modal: Sincronizar desde Google Sheets */}
      <Dialog open={showGoogleSheets} onOpenChange={(v) => { setShowGoogleSheets(v); if (!v) setGoogleSheetsUrl(""); }}>
        <DialogContent className="bg-card border-border text-foreground max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Cargar turnos desde Excel/CSV</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label className="text-muted-foreground text-xs uppercase tracking-wider mb-2 block">Selecciona tu archivo *</Label>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = (event) => {
                    const content = event.target?.result as string;
                    setGoogleSheetsUrl(content);
                  };
                  reader.readAsDataURL(file);
                }}
                className="block w-full text-sm text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/90"
              />
              <p className="text-xs text-muted-foreground mt-2">
                Sube un archivo Excel (.xlsx, .xls) o CSV con las columnas: Fecha, Día, Hora Inicio, Hora Fin, Agente Asignado, Cede Turno, Turno Cedido A, Tickets Pendientes.
              </p>
            </div>
            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                onClick={() => { setShowGoogleSheets(false); setGoogleSheetsUrl(""); }}
                className="flex-1 border-border text-foreground hover:bg-secondary"
              >
                Cancelar
              </Button>
              <Button
                onClick={() => {
                  if (!googleSheetsUrl.trim()) {
                    toast.error("Selecciona un archivo");
                    return;
                  }
                  const base64Content = googleSheetsUrl.split(',')[1] || googleSheetsUrl;
                  const fileName = (document.querySelector('input[type="file"]') as HTMLInputElement)?.files?.[0]?.name || 'turnos.xlsx';
                  uploadCSVMutation.mutate({ pin: ADMIN_PIN, fileContent: base64Content, fileName });
                }}
                disabled={uploadCSVMutation.isPending || !googleSheetsUrl.trim()}
                className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90 font-semibold gap-2"
              >
                {uploadCSVMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                Cargar turnos
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={deleteId !== null} onOpenChange={(v) => !v && setDeleteId(null)}>
        <DialogContent className="bg-card border-border text-foreground max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">Eliminar turno</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground text-sm mt-2">
            ¿Estás seguro de que deseas eliminar este turno? Esta acción no se puede deshacer.
          </p>
          <div className="flex gap-3 mt-4">
            <Button variant="outline" onClick={() => setDeleteId(null)} className="flex-1 border-border text-foreground hover:bg-secondary">
              Cancelar
            </Button>
            <Button
              onClick={() => deleteId && deleteMutation.mutate({ pin: ADMIN_PIN, id: deleteId })}
              disabled={deleteMutation.isPending}
              className="flex-1 bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Eliminar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Agregar modal de Google Sheets antes del cierre del componente
