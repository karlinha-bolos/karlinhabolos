import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { getDb } from "@/db";
import { auditLogs, cashAccounts, cashMovements, cashSessions, customers, receivablePayments, receivables, sales } from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/auth";

export const runtime = "nodejs";
async function manager() { const user = await getAuthenticatedUser(); return user && user.role !== "driver" ? user : null; }
function cents(value: unknown): number | null {
  const raw = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim().replace(",", ".") : "";
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) return null;
  const [whole, fraction = ""] = raw.split(".");
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(result) && result > 0 ? result : null;
}
export async function GET() {
  try {
    if (!await manager()) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const db = getDb();
    const [customerRows, rows] = await Promise.all([
      db.select({ id: customers.id, name: customers.name }).from(customers).where(eq(customers.active, true)),
      db.select({ receivable: receivables, customerName: customers.name, saleNote: sales.customerNameAtSale })
        .from(receivables).innerJoin(customers, eq(receivables.customerId, customers.id))
        .innerJoin(sales, eq(receivables.saleId, sales.id)).orderBy(desc(receivables.dueDate), desc(receivables.createdAt)),
    ]);
    const today = new Date().toISOString().slice(0,10);
    const items = rows.map(row => ({ ...row.receivable, customerName: row.customerName, description: row.saleNote || "Venda faturada",
      status: Number(row.receivable.paidAmount) >= Number(row.receivable.amount) ? "paid" :
        (row.receivable.dueDate instanceof Date ? row.receivable.dueDate.toISOString().slice(0,10) : String(row.receivable.dueDate).slice(0,10)) < today ? "overdue" : Number(row.receivable.paidAmount) > 0 ? "partial" : "open" }));
    return NextResponse.json({ customers: customerRows, receivables: items }, { headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ error: "Não foi possível carregar as contas a receber." }, { status: 500 }); }
}
export async function POST(request: NextRequest) {
  try {
    const user = await manager();
    if (!user) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const body = await request.json();
    const action = body.action;
    const db = getDb();
    if (action === "create") {
      const customerId = typeof body.customerId === "string" ? body.customerId : "";
      const amount = cents(body.amount);
      const dueDate = typeof body.dueDate === "string" ? body.dueDate : "";
      const description = typeof body.description === "string" ? body.description.trim() : "";
      if (!customerId || amount === null || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || !description || description.length > 180)
        return NextResponse.json({ error: "Informe cliente, valor, vencimento e descrição." }, { status: 400 });
      const [customer] = await db.select({ id: customers.id, name: customers.name }).from(customers)
        .where(and(eq(customers.id, customerId), eq(customers.active, true))).limit(1);
      if (!customer) return NextResponse.json({ error: "Cliente não encontrado ou inativo." }, { status: 404 });
      const saleId = randomUUID(), receivableId = randomUUID();
      await db.transaction(async tx => {
        await tx.insert(sales).values({ id: saleId, customerId, customerNameAtSale: description, paymentType: "invoiced", total: (amount / 100).toFixed(2) });
        await tx.insert(receivables).values({ id: receivableId, customerId, saleId, amount: (amount / 100).toFixed(2), paidAmount: "0.00", dueDate, status: "open" });
        await tx.insert(auditLogs).values({ id: randomUUID(), userId: user.id, action: "create", entity: "receivable", entityId: receivableId, before: null,
          after: { customerId, customerName: customer.name, amount: (amount / 100).toFixed(2), dueDate, description }, reason: "Cadastro manual de conta a receber" });
      });
      return NextResponse.json({ success: true, id: receivableId }, { status: 201 });
    }
    if (action === "payment") {
      const receivableId = typeof body.receivableId === "string" ? body.receivableId : "";
      const amount = cents(body.amount);
      const paymentMethod = body.paymentMethod;
      if (!receivableId || amount === null || !["cash", "pix", "other"].includes(paymentMethod))
        return NextResponse.json({ error: "Informe título, valor recebido e forma de pagamento." }, { status: 400 });
      await db.transaction(async tx => {
        const [item] = await tx.select().from(receivables).where(eq(receivables.id, receivableId)).limit(1).for("update");
        if (!item) throw new Error("RECEIVABLE_NOT_FOUND");
        const currentPaid = Math.round(Number(item.paidAmount) * 100);
        const totalAmount = Math.round(Number(item.amount) * 100);
        const currentBalance = totalAmount - currentPaid;
        if (amount > currentBalance) throw new Error("RECEIVABLE_BALANCE_EXCEEDED");
        if (paymentMethod === "cash") {
          const [account] = await tx.select({ id: cashAccounts.id }).from(cashAccounts)
            .where(and(eq(cashAccounts.accountType, "factory"), eq(cashAccounts.active, true))).limit(1);
          if (!account) throw new Error("FACTORY_CASH_MISSING");
          const [session] = await tx.select({ id: cashSessions.id }).from(cashSessions)
            .where(and(eq(cashSessions.cashAccountId, account.id), eq(cashSessions.status, "open"))).orderBy(desc(cashSessions.openedAt)).limit(1);
          if (!session) throw new Error("FACTORY_CASH_CLOSED");
          await tx.insert(cashMovements).values({ id: randomUUID(), cashAccountId: account.id, sessionId: session.id,
            movementType: "entry", paymentMethod: "cash", amount: (amount / 100).toFixed(2),
            description: "Recebimento de conta faturada", referenceId: receivableId, createdBy: user.id });
        }
        const nextPaid = currentPaid + amount;
        const status = nextPaid >= totalAmount ? "paid" : "partial";
        await tx.insert(receivablePayments).values({ id: randomUUID(), receivableId, amount: (amount / 100).toFixed(2), paymentMethod, receivedBy: user.id });
        await tx.update(receivables).set({ paidAmount: (nextPaid / 100).toFixed(2), status }).where(eq(receivables.id, receivableId));
        await tx.insert(auditLogs).values({ id: randomUUID(), userId: user.id, action: "payment", entity: "receivable", entityId: receivableId,
          before: { paidAmount: item.paidAmount, status: item.status }, after: { paidAmount: (nextPaid / 100).toFixed(2), status, paymentAmount: (amount / 100).toFixed(2), paymentMethod }, reason: "Recebimento parcial ou total de conta faturada" });
      });
      return NextResponse.json({ success: true });
    }
    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  } catch (error) {
    if (error instanceof Error && error.message === "RECEIVABLE_NOT_FOUND") return NextResponse.json({ error: "Conta a receber não encontrada." }, { status: 404 });
    if (error instanceof Error && error.message === "RECEIVABLE_BALANCE_EXCEEDED") return NextResponse.json({ error: "O recebimento não pode ser maior que o saldo em aberto." }, { status: 409 });
    if (error instanceof Error && error.message === "FACTORY_CASH_MISSING") return NextResponse.json({ error: "O caixa da fábrica ainda não está cadastrado." }, { status: 409 });
    if (error instanceof Error && error.message === "FACTORY_CASH_CLOSED") return NextResponse.json({ error: "Abra uma sessão do caixa da fábrica antes de registrar recebimento em dinheiro." }, { status: 409 });
    return NextResponse.json({ error: "Não foi possível registrar a operação financeira." }, { status: 500 });
  }
}
