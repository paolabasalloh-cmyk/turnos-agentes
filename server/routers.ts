import { z } from "zod";
import { parseExcelFile } from "./googleSheets";
import { generateShiftsExcel, getWeekRange } from "./excelExport";
import { syncShiftToGoogleSheets } from "./googleSheetsSync";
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
  getShiftsByWeek,
  getAllAgentEmails,
  getAllAgents,
  createAgent,
  updateAgent,
  deleteAgent,
  importAgentsFromCSV,
} from "./db";

const ADMIN_PIN = "admin2024";

const shiftsRouter = router({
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

  supervision: publicProcedure
    .input(z.object({ date: z.string().optional() }))
    .query(async ({ input }) => {
      const shiftList = input.date
        ? await getShiftsByDate(input.date)
        : await getAllShifts();
      const ids = shiftList.map((s) => s.id);
      const records = await getShiftRecordsByShiftIds(ids);
      return shiftList.map((s) => {
        const record = records.find((r) => r.shiftId === s.id);
        return {
          id: s.id,
          date: s.shiftDate,
          startTime: s.startTime,
          endTime: s.endTime,
          agentEmail: s.agentEmail,
          status: s.status,
          foundClean: record?.foundClean ?? null,
          pendingTickets: record?.pendingTickets ?? [],
          markedActiveAt: record?.markedActiveAt ?? null,
          completedAt: record?.completedAt ?? null,
        };
      });
    }),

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
        status: z.enum(["pending", "active", "completed", "cedido"]).optional(),
      })
    )
    .mutation(async ({ input }) => {
      if (input.pin !== ADMIN_PIN) throw new Error("PIN incorrecto");
      const { pin, id, ...data } = input;
      await updateShift(id, data);
      return { success: true };
    }),

  delete: publicProcedure
    .input(z.object({ pin: z.string(), id: z.number() }))
    .mutation(async ({ input }) => {
      if (input.pin !== ADMIN_PIN) throw new Error("PIN incorrecto");
      await deleteShift(input.id);
      return { success: true };
    }),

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
      const now = new Date();
      await updateShift(input.shiftId, { status: "active" });
      await upsertShiftRecord(input.shiftId, { markedActiveAt: now });
      
      // Sincronizar a Google Sheets
      await syncShiftToGoogleSheets({
        shiftDate: shift.shiftDate,
        startTime: shift.startTime,
        endTime: shift.endTime,
        agentEmail: shift.agentEmail,
        status: "active",
        markedActiveAt: now.toLocaleString("es-ES"),
      });
      
      return { success: true };
    }),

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
      // Solo guardar las respuestas iniciales, sin completar el turno
      await upsertShiftRecord(input.shiftId, {
        foundClean: input.foundClean,
        pendingTickets: input.pendingTickets,
      });
      
      return { success: true };
    }),

  finishShift: publicProcedure
    .input(
      z.object({
        shiftId: z.number(),
        agentEmail: z.string().email(),
      })
    )
    .mutation(async ({ input }) => {
      const shift = await getShiftById(input.shiftId);
      if (!shift) throw new Error("Turno no encontrado");
      if (shift.agentEmail.toLowerCase() !== input.agentEmail.toLowerCase()) {
        throw new Error("Este turno no te pertenece");
      }
      if (shift.status !== "active") {
        throw new Error("Solo puedes finalizar turnos que estan en turno");
      }
      const now = new Date();
      const record = await getShiftRecord(input.shiftId);
      await updateShift(input.shiftId, { status: "completed" });
      await upsertShiftRecord(input.shiftId, { completedAt: now });
      
      // Sincronizar a Google Sheets
      await syncShiftToGoogleSheets({
        shiftDate: shift.shiftDate,
        startTime: shift.startTime,
        endTime: shift.endTime,
        agentEmail: shift.agentEmail,
        status: "completed",
        foundClean: record?.foundClean,
        pendingTickets: record?.pendingTickets ?? [],
        completedAt: now.toLocaleString("es-ES"),
      });
      
      return { success: true };
    }),

  getAgents: publicProcedure
    .query(async () => {
      return await getAllAgentEmails();
    }),

  cedeShift: publicProcedure
    .input(
      z.object({
        shiftId: z.number(),
        agentEmail: z.string().email(),
        cedesToEmail: z.string().email(),
      })
    )
    .mutation(async ({ input }) => {
      const shift = await getShiftById(input.shiftId);
      if (!shift) throw new Error("Turno no encontrado");
      if (shift.agentEmail.toLowerCase() !== input.agentEmail.toLowerCase()) {
        throw new Error("Este turno no te pertenece");
      }
      if (shift.status !== "active" && shift.status !== "pending") {
        throw new Error("Solo puedes ceder turnos pendientes o en turno");
      }
      
      const now = new Date();
      const isPending = shift.status === "pending";
      
      // Marcar el turno original como cedido
      await updateShift(input.shiftId, {
        cedesTurn: true,
        cedesToEmail: input.cedesToEmail,
        status: "cedido",
      });
      
      // Crear nuevo turno para el agente que recibe
      // Si el turno original era pending, el nuevo tambien sera pending
      // Si el turno original era active, el nuevo sera active
      const newShift = await createShift({
        shiftDate: shift.shiftDate,
        startTime: shift.startTime,
        endTime: shift.endTime,
        agentEmail: input.cedesToEmail,
        status: isPending ? "pending" : "active",
      });
      
      // Si el turno original era active, copiar la informacion inicial
      const originalRecord = await getShiftRecord(input.shiftId);
      if (!isPending && originalRecord && newShift.insertId) {
        await upsertShiftRecord(Number(newShift.insertId), {
          foundClean: originalRecord.foundClean,
          pendingTickets: originalRecord.pendingTickets,
          markedActiveAt: now,
        });
      }
      
      // Sincronizar a Google Sheets solo si el turno era active
      if (!isPending) {
        await syncShiftToGoogleSheets({
          shiftDate: shift.shiftDate,
          startTime: shift.startTime,
          endTime: shift.endTime,
          agentEmail: input.cedesToEmail,
          status: "active",
          markedActiveAt: now.toLocaleString("es-ES"),
        });
      }
      
      return { success: true, newShiftId: newShift.insertId };
    }),

  detail: publicProcedure
    .input(z.object({ shiftId: z.number() }))
    .query(async ({ input }) => {
      const shift = await getShiftById(input.shiftId);
      if (!shift) throw new Error("Turno no encontrado");
      const record = await getShiftRecord(input.shiftId);
      return { ...shift, record: record ?? null };
    }),

  uploadCSV: publicProcedure
    .input(
      z.object({
        pin: z.string(),
        fileContent: z.string(),
        fileName: z.string(),
      })
    )
    .mutation(async ({ input }) => {
      if (input.pin !== ADMIN_PIN) throw new Error("PIN incorrecto");
      try {
        const fileBuffer = Buffer.from(input.fileContent, "base64");
        const shifts = await parseExcelFile(fileBuffer, input.fileName);
        if (shifts.length === 0) throw new Error("No se encontraron turnos en el archivo");

        let created = 0;
        for (const shift of shifts) {
          await createShift(shift);
          created++;
        }

        return {
          success: true,
          message: `Se cargaron ${created} turno${created !== 1 ? "s" : ""} correctamente`,
          count: created,
        };
      } catch (error: any) {
        throw new Error(`Error cargando archivo: ${error.message}`);
      }
    }),

  exportWeek: publicProcedure
    .input(z.object({ pin: z.string(), date: z.string() }))
    .query(async ({ input }) => {
      if (input.pin !== ADMIN_PIN) throw new Error("PIN incorrecto");
      try {
        const { startDate, endDate } = getWeekRange(input.date);
        const shifts = await getShiftsByWeek(startDate, endDate);
        
        if (shifts.length === 0) {
          throw new Error("No hay turnos para esta semana");
        }

        const excelBuffer = generateShiftsExcel(shifts, startDate, endDate);
        const base64 = excelBuffer.toString("base64");
        
        return {
          success: true,
          data: base64,
          fileName: `Turnos_${startDate}_a_${endDate}.xlsx`,
          count: shifts.length,
        };
      } catch (error: any) {
        throw new Error(`Error exportando turnos: ${error.message}`);
      }
    }),

  syncToGoogleSheets: publicProcedure
    .input(z.object({ pin: z.string() }))
    .mutation(async ({ input }) => {
      if (input.pin !== ADMIN_PIN) throw new Error("PIN incorrecto");
      try {
        const shifts = await getAllShifts();
        const ids = shifts.map((s) => s.id);
        const records = await getShiftRecordsByShiftIds(ids);
        
        let synced = 0;
        for (const shift of shifts) {
          const record = records.find((r) => r.shiftId === shift.id);
          await syncShiftToGoogleSheets({
            shiftDate: shift.shiftDate,
            startTime: shift.startTime,
            endTime: shift.endTime,
            agentEmail: shift.agentEmail,
            status: shift.status as "pending" | "active" | "completed",
            foundClean: record?.foundClean ?? null,
            pendingTickets: record?.pendingTickets ?? [],
            markedActiveAt: record?.markedActiveAt?.toLocaleString("es-ES"),
            completedAt: record?.completedAt?.toLocaleString("es-ES"),
          });
          synced++;
        }
        
        return {
          success: true,
          message: `Se sincronizaron ${synced} turno${synced !== 1 ? "s" : ""} a Google Sheets`,
          count: synced,
        };
      } catch (error: any) {
        throw new Error(`Error sincronizando a Google Sheets: ${error.message}`);
      }
    }),

  listAgents: publicProcedure
    .input(z.object({ pin: z.string() }))
    .query(async ({ input }) => {
      if (input.pin !== ADMIN_PIN) throw new Error("PIN incorrecto");
      return await getAllAgents();
    }),

  createAgent: publicProcedure
    .input(z.object({ pin: z.string(), email: z.string().email(), name: z.string().optional() }))
    .mutation(async ({ input }) => {
      if (input.pin !== ADMIN_PIN) throw new Error("PIN incorrecto");
      await createAgent(input.email, input.name);
      return { success: true };
    }),

  updateAgent: publicProcedure
    .input(z.object({ pin: z.string(), id: z.number(), name: z.string().optional(), active: z.boolean().optional() }))
    .mutation(async ({ input }) => {
      if (input.pin !== ADMIN_PIN) throw new Error("PIN incorrecto");
      await updateAgent(input.id, { name: input.name, active: input.active });
      return { success: true };
    }),

  deleteAgent: publicProcedure
    .input(z.object({ pin: z.string(), id: z.number() }))
    .mutation(async ({ input }) => {
      if (input.pin !== ADMIN_PIN) throw new Error("PIN incorrecto");
      await deleteAgent(input.id);
      return { success: true };
    }),

  importAgents: publicProcedure
    .input(z.object({ pin: z.string(), csvData: z.string() }))
    .mutation(async ({ input }) => {
      if (input.pin !== ADMIN_PIN) throw new Error("PIN incorrecto");
      const result = await importAgentsFromCSV(input.csvData);
      return result;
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
