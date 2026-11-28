import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { getDb } from "@/db";
import { auditLogs, cashAccounts, cashMovements, cashSessions, drivers, users } from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/auth";

export const runtime = "nodejs";
async function manager() {
  const user = await getAuthenticatedUser();
  return user && user.role !== "driver" ? user : null;
}
function cents(value: unknown): number | null {
  const raw = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim() : "";
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) return null;
  const [whole, fraction = ""] = raw.split(".");
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(result) ? result : null;
}
function balance(opening: unknown, movements: { movementType: string; amount: unknown }[]) {
  return Math.round(Number(opening || 0) * 100) + movements.reduce((sum, item) => {
    const value = Math.round(Number(item.amount) * 100);
    return sum + (item.movementType === "expense" || item.movementType === "fuel_withdrawal" ? -value : value);
  }, 0);
}
export async function GET() {
  try {
    if (!await manager()) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const db = getDb();
    const accounts = await db.select({
      id: cashAccounts.id, name: cashAccounts.name, accountType: cashAccounts.accountType,
      driverId: cashAccounts.driverId, active: cashAccounts.active, driverName: users.name,
    }).from(cashAccounts).leftJoin(drivers, eq(cashAccounts.driverId, drivers.id))
      .leftJoin(users, eq(drivers.userId, users.id)).orderBy(cashAccounts.name);
    const result = [];
    for (const account of accounts) {
      const [session] = await db.select().from(cashSessions)
        .where(and(eq(cashSessions.cashAccountId, account.id), eq(cashSessions.status, "open")))
        .orderBy(desc(cashSessions.openedAt)).limit(1);
      let currentBalance = 0;
      let recentMovements: { id: string; movementType: string; amount: string; description: string; createdAt: Date }[] = [];
      if (session) {
        const allMovements = await db.select({ movementType: cashMovements.movementType, amount: cashMovements.amount })
          .from(cashMovements).where(eq(cashMovements.sessionId, session.id));
        const latestMovements = await db.select({
          id: cashMovements.id, movementType: cashMovements.movementType, amount: cashMovements.amount,
          description: cashMovements.description, createdAt: cashMovements.createdAt,
        }).from(cashMovements).where(eq(cashMovements.sessionId, session.id)).orderBy(desc(cashMovements.createdAt)).limit(30);
        currentBalance = balance(session.openingBalance, allMovements) / 100;
        recentMovements = latestMovements;
      }
      result.push({ ...account, session: session ? { id: session.id, openedAt: session.openedAt, openingBalance: session.openingBalance } : null, currentBalance, recentMovements });
    }
    return NextResponse.json({ accounts: result }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Não foi possível carregar os caixas." }, { status: 500 });
  }
}
export async function POST(request: NextRequest) {
  try {
    const admin = await manager();
    if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const body = await request.json();
    const action = body.action;
    const db = getDb();
    if (action === "ensure_accounts") {
      const activeDrivers = await db.select({ id: drivers.id, name: users.name }).from(drivers)
        .innerJoin(users, eq(drivers.userId, users.id)).where(eq(drivers.active, true));
      let created = 0;
      await db.transaction(async tx => {
        const [factory] = await tx.select({ id: cashAccounts.id }).from(cashAccounts).where(eq(cashAccounts.accountType, "factory")).limit(1);
        if (!factory) { await tx.insert(cashAccounts).values({ id: randomUUID(), name: "Caixa da fábrica", accountType: "factory" }); created++; }
        for (const driver of activeDrivers) {
          const [existing] = await tx.select({ id: cashAccounts.id }).from(cashAccounts)
            .where(and(eq(cashAccounts.driverId, driver.id), eq(cashAccounts.accountType, "driver"))).limit(1);
          if (!existing) {
            await tx.insert(cashAccounts).values({ id: randomUUID(), name: "Caixa - " + driver.name, accountType: "driver", driverId: driver.id });
            created++;
          }
        }
        if (created) await tx.insert(auditLogs).values({
          id: randomUUID(), userId: admin.id, action: "create_missing_driver_cash_accounts",
          entity: "cash_accounts", entityId: "bulk", before: null, after: { created },
          reason: "Regularização de caixas individuais dos motoristas",
        });
      });
      return NextResponse.json({ success: true, created });
    }
    if (action === "open_session") {
      const accountId = typeof body.accountId === "string" ? body.accountId : "";
      const opening = cents(body.openingBalance);
      if (!accountId || opening === null) return NextResponse.json({ error: "Informe o caixa e o saldo inicial válido." }, { status: 400 });
      const [account] = await db.select({ id: cashAccounts.id }).from(cashAccounts)
        .where(and(eq(cashAccounts.id, accountId), eq(cashAccounts.active, true))).limit(1);
      if (!account) return NextResponse.json({ error: "Caixa não encontrado ou inativo." }, { status: 404 });
      const [open] = await db.select({ id: cashSessions.id }).from(cashSessions)
        .where(and(eq(cashSessions.cashAccountId, accountId), eq(cashSessions.status, "open"))).limit(1);
      if (open) return NextResponse.json({ error: "Este caixa já possui uma sessão aberta." }, { status: 409 });
      const id = randomUUID();
      await db.transaction(async tx => {
        await tx.insert(cashSessions).values({ id, cashAccountId: accountId, openedBy: admin.id, openingBalance: (opening / 100).toFixed(2), status: "open" });
        await tx.insert(auditLogs).values({
          id: randomUUID(), userId: admin.id, action: "open", entity: "cash_session", entityId: id,
          before: null, after: { accountId, openingBalance: (opening / 100).toFixed(2) }, reason: "Abertura de caixa",
        });
      });
      return NextResponse.json({ success: true, sessionId: id }, { status: 201 });
    }
    if (action === "movement") {
      const sessionId = typeof body.sessionId === "string" ? body.sessionId : "";
      const movementType = body.movementType === "entry" || body.movementType === "expense" ? body.movementType : null;
      const amount = cents(body.amount);
      const description = typeof body.description === "string" ? body.description.trim() : "";
      if (!sessionId || !movementType || amount === null || amount <= 0 || !description || description.length > 500) {
        return NextResponse.json({ error: "Informe tipo, valor positivo e descrição do lançamento." }, { status: 400 });
      }
      const [session] = await db.select().from(cashSessions)
        .where(and(eq(cashSessions.id, sessionId), eq(cashSessions.status, "open"))).limit(1);
      if (!session) return NextResponse.json({ error: "Sessão de caixa não está aberta." }, { status: 409 });
      if (movementType === "expense") {
        const movements = await db.select({ movementType: cashMovements.movementType, amount: cashMovements.amount })
          .from(cashMovements).where(eq(cashMovements.sessionId, sessionId));
        if (balance(session.openingBalance, movements) < amount) return NextResponse.json({ error: "Saldo insuficiente para essa despesa." }, { status: 400 });
      }
      const id = randomUUID();
      await db.transaction(async tx => {
        await tx.insert(cashMovements).values({
          id, cashAccountId: session.cashAccountId, sessionId, movementType,
          paymentMethod: "cash", amount: (amount / 100).toFixed(2), description,
          createdBy: admin.id,
        });
        await tx.insert(auditLogs).values({
          id: randomUUID(), userId: admin.id, action: movementType, entity: "cash_movement", entityId: id,
          before: null, after: { sessionId, amount: (amount / 100).toFixed(2), description },
          reason: "Lançamento no caixa",
        });
      });
      return NextResponse.json({ success: true, movementId: id }, { status: 201 });
    }
    if (action === "close_session") {
      const sessionId = typeof body.sessionId === "string" ? body.sessionId : "";
      const [session] = await db.select().from(cashSessions)
        .where(and(eq(cashSessions.id, sessionId), eq(cashSessions.status, "open"))).limit(1);
      if (!session) return NextResponse.json({ error: "Sessão aberta não encontrada." }, { status: 404 });
      const movements = await db.select({ movementType: cashMovements.movementType, amount: cashMovements.amount })
        .from(cashMovements).where(eq(cashMovements.sessionId, sessionId));
      const finalBalance = balance(session.openingBalance, movements);
      if (finalBalance < 0) return NextResponse.json({ error: "O saldo calculado está negativo. Confira os lançamentos antes de fechar." }, { status: 409 });
      await db.transaction(async tx => {
        await tx.update(cashSessions).set({
          status: "closed", closedBy: admin.id, closedAt: new Date(), closingBalance: (finalBalance / 100).toFixed(2),
        }).where(and(eq(cashSessions.id, sessionId), eq(cashSessions.status, "open")));
        await tx.insert(auditLogs).values({
          id: randomUUID(), userId: admin.id, action: "close", entity: "cash_session", entityId: sessionId,
          before: { status: "open" }, after: { status: "closed", closingBalance: (finalBalance / 100).toFixed(2) },
          reason: "Fechamento de caixa",
        });
      });
      return NextResponse.json({ success: true, closingBalance: (finalBalance / 100).toFixed(2) });
    }
    return NextResponse.json({ error: "Ação financeira inválida." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Não foi possível concluir a operação do caixa." }, { status: 500 });
  }
}
