import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { getDb } from "@/db";
import { auditLogs, cakeStockMovements, dailyClosings, drivers, productionBatches, returnReviews, users } from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/auth";

export const runtime = "nodejs";

async function manager() {
  const user = await getAuthenticatedUser();
  return user && user.role !== "driver" ? user : null;
}

export async function GET() {
  try {
    if (!await manager()) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const rows = await getDb().select({
      id: returnReviews.id,
      closingId: returnReviews.closingId,
      size: returnReviews.size,
      quantity: returnReviews.quantity,
      condition: returnReviews.condition,
      driverNotes: returnReviews.driverNotes,
      disposition: returnReviews.disposition,
      reviewNotes: returnReviews.reviewNotes,
      originalBatchId: returnReviews.originalBatchId,
      driverName: users.name,
      dispatchDate: dailyClosings.submittedAt,
    }).from(returnReviews)
      .innerJoin(dailyClosings, eq(returnReviews.closingId, dailyClosings.id))
      .innerJoin(drivers, eq(dailyClosings.driverId, drivers.id))
      .innerJoin(users, eq(drivers.userId, users.id))
      .orderBy(asc(returnReviews.disposition), asc(dailyClosings.submittedAt));
    const batches = await getDb().select({
      id: productionBatches.id,
      batchCode: productionBatches.batchCode,
      size: productionBatches.size,
      expiresAt: productionBatches.expiresAt,
    }).from(productionBatches).where(eq(productionBatches.status, "available")).orderBy(asc(productionBatches.expiresAt));
    return NextResponse.json({ returns: rows, batches }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Não foi possível carregar as devoluções." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await manager();
    if (!user) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const body = await request.json();
    const id = typeof body.id === "string" ? body.id : "";
    const disposition = body.disposition === "approved_for_stock" || body.disposition === "discarded" ? body.disposition : null;
    const condition = ["good", "damaged", "expired", "other"].includes(body.condition) ? body.condition as "good" | "damaged" | "expired" | "other" : null;
    const originalBatchId = typeof body.originalBatchId === "string" ? body.originalBatchId.trim() : "";
    const reviewNotes = typeof body.reviewNotes === "string" ? body.reviewNotes.trim() : "";
    if (!id || !disposition || !condition) return NextResponse.json({ error: "Informe a devolução, a condição conferida e a decisão." }, { status: 400 });

    const db = getDb();
    const [review] = await db.select().from(returnReviews).where(eq(returnReviews.id, id)).limit(1);
    if (!review) return NextResponse.json({ error: "Devolução não encontrada." }, { status: 404 });
    if (review.disposition !== "pending") return NextResponse.json({ error: "Esta devolução já foi analisada." }, { status: 409 });

    let batch: { id: string } | undefined;
    if (disposition === "approved_for_stock") {
      if (condition !== "good" || !originalBatchId) {
        return NextResponse.json({ error: "Somente bolos em boas condições podem voltar ao estoque. Selecione o lote original para validar a validade." }, { status: 400 });
      }
      const [found] = await db.select({ id: productionBatches.id, size: productionBatches.size, expiresAt: productionBatches.expiresAt, status: productionBatches.status })
        .from(productionBatches).where(eq(productionBatches.id, originalBatchId)).limit(1);
      if (!found || found.size !== review.size || found.status !== "available") {
        return NextResponse.json({ error: "Lote não encontrado, indisponível ou de tamanho diferente." }, { status: 400 });
      }
      const expiry = new Date(found.expiresAt as unknown as string);
      const today = new Date(); today.setHours(0, 0, 0, 0);
      if (Number.isNaN(expiry.getTime()) || expiry < today) {
        return NextResponse.json({ error: "O lote original está vencido. Não é permitido renovar a validade de uma devolução." }, { status: 400 });
      }
      batch = { id: found.id };
    }

    await db.transaction(async tx => {
      await tx.update(returnReviews).set({
        disposition,
        condition,
        originalBatchId: batch?.id ?? null,
        reviewedBy: user.id,
        reviewNotes: reviewNotes || null,
        reviewedAt: new Date(),
      }).where(and(eq(returnReviews.id, id), eq(returnReviews.disposition, "pending")));
      if (disposition === "approved_for_stock" && batch) {
        const [closing] = await tx.select({ driverId: dailyClosings.driverId }).from(dailyClosings)
          .where(eq(dailyClosings.id, review.closingId)).limit(1);
        await tx.insert(cakeStockMovements).values({
          id: randomUUID(),
          size: review.size,
          movementType: "return",
          quantity: review.quantity,
          batchId: batch.id,
          driverId: closing?.driverId ?? null,
          referenceId: review.closingId,
          notes: "Devolução aprovada pela administração; validade original preservada.",
          createdBy: user.id,
        });
      }
      await tx.insert(auditLogs).values({
        id: randomUUID(), userId: user.id, action: disposition, entity: "return_review",
        entityId: id, before: { disposition: review.disposition, originalBatchId: review.originalBatchId },
        after: { disposition, condition, originalBatchId: batch?.id ?? null, quantity: review.quantity, size: review.size },
        reason: reviewNotes || (disposition === "discarded" ? "Devolução descartada" : "Devolução reintegrada ao estoque"),
      });
    });
    return NextResponse.json({ success: true, disposition });
  } catch {
    return NextResponse.json({ error: "Não foi possível registrar a análise da devolução." }, { status: 500 });
  }
}
