import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// Mock de Google Sheets sync para evitar timeout en tests
vi.mock("./_core/googleSheetsSync", () => ({
  syncShiftToGoogleSheets: vi.fn().mockResolvedValue(true),
}));

// Mock de la base de datos
vi.mock("./db", () => ({
  getAllShifts: vi.fn().mockResolvedValue([]),
  getShiftsByDate: vi.fn().mockResolvedValue([
    {
      id: 1,
      shiftDate: "2026-03-16",
      startTime: "09:00",
      endTime: "10:00",
      agentEmail: "agente@empresa.com",
      cedesTurn: false,
      cedesToEmail: null,
      status: "pending",
      adminNotes: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ]),
  getShiftsByAgent: vi.fn().mockResolvedValue([
    {
      id: 2,
      shiftDate: "2026-03-16",
      startTime: "10:00",
      endTime: "11:00",
      agentEmail: "agente@empresa.com",
      cedesTurn: false,
      cedesToEmail: null,
      status: "pending",
      adminNotes: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ]),
  getShiftById: vi.fn().mockResolvedValue({
    id: 1,
    shiftDate: "2026-03-16",
    startTime: "09:00",
    endTime: "10:00",
    agentEmail: "agente@empresa.com",
    cedesTurn: false,
    cedesToEmail: null,
    status: "pending",
    adminNotes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  }),
  createShift: vi.fn().mockResolvedValue({}),
  updateShift: vi.fn().mockResolvedValue(undefined),
  deleteShift: vi.fn().mockResolvedValue(undefined),
  getShiftRecord: vi.fn().mockResolvedValue(null),
  upsertShiftRecord: vi.fn().mockResolvedValue(undefined),
  getShiftRecordsByShiftIds: vi.fn().mockResolvedValue([]),
  getAllAgentEmails: vi.fn().mockResolvedValue(["agente@empresa.com"]),
  getAllAgents: vi.fn().mockResolvedValue([]),
  createAgent: vi.fn().mockResolvedValue({}),
  deleteAgent: vi.fn().mockResolvedValue(undefined),
  importAgentsFromCSV: vi.fn().mockResolvedValue({ created: 0, skipped: 0, errors: [] }),
  upsertUser: vi.fn(),
  getUserByOpenId: vi.fn(),
}));

function createCtx(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

describe("shifts.list", () => {
  it("rechaza PIN incorrecto", async () => {
    const caller = appRouter.createCaller(createCtx());
    await expect(caller.shifts.list({ pin: "wrong", date: "2026-03-16" })).rejects.toThrow("PIN incorrecto");
  });

  it("retorna turnos con PIN correcto", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.shifts.list({ pin: "admin2024", date: "2026-03-16" });
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBeGreaterThanOrEqual(1);
  });
});

describe("shifts.create", () => {
  it("rechaza PIN incorrecto", async () => {
    const caller = appRouter.createCaller(createCtx());
    await expect(
      caller.shifts.create({
        pin: "wrong",
        shiftDate: "2026-03-16",
        startTime: "09:00",
        endTime: "10:00",
        agentEmail: "agente@empresa.com",
        cedesTurn: false,
      })
    ).rejects.toThrow("PIN incorrecto");
  });

  it("crea turno con PIN correcto", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.shifts.create({
      pin: "admin2024",
      shiftDate: "2026-03-16",
      startTime: "09:00",
      endTime: "10:00",
      agentEmail: "agente@empresa.com",
      cedesTurn: false,
    });
    expect(result.success).toBe(true);
  });
});

describe("shifts.byAgent", () => {
  it("retorna turnos del agente por correo", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.shifts.byAgent({ email: "agente@empresa.com" });
    expect(Array.isArray(result)).toBe(true);
  });
});

describe("shifts.markActive", () => {
  it("activa el turno del agente correcto", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.shifts.markActive({
      shiftId: 1,
      agentEmail: "agente@empresa.com",
    });
    expect(result.success).toBe(true);
  });

  it("rechaza si el correo no coincide con el turno", async () => {
    const { getShiftById } = await import("./db");
    vi.mocked(getShiftById).mockResolvedValueOnce({
      id: 1,
      shiftDate: "2026-03-16",
      startTime: "09:00",
      endTime: "10:00",
      agentEmail: "otro@empresa.com",
      cedesTurn: false,
      cedesToEmail: null,
      status: "pending",
      adminNotes: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const caller = appRouter.createCaller(createCtx());
    await expect(
      caller.shifts.markActive({ shiftId: 1, agentEmail: "agente@empresa.com" })
    ).rejects.toThrow("Este turno no te pertenece");
  });
});

describe("shifts.delete", () => {
  it("elimina turno con PIN correcto", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.shifts.delete({ pin: "admin2024", id: 1 });
    expect(result.success).toBe(true);
  });
});
