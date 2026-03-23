"use client";
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Plus, Trash2, LogOut, Calendar, Clock, User, ShieldCheck, Loader2, Search, ChevronDown, FileDown, Pencil } from "lucide-react";
import { useLocation } from "wouter";
import { AGENTS, TIME_BLOCKS, ADMIN_PIN } from "@shared/constants";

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
  adminNotes: string;
}

const emptyForm: ShiftFormData = {
  shiftDate: new Date().toISOString().split("T")[0],
  startTime: "09:00",
  endTime: "10:00",
  agentEmail: "",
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
  const [selectedBlock, setSelectedBlock] = useState<{ start: string; end: string } | null>(null);
  const [agentSearch, setAgentSearch] = useState("");
  const [showAgentDropdown, setShowAgentDropdown] = useState(false);
  const [showAgentManager, setShowAgentManager] = useState(false);
  const [newAgentEmail, setNewAgentEmail] = useState("");
  const [newAgentName, setNewAgentName] = useState("");
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [importResults, setImportResults] = useState<any>(null);
  const [showImportResults, setShowImportResults] = useState(false);

  const utils = trpc.useUtils();

  const { data: shifts = [], isLoading } = trpc.shifts.list.useQuery(
    { pin: ADMIN_PIN, date: filterDate },
    { enabled: authenticated }
  );

  const { data: agents = [] } = trpc.shifts.listAgents.useQuery(
    { pin: ADMIN_PIN },
    { enabled: authenticated }
  );

  const createAgentMutation = trpc.shifts.createAgent.useMutation({
    onSuccess: () => {
      toast.success("Agente creado correctamente");
      utils.shifts.listAgents.invalidate();
      setNewAgentEmail("");
      setNewAgentName("");
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteAgentMutation = trpc.shifts.deleteAgent.useMutation({
    onSuccess: () => {
      toast.success("Agente eliminado");
      utils.shifts.listAgents.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const importAgentsMutation = trpc.shifts.importAgents.useMutation({
    onSuccess: (data) => {
      setImportResults(data);
      setShowImportResults(true);
      utils.shifts.listAgents.invalidate();
      setCsvFile(null);
      if (data.created > 0) {
        toast.success(`${data.created} agente${data.created !== 1 ? "s" : ""} importado${data.created !== 1 ? "s" : ""}`);
      }
    },
    onError: (e) => toast.error(e.message),
  });

  const createMutation = trpc.shifts.create.useMutation({
    onSuccess: () => {
      toast.success("Turno creado correctamente");
      utils.shifts.list.invalidate();
      setShowForm(false);
      setForm(emptyForm);
      setSelectedBlock(null);
      setAgentSearch("");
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
      setSelectedBlock(null);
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

  const exportWeekQuery = trpc.shifts.exportWeek.useQuery(
    { pin: ADMIN_PIN, date: filterDate },
    { enabled: false }
  );

  const syncGoogleSheetsMutation = trpc.shifts.syncToGoogleSheets.useMutation({
    onSuccess: (data) => {
      toast.success(data.message);
    },
    onError: (e) => toast.error(e.message),
  });

  const handleNewShift = () => {
    setEditingId(null);
    setForm({ ...emptyForm, shiftDate: filterDate });
    setSelectedBlock(null);
    setAgentSearch("");
    setShowForm(true);
  };

  const handleSyncGoogleSheets = async () => {
    try {
      await syncGoogleSheetsMutation.mutateAsync({ pin: ADMIN_PIN });
    } catch (error) {
      console.error("Error sincronizando:", error);
    }
  };

  const handleExportWeek = async () => {
    try {
      const result = await exportWeekQuery.refetch();
      if (result.data?.success && result.data?.data) {
        const binaryString = atob(result.data.data);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = result.data.fileName || "turnos.xlsx";
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        toast.success(`Exportados ${result.data.count} turnos`);
      }
    } catch (error: any) {
      toast.error(error.message || "Error al exportar");
    }
  };

  const handleSelectBlock = (block: { start: string; end: string }) => {
    setSelectedBlock(block);
    setForm({ ...form, startTime: block.start, endTime: block.end });
  };

  const handleSelectAgent = (email: string) => {
    setForm({ ...form, agentEmail: email });
    setAgentSearch("");
    setShowAgentDropdown(false);
  };

  const handleSaveShift = async () => {
    if (!form.shiftDate || !form.startTime || !form.endTime || !form.agentEmail) {
      toast.error("Completa todos los campos requeridos");
      return;
    }

    if (editingId) {
      updateMutation.mutate({ pin: ADMIN_PIN, id: editingId, ...form });
    } else {
      createMutation.mutate({ pin: ADMIN_PIN, ...form });
    }
  };

  const filteredAgents = AGENTS.filter((email) =>
    email.toLowerCase().includes(agentSearch.toLowerCase())
  );

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="elegant-card p-8 space-y-6">
            <div className="text-center">
              <div className="w-12 h-12 rounded-lg bg-primary/20 flex items-center justify-center mx-auto mb-3">
                <ShieldCheck className="w-6 h-6 text-primary" />
              </div>
              <h1 className="text-2xl font-bold text-foreground">Acceso Admin</h1>
              <p className="text-muted-foreground text-sm mt-1">Ingresa el PIN para continuar</p>
            </div>

            <div>
              <Label className="text-muted-foreground text-xs uppercase tracking-wider mb-2 block">PIN *</Label>
              <Input
                type="password"
                placeholder="••••••"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && pin === ADMIN_PIN && setAuthenticated(true)}
                className="bg-input border-border text-foreground text-center text-lg tracking-widest"
              />
            </div>

            <Button
              onClick={() => {
                if (pin === ADMIN_PIN) {
                  setAuthenticated(true);
                } else {
                  toast.error("PIN incorrecto");
                  setPin("");
                }
              }}
              className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
            >
              Ingresar
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-40">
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
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowAgentManager(!showAgentManager)}
              className="border-border text-foreground hover:bg-secondary gap-2"
            >
              <User className="w-4 h-4" />
              <span className="hidden sm:inline">Gestionar Agentes</span>
            </Button>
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
            <Button onClick={handleExportWeek} disabled={exportWeekQuery.isLoading} variant="outline" className="border-primary/30 text-primary hover:bg-primary/10 gap-2">
              {exportWeekQuery.isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileDown className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">Exportar Semana</span>
            </Button>
            <Button onClick={handleSyncGoogleSheets} disabled={syncGoogleSheetsMutation.isPending} variant="outline" className="border-primary/30 text-primary hover:bg-primary/10 gap-2">
              {syncGoogleSheetsMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileDown className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">Sincronizar Drive</span>
            </Button>
          </div>
        </div>

        <div className="gold-divider mb-8" />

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
              <div key={shift.id} className="elegant-card p-4 flex items-center justify-between hover:border-primary/50 transition-colors">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <Clock className="w-4 h-4 text-primary" />
                    <span className="font-semibold text-foreground">
                      {shift.startTime} - {shift.endTime}
                    </span>
                    <StatusBadge status={shift.status} />
                  </div>
                  <p className="text-sm text-muted-foreground">{shift.agentEmail}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditingId(shift.id);
                      setForm({
                        shiftDate: shift.shiftDate,
                        startTime: shift.startTime,
                        endTime: shift.endTime,
                        agentEmail: shift.agentEmail,
                        adminNotes: shift.adminNotes || "",
                      });
                      setSelectedBlock({ start: shift.startTime, end: shift.endTime });
                      setShowForm(true);
                    }}
                    className="text-muted-foreground hover:text-primary h-8 w-8 p-0"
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
      <Dialog open={showForm} onOpenChange={(v) => { setShowForm(v); if (!v) { setEditingId(null); setForm(emptyForm); setSelectedBlock(null); } }}>
        <DialogContent className="bg-card border-border text-foreground max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">
              {editingId ? "Editar turno" : "Nuevo turno"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-6 mt-4">
            {/* Fecha */}
            <div>
              <Label className="text-muted-foreground text-xs uppercase tracking-wider mb-2 block">Fecha *</Label>
              <Input
                type="date"
                value={form.shiftDate}
                onChange={(e) => setForm({ ...form, shiftDate: e.target.value })}
                className="bg-input border-border text-foreground"
              />
            </div>

            {/* Bloques de horas */}
            <div>
              <Label className="text-muted-foreground text-xs uppercase tracking-wider mb-3 block">Selecciona bloque horario *</Label>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-64 overflow-y-auto p-2 bg-secondary/20 rounded-lg border border-border">
                {TIME_BLOCKS.map((block, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSelectBlock(block)}
                    className={`px-2 py-2 rounded text-xs font-medium transition-all ${
                      selectedBlock?.start === block.start && selectedBlock?.end === block.end
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary border border-border text-foreground hover:border-primary/50"
                    }`}
                  >
                    {block.start}
                  </button>
                ))}
              </div>
              {selectedBlock && (
                <p className="text-xs text-primary mt-2">Bloque seleccionado: {selectedBlock.start} - {selectedBlock.end}</p>
              )}
            </div>

            {/* Seleccionar agente */}
            <div className="relative">
              <Label className="text-muted-foreground text-xs uppercase tracking-wider mb-2 block">Agente *</Label>
              <div className="relative">
                <div className="flex items-center gap-2 bg-input border border-border rounded-lg px-3 py-2">
                  <Search className="w-4 h-4 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Buscar agente..."
                    value={agentSearch}
                    onChange={(e) => setAgentSearch(e.target.value)}
                    onFocus={() => setShowAgentDropdown(true)}
                    className="flex-1 bg-transparent text-foreground placeholder:text-muted-foreground/50 outline-none text-sm"
                  />
                  <ChevronDown className="w-4 h-4 text-muted-foreground" />
                </div>

                {showAgentDropdown && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-card border border-border rounded-lg shadow-lg z-50 max-h-48 overflow-y-auto">
                    {filteredAgents.length === 0 ? (
                      <div className="p-3 text-center text-muted-foreground text-sm">No se encontraron agentes</div>
                    ) : (
                      filteredAgents.map((email) => (
                        <button
                          key={email}
                          onClick={() => handleSelectAgent(email)}
                          className={`w-full text-left px-3 py-2 text-sm hover:bg-secondary/50 transition-colors ${
                            form.agentEmail === email ? "bg-primary/20 text-primary font-medium" : "text-foreground"
                          }`}
                        >
                          {email}
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
              {form.agentEmail && (
                <p className="text-xs text-primary mt-2">Agente seleccionado: {form.agentEmail}</p>
              )}
            </div>

            {/* Botones */}
            <div className="flex gap-3 pt-4 border-t border-border">
              <Button
                variant="outline"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                  setForm(emptyForm);
                  setSelectedBlock(null);
                }}
                className="flex-1 border-border text-foreground hover:bg-secondary"
              >
                Cancelar
              </Button>
              <Button
                onClick={handleSaveShift}
                disabled={createMutation.isPending || updateMutation.isPending}
                className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90 font-semibold gap-2"
              >
                {createMutation.isPending || updateMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : null}
                {editingId ? "Actualizar" : "Crear"} turno
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal: Confirmar eliminación */}
      <Dialog open={deleteId !== null} onOpenChange={(v) => !v && setDeleteId(null)}>
        <DialogContent className="bg-card border-border text-foreground max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">Eliminar turno</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground text-sm">¿Estás seguro de que quieres eliminar este turno? Esta acción no se puede deshacer.</p>
          <div className="flex gap-3 pt-4">
            <Button
              variant="outline"
              onClick={() => setDeleteId(null)}
              className="flex-1 border-border text-foreground hover:bg-secondary"
            >
              Cancelar
            </Button>
            <Button
              onClick={() => deleteId && deleteMutation.mutate({ pin: ADMIN_PIN, id: deleteId })}
              disabled={deleteMutation.isPending}
              className="flex-1 bg-destructive text-destructive-foreground hover:bg-destructive/90 gap-2"
            >
              {deleteMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Eliminar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Agent Manager Modal */}
      {showAgentManager && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-background border border-border rounded-lg max-w-2xl w-full max-h-[80vh] overflow-y-auto">
            <div className="sticky top-0 bg-background border-b border-border p-6 flex items-center justify-between">
              <h2 className="text-xl font-bold text-foreground">Gestionar Agentes</h2>
              <button
                onClick={() => setShowAgentManager(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Import CSV section */}
              <div className="space-y-4 pb-6 border-b border-border">
                <h3 className="font-semibold text-foreground">Importar desde CSV</h3>
                <p className="text-xs text-muted-foreground">Formato: email,nombre (nombre es opcional)</p>
                <div className="space-y-3">
                  <div className="border-2 border-dashed border-border rounded-lg p-4 text-center">
                    <input
                      type="file"
                      accept=".csv"
                      onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                      className="hidden"
                      id="csv-upload"
                    />
                    <label htmlFor="csv-upload" className="cursor-pointer">
                      <div className="text-muted-foreground text-sm">
                        {csvFile ? (
                          <p className="font-medium text-foreground">{csvFile.name}</p>
                        ) : (
                          <p>Haz clic para seleccionar archivo CSV</p>
                        )}
                      </div>
                    </label>
                  </div>
                  <Button
                    onClick={async () => {
                      if (!csvFile) {
                        toast.error("Selecciona un archivo CSV");
                        return;
                      }
                      const text = await csvFile.text();
                      importAgentsMutation.mutate({ pin: ADMIN_PIN, csvData: text });
                    }}
                    disabled={importAgentsMutation.isPending || !csvFile}
                    className="w-full bg-blue-600 text-white hover:bg-blue-700 gap-2"
                  >
                    {importAgentsMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
                    Importar CSV
                  </Button>
                </div>
              </div>

              {/* Add new agent form */}
              <div className="space-y-4 pb-6 border-b border-border">
                <h3 className="font-semibold text-foreground">Agregar nuevo agente</h3>
                <div className="space-y-3">
                  <div>
                    <Label className="text-muted-foreground text-xs uppercase tracking-wider mb-2 block">Correo electrónico *</Label>
                    <Input
                      type="email"
                      placeholder="agente@empresa.com"
                      value={newAgentEmail}
                      onChange={(e) => setNewAgentEmail(e.target.value)}
                      className="bg-input border-border text-foreground"
                    />
                  </div>
                  <div>
                    <Label className="text-muted-foreground text-xs uppercase tracking-wider mb-2 block">Nombre (opcional)</Label>
                    <Input
                      placeholder="Nombre del agente"
                      value={newAgentName}
                      onChange={(e) => setNewAgentName(e.target.value)}
                      className="bg-input border-border text-foreground"
                    />
                  </div>
                  <Button
                    onClick={() => {
                      if (!newAgentEmail) {
                        toast.error("Ingresa un correo electrónico");
                        return;
                      }
                      createAgentMutation.mutate({ pin: ADMIN_PIN, email: newAgentEmail, name: newAgentName || undefined });
                    }}
                    disabled={createAgentMutation.isPending || !newAgentEmail}
                    className="w-full bg-primary text-primary-foreground hover:bg-primary/90 gap-2"
                  >
                    {createAgentMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                    Agregar Agente
                  </Button>
                </div>
              </div>

              {/* Agents list */}
              <div className="space-y-3">
                <h3 className="font-semibold text-foreground">Agentes ({agents.length})</h3>
                {agents.length === 0 ? (
                  <p className="text-muted-foreground text-sm">No hay agentes registrados</p>
                ) : (
                  <div className="space-y-2">
                    {agents.map((agent: any) => (
                      <div key={agent.id} className="flex items-center justify-between p-3 bg-secondary/50 border border-border rounded-lg">
                        <div>
                          <p className="font-medium text-foreground">{agent.name || agent.email}</p>
                          <p className="text-xs text-muted-foreground">{agent.email}</p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => deleteAgentMutation.mutate({ pin: ADMIN_PIN, id: agent.id })}
                          disabled={deleteAgentMutation.isPending}
                          className="text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Import Results Modal */}
      {showImportResults && importResults && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-background border border-border rounded-lg max-w-md w-full">
            <div className="border-b border-border p-6">
              <h2 className="text-xl font-bold text-foreground">Resultados de Importación</h2>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4 text-center">
                  <p className="text-2xl font-bold text-emerald-400">{importResults.created}</p>
                  <p className="text-xs text-muted-foreground mt-1">Creados</p>
                </div>
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4 text-center">
                  <p className="text-2xl font-bold text-amber-400">{importResults.skipped}</p>
                  <p className="text-xs text-muted-foreground mt-1">Omitidos</p>
                </div>
              </div>
              {importResults.errors && importResults.errors.length > 0 && (
                <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-4 max-h-40 overflow-y-auto">
                  <p className="text-xs font-semibold text-destructive mb-2">Errores:</p>
                  <ul className="space-y-1">
                    {importResults.errors.map((error: string, idx: number) => (
                      <li key={idx} className="text-xs text-destructive/80">{error}</li>
                    ))}
                  </ul>
                </div>
              )}
              <Button
                onClick={() => setShowImportResults(false)}
                className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
              >
                Cerrar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


