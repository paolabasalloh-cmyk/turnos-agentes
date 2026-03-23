import {
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
  boolean,
  date,
  time,
  json,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Tabla de turnos: cada fila representa un turno asignado a un agente en una fecha y franja horaria.
 */
export const shifts = mysqlTable("shifts", {
  id: int("id").autoincrement().primaryKey(),
  /** Fecha del turno en formato YYYY-MM-DD */
  shiftDate: varchar("shiftDate", { length: 10 }).notNull(),
  /** Hora de inicio en formato HH:MM */
  startTime: varchar("startTime", { length: 5 }).notNull(),
  /** Hora de fin en formato HH:MM */
  endTime: varchar("endTime", { length: 5 }).notNull(),
  /** Correo electrónico del agente asignado */
  agentEmail: varchar("agentEmail", { length: 320 }).notNull(),
  /** ¿El agente cede el turno a otro? */
  cedesTurn: boolean("cedesTurn").default(false).notNull(),
  /** Correo del agente al que se cede el turno (opcional) */
  cedesToEmail: varchar("cedesToEmail", { length: 320 }),
  /** Estado del turno */
  status: mysqlEnum("status", ["pending", "active", "completed", "cedido"]).default("pending").notNull(),
  /** Observaciones del administrador */
  adminNotes: text("adminNotes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Shift = typeof shifts.$inferSelect;
export type InsertShift = typeof shifts.$inferInsert;

/**
 * Tabla de registros de turno: lo que el agente reporta al iniciar/completar su turno.
 */
export const shiftRecords = mysqlTable("shiftRecords", {
  id: int("id").autoincrement().primaryKey(),
  shiftId: int("shiftId").notNull(),
  /** Timestamp en que el agente marcó inicio de turno */
  markedActiveAt: timestamp("markedActiveAt"),
  /** ¿El agente encontró todo limpio al recibir el turno? */
  foundClean: boolean("foundClean"),
  /** Array JSON de números de tickets pendientes dejados por el agente anterior */
  pendingTickets: json("pendingTickets").$type<string[]>().default([]),
  /** Timestamp en que el agente completó/cerró el turno */
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ShiftRecord = typeof shiftRecords.$inferSelect;
export type InsertShiftRecord = typeof shiftRecords.$inferInsert;

/**
 * Tabla de agentes: lista de agentes disponibles para asignar turnos
 */
export const agents = mysqlTable("agents", {
  id: int("id").autoincrement().primaryKey(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  name: varchar("name", { length: 255 }),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Agent = typeof agents.$inferSelect;
export type InsertAgent = typeof agents.$inferInsert;
