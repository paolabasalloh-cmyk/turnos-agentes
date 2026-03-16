import { z } from "zod";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import {
  getAllShifts,
  getShiftsByDate,
  getShiftsByAgent,
  getShiftById,
  createShift,
  updateShift,
  deleteShift,
  getShiftRecord,
  upsertShiftRecord,
  getShiftRecordsByShiftIds,
} from "./db";

// PIN de administrador simple (sin OAuth)
const ADMIN_PIN = "admin2024";

const shiftsRouter = router({
  // ─── Admin: listar todos los turnos (con filtro opcional por fecha) ──────────
  list: publicProcedure
    .input(z.object({ date: z.string().optional(), pin: z.string() }))
    .query(async ({ input }) => {
      if (input.pin !== ADMIN_PIN) throw new Error("PIN incorrecto");
      const shiftList = input.date
        ? await getShiftsByDate(input.date)
        : await getAllShifts();
      const ids = shiftList.map((s) => s.id);
      const records = await getShiftRecordsByShiftIds(ids);
      return shiftList.map((s) => ({
        ...s,
        record: records.find((r) => r.shiftId === s.id) ?? null,
      }));
    }),

  // ─── Admin: crear turno ───────────────────────────────────────────────────────
  create: publicProcedure
    .input(
      z.object({
        pin: z.string(),
        shiftDate: z.string(),
        startTime: z.string(),
        endTime: z.string(),
        agentEmail: z.string().email(),
        cedesTurn: z.boolean().default(false),
        cedesToEmail: z.string().email().optional().nullable(),
        adminNotes: z.string().optional().nullable(),
      })
    )
    .mutation(async ({ input }) => {
      if (input.pin !== ADMIN_PIN) throw new Error("PIN incorrecto");
      const { pin, ...data } = input;
      await createShift({
        ...data,
        cedesTurn: data.cedesTurn ?? false,
        cedesToEmail: data.cedesToEmail ?? null,
        adminNotes: data.adminNotes ?? null,
      });
      return { success: true };
    }),

  // ─── Admin: actualizar turno ──────────────────────────────────────────────────
  update: publicProcedure
    .input(
      z.object({
        pin: z.string(),
        id: z.number(),
        shiftDate: z.string().optional(),
        startTime: z.string().optional(),
        endTime: z.string().optional(),
        agentEmail: z.string().email().optional(),
        cedesTurn: z.boolean().optional(),
        cedesToEmail: z.string().email().optional().nullable(),
        adminNotes: z.string().optional().nullable(),
        status: z.enum(["pending", "active", "completed"]).optional(),
      })
    )
    .mutation(async ({ input }) => {
      if (input.pin !== ADMIN_PIN) throw new Error("PIN incorrecto");
      const { pin, id, ...data } = input;
      await updateShift(id, data);
      return { success: true };
    }),

  // ─── Admin: eliminar turno ────────────────────────────────────────────────────
  delete: publicProcedure
    .input(z.object({ pin: z.string(), id: z.number() }))
    .mutation(async ({ input }) => {
      if (input.pin !== ADMIN_PIN) throw new Error("PIN incorrecto");
      await deleteShift(input.id);
      return { success: true };
    }),

  // ─── Agente: buscar turnos por correo ─────────────────────────────────────────
  byAgent: publicProcedure
    .input(z.object({ email: z.string().email() }))
    .query(async ({ input }) => {
      const shiftList = await getShiftsByAgent(input.email.toLowerCase().trim());
      const ids = shiftList.map((s) => s.id);
      const records = await getShiftRecordsByShiftIds(ids);
      return shiftList.map((s) => ({
        ...s,
        record: records.find((r) => r.shiftId === s.id) ?? null,
      }));
    }),

  // ─── Agente: marcar turno como activo ─────────────────────────────────────────
  markActive: publicProcedure
    .input(z.object({ shiftId: z.number(), agentEmail: z.string().email() }))
    .mutation(async ({ input }) => {
      const shift = await getShiftById(input.shiftId);
      if (!shift) throw new Error("Turno no encontrado");
      if (shift.agentEmail.toLowerCase() !== input.agentEmail.toLowerCase()) {
        throw new Error("Este turno no te pertenece");
      }
      if (shift.status !== "pending") {
        throw new Error("El turno ya fue activado");
      }
      await updateShift(input.shiftId, { status: "active" });
      await upsertShiftRecord(input.shiftId, { markedActiveAt: new Date() });
      return { success: true };
    }),

  // ─── Agente: enviar reporte del turno (limpio + tickets pendientes) ───────────
  submitRecord: publicProcedure
    .input(
      z.object({
        shiftId: z.number(),
        agentEmail: z.string().email(),
        foundClean: z.boolean(),
        pendingTickets: z.array(z.string()).default([]),
      })
    )
    .mutation(async ({ input }) => {
      const shift = await getShiftById(input.shiftId);
      if (!shift) throw new Error("Turno no encontrado");
      if (shift.agentEmail.toLowerCase() !== input.agentEmail.toLowerCase()) {
        throw new Error("Este turno no te pertenece");
      }
      await upsertShiftRecord(input.shiftId, {
        foundClean: input.foundClean,
        pendingTickets: input.pendingTickets,
        completedAt: new Date(),
      });
      await updateShift(input.shiftId, { status: "completed" });
      return { success: true };
    }),

  // ─── Obtener detalle de un turno con su registro ──────────────────────────────
  detail: publicProcedure
    .input(z.object({ shiftId: z.number() }))
    .query(async ({ input }) => {
      const shift = await getShiftById(input.shiftId);
      if (!shift) throw new Error("Turno no encontrado");
      const record = await getShiftRecord(input.shiftId);
      return { ...shift, record: record ?? null };
    }),
});

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  shifts: shiftsRouter,
});

export type AppRouter = typeof appRouter;
