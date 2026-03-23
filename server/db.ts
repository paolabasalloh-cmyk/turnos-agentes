import { eq, and, desc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, shifts, shiftRecords, InsertShift, InsertShiftRecord, agents } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) { console.warn("[Database] Cannot upsert user: database not available"); return; }
  try {
    const values: InsertUser = { openId: user.openId };
    const updateSet: Record<string, unknown> = {};
    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];
    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };
    textFields.forEach(assignNullable);
    if (user.lastSignedIn !== undefined) { values.lastSignedIn = user.lastSignedIn; updateSet.lastSignedIn = user.lastSignedIn; }
    if (user.role !== undefined) { values.role = user.role; updateSet.role = user.role; }
    else if (user.openId === ENV.ownerOpenId) { values.role = 'admin'; updateSet.role = 'admin'; }
    if (!values.lastSignedIn) values.lastSignedIn = new Date();
    if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();
    await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
  } catch (error) { console.error("[Database] Failed to upsert user:", error); throw error; }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) { console.warn("[Database] Cannot get user: database not available"); return undefined; }
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ─── Shifts ───────────────────────────────────────────────────────────────────

export async function getAllShifts() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(shifts).orderBy(shifts.shiftDate, shifts.startTime);
}

export async function getShiftsByDate(date: string) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(shifts).where(eq(shifts.shiftDate, date)).orderBy(shifts.startTime);
}

export async function getShiftsByAgent(email: string) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(shifts).where(eq(shifts.agentEmail, email)).orderBy(desc(shifts.shiftDate), shifts.startTime);
}

export async function getShiftsByWeek(startDate: string, endDate: string) {
  const db = await getDb();
  if (!db) return [];
  const { gte, lte } = await import('drizzle-orm');
  return db.select().from(shifts).where(and(gte(shifts.shiftDate, startDate), lte(shifts.shiftDate, endDate))).orderBy(shifts.shiftDate, shifts.startTime);
}

export async function getShiftById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(shifts).where(eq(shifts.id, id)).limit(1);
  return result[0];
}

export async function createShift(data: InsertShift) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(shifts).values(data);
  return { insertId: (result as any)[0]?.insertId || (result as any).insertId };
}

export async function updateShift(id: number, data: Partial<InsertShift>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(shifts).set(data).where(eq(shifts.id, id));
}

export async function deleteShift(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(shiftRecords).where(eq(shiftRecords.shiftId, id));
  await db.delete(shifts).where(eq(shifts.id, id));
}

// ─── Shift Records ────────────────────────────────────────────────────────────

export async function getShiftRecord(shiftId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(shiftRecords).where(eq(shiftRecords.shiftId, shiftId)).limit(1);
  return result[0];
}

export async function upsertShiftRecord(shiftId: number, data: Partial<InsertShiftRecord>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const existing = await getShiftRecord(shiftId);
  if (existing) {
    await db.update(shiftRecords).set(data).where(eq(shiftRecords.shiftId, shiftId));
  } else {
    await db.insert(shiftRecords).values({ shiftId, ...data });
  }
}

export async function getShiftRecordsByShiftIds(shiftIds: number[]) {
  if (shiftIds.length === 0) return [];
  const db = await getDb();
  if (!db) return [];
  const results = [];
  for (const id of shiftIds) {
    const r = await getShiftRecord(id);
    if (r) results.push(r);
  }
  return results;
}

export async function getAllAgentEmails() {
  const db = await getDb();
  if (!db) return [];
  const allAgents = await db.select({ email: agents.email }).from(agents).where(eq(agents.active, true));
  return allAgents.map((a: any) => a.email).filter(Boolean).sort();
}

export async function getAllAgents() {
  const db = await getDb();
  if (!db) return [];
  const allAgents = await db.select().from(agents).orderBy(agents.email);
  return allAgents;
}

export async function createAgent(email: string, name?: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(agents).values({ email, name, active: true });
  return result;
}

export async function updateAgent(id: number, data: { name?: string; active?: boolean }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(agents).set(data).where(eq(agents.id, id));
}

export async function deleteAgent(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(agents).where(eq(agents.id, id));
}

export async function importAgentsFromCSV(csvData: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const lines = csvData.trim().split('\n');
  if (lines.length < 1) throw new Error("El archivo CSV está vacío");
  
  // Parse header
  const header = lines[0].toLowerCase().split(',').map(h => h.trim());
  const emailIndex = header.indexOf('email');
  const nameIndex = header.indexOf('nombre') >= 0 ? header.indexOf('nombre') : header.indexOf('name');
  
  if (emailIndex === -1) {
    throw new Error("El CSV debe contener una columna 'email'");
  }
  
  const results = { created: 0, skipped: 0, errors: [] as string[] };
  
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    
    const values = line.split(',').map(v => v.trim());
    const email = values[emailIndex];
    const name = nameIndex >= 0 ? values[nameIndex] : undefined;
    
    if (!email) {
      results.errors.push(`Fila ${i + 1}: email vacío`);
      results.skipped++;
      continue;
    }
    
    // Validate email format
    if (!email.includes('@')) {
      results.errors.push(`Fila ${i + 1}: "${email}" no es un email válido`);
      results.skipped++;
      continue;
    }
    
    try {
      // Check if agent already exists
      const existing = await db.select().from(agents).where(eq(agents.email, email));
      if (existing.length > 0) {
        results.errors.push(`Fila ${i + 1}: "${email}" ya existe`);
        results.skipped++;
        continue;
      }
      
      await db.insert(agents).values({ email, name: name || undefined, active: true });
      results.created++;
    } catch (error: any) {
      results.errors.push(`Fila ${i + 1}: ${error.message}`);
      results.skipped++;
    }
  }
  
  return results;
}
