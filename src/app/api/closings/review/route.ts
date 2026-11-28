import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { getDb } from "@/db";
import { auditLogs, dailyClosings, dailyDispatches, drivers, users } from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/auth";

export const runtime = "nodejs";

async function manager() {
  const user = await getAuthenticatedUser();
  return user && user.role !== "driver" ? user : null;
}

export async function GET() {
  try {
    const user = await manager();
    if (!user) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const rows = await getDb().select({
      id: dailyClosings.id,
      dispatchId: dailyClosings.dispatchId,
      driverId: dailyClosings.driverId,
      driverName: users.name,
      dispatchDate: dailyDispatches.dispatchDate,
      smallQuantity: dailyDispatches.smallQuantity,
      largeQuantity: dailyDispatches.largeQuantity,
      smallExchanged: dailyClosings.smallExchanged,
      largeExchanged: dailyClosings.largeExchanged,
      smallReturned: dailyClosings.smallReturned,
      largeReturned: dailyClosings.largeReturned,
      cashReceived: dailyClosings.cashReceived,
      pixReceived: dailyClosings.pixReceived,
      invoicedSales: dailyClosings.invoicedSales,
      invoicedSaleCount: dailyClosings.invoicedSaleCount,
      grossSalesTotal: dailyClosings.grossSalesTotal,
      fuelCashWithdrawalTotal: dailyClosings.fuelCashWithdrawalTotal,
      returnCondition: dailyClosings.returnCondition,
      discrepancyReason: dailyClosings.discrepancyReason,
      status: dailyClosings.status,
      submittedAt: dailyClosings.submittedAt,
    }).from(dailyClosings)
      .innerJoin(dailyDispatches, eq(dailyClosings.dispatchId, dailyDispatches.id))
      .innerJoin(drivers, eq(dailyClosings.driverId, drivers.id))
      .innerJoin(users, eq(drivers.userId, users.id))
      .orderBy(desc(dailyClosings.submittedAt)).limit(200);
    return NextResponse.json({ closings: rows }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Não foi possível carregar os fechamentos." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await manager();
    if (!user) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const body = await request.json();
    const id = typeof body.id === "string" ? body.id : "";
    const status = body.status === "approved" || body.status === "needs_correction" ? body.status : null;
    const reviewNotes = typeof body.reviewNotes === "string" ? body.reviewNotes.trim() : "";
    if (!id || !status || (status === "needs_correction" && !reviewNotes)) {
      return NextResponse.json({ error: "Informe o fechamento, a decisão e, se houver correção, o motivo." }, { status: 400 });
    }
    const db = getDb();
    const [closing] = await db.select().from(dailyClosings).where(eq(dailyClosings.id, id)).limit(1);
    if (!closing) return NextResponse.json({ error: "Fechamento não encontrado." }, { status: 404 });
    if (closing.status !== "submitted" && closing.status !== "needs_correction") {
      return NextResponse.json({ error: "Este fechamento já foi aprovado ou não está aguardando análise." }, { status: 409 });
    }
    const before = { status: closing.status, reviewedBy: closing.reviewedBy, reviewedAt: closing.reviewedAt };
    await db.transaction(async tx => {
      await tx.update(dailyClosings).set({
        status,
        reviewedBy: user.id,
        reviewedAt: new Date(),
        discrepancyReason: status === "needs_correction"
          ? [closing.discrepancyReason, "Correção solicitada: " + reviewNotes].filter(Boolean).join("\n")
          : closing.discrepancyReason,
      }).where(eq(dailyClosings.id, id));
      await tx.insert(auditLogs).values({
        id: randomUUID(), userId: user.id, action: status, entity: "daily_closing",
        entityId: id, before, after: { status, reviewNotes: reviewNotes || null },
        reason: status === "approved" ? "Prestação de contas aprovada" : reviewNotes,
      });
    });
    return NextResponse.json({ success: true, status });
  } catch {
    return NextResponse.json({ error: "Não foi possível atualizar a análise." }, { status: 500 });
  }
}
