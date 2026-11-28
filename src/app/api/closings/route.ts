import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { getDb } from "@/db";
import { auditLogs, cashAccounts, cashMovements, cashSessions, dailyClosings, dailyDispatches, drivers, returnReviews } from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/auth";

export const runtime = "nodejs";

function money(value: unknown): number | null {
  const raw = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim() : "";
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) return null;
  const [whole, fraction = ""] = raw.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}
function quantity(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 10000 ? parsed : null;
}


export async function PATCH(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser();
    if (!user || user.role !== "driver") return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const body = await request.json();
    const closingId = typeof body.closingId === "string" ? body.closingId : "";
    const gross = money(body.grossSalesTotal), cash = money(body.cashReceived), pix = money(body.pixReceived);
    const invoiced = money(body.invoicedSales), invoices = quantity(body.invoicedSaleCount ?? 0);
    const fuel = money(body.fuelCashWithdrawalTotal ?? 0);
    const se = quantity(body.smallExchanged), le = quantity(body.largeExchanged);
    const sr = quantity(body.smallReturned), lr = quantity(body.largeReturned);
    const reason = typeof body.discrepancyReason === "string" ? body.discrepancyReason.trim() : "";
    const condition = typeof body.returnCondition === "string" ? body.returnCondition.trim() : "";
    if (!closingId || [gross,cash,pix,invoiced,invoices,fuel,se,le,sr,lr].some(v => v === null))
      return NextResponse.json({ error: "Confira os valores e quantidades informados." }, { status: 400 });
    if (Math.abs(gross! - cash! - pix! - invoiced!) > 0 && !reason)
      return NextResponse.json({ error: "Informe o motivo da diferença entre vendas e recebimentos." }, { status: 400 });
    if (sr! + lr! > 0 && !condition)
      return NextResponse.json({ error: "Descreva a condição dos bolos que retornaram." }, { status: 400 });
    const db = getDb();
    const [driver] = await db.select({ id: drivers.id }).from(drivers)
      .where(and(eq(drivers.userId, user.id), eq(drivers.active, true))).limit(1);
    if (!driver) return NextResponse.json({ error: "Motorista não encontrado." }, { status: 404 });
    const [closing] = await db.select().from(dailyClosings)
      .where(and(eq(dailyClosings.id, closingId), eq(dailyClosings.driverId, driver.id))).limit(1);
    if (!closing) return NextResponse.json({ error: "Fechamento não encontrado." }, { status: 404 });
    if (closing.status !== "needs_correction")
      return NextResponse.json({ error: "A administração não solicitou correção deste fechamento." }, { status: 409 });
    // Valores que já movimentaram o caixa físico ficam imutáveis nesta correção,
    // evitando duplicidade ou alteração retroativa de sessão financeira encerrada.
    if (cash !== Math.round(Number(closing.cashReceived) * 100) || fuel !== Math.round(Number(closing.fuelCashWithdrawalTotal) * 100))
      return NextResponse.json({ error: "Dinheiro recebido e abastecimento já registrados no caixa não podem ser alterados nesta correção. Solicite ajuste à administração." }, { status: 409 });
    if (fuel! > 10000) return NextResponse.json({ error: "A retirada de combustível não pode ultrapassar R$ 100,00." }, { status: 400 });
    const reviews = await db.select().from(returnReviews).where(eq(returnReviews.closingId, closingId));
    if (reviews.some(item => item.disposition !== "pending"))
      return NextResponse.json({ error: "A administração já decidiu sobre os retornos. As quantidades devolvidas não podem mais ser alteradas." }, { status: 409 });
    const updated = {
      smallExchanged: se!, largeExchanged: le!, smallReturned: sr!, largeReturned: lr!,
      pixReceived: (pix! / 100).toFixed(2), invoicedSales: (invoiced! / 100).toFixed(2),
      invoicedSaleCount: invoices!, grossSalesTotal: (gross! / 100).toFixed(2),
      discrepancyReason: reason || closing.discrepancyReason, returnCondition: condition || null,
      submittedAt: new Date(), reviewedBy: null, reviewedAt: null, status: "submitted" as const,
    };
    await db.transaction(async tx => {
      await tx.update(dailyClosings).set(updated).where(eq(dailyClosings.id, closingId));
      for (const [size, qty, note] of [["small", sr!, condition], ["large", lr!, condition]] as const) {
        const existing = reviews.find(item => item.size === size);
        if (qty === 0 && existing) await tx.delete(returnReviews).where(eq(returnReviews.id, existing.id));
        else if (qty > 0 && existing) await tx.update(returnReviews).set({ quantity: qty, driverNotes: note, condition: "other" }).where(eq(returnReviews.id, existing.id));
        else if (qty > 0) await tx.insert(returnReviews).values({
          id: randomUUID(), closingId, size, quantity: qty, condition: "other", driverNotes: note, disposition: "pending",
        });
      }
      await tx.insert(auditLogs).values({
        id: randomUUID(), userId: user.id, action: "resubmit", entity: "daily_closing",
        entityId: closingId, before: { status: closing.status, smallExchanged: closing.smallExchanged, largeExchanged: closing.largeExchanged, smallReturned: closing.smallReturned, largeReturned: closing.largeReturned },
        after: updated, reason: "Correção reenviada pelo motorista após solicitação da administração",
      });
    });
    return NextResponse.json({ success: true, status: "submitted" });
  } catch {
    return NextResponse.json({ error: "Não foi possível reenviar a correção." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser();
    if (!user || user.role !== "driver") {
      return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    }
    const body = await request.json();
    const dispatchId = typeof body.dispatchId === "string" ? body.dispatchId : "";
    const grossSalesTotal = money(body.grossSalesTotal);
    const cashReceived = money(body.cashReceived);
    const pixReceived = money(body.pixReceived);
    const invoicedSales = money(body.invoicedSales);
    const invoicedSaleCount = quantity(body.invoicedSaleCount ?? 0);
    const fuelCashWithdrawalTotal = money(body.fuelCashWithdrawalTotal ?? 0);
    const smallExchanged = quantity(body.smallExchanged);
    const largeExchanged = quantity(body.largeExchanged);
    const smallReturned = quantity(body.smallReturned);
    const largeReturned = quantity(body.largeReturned);
    const discrepancyReason = typeof body.discrepancyReason === "string" ? body.discrepancyReason.trim() : "";
    const returnCondition = typeof body.returnCondition === "string" ? body.returnCondition.trim() : "";

    if (!dispatchId || [grossSalesTotal, cashReceived, pixReceived, invoicedSales, invoicedSaleCount, fuelCashWithdrawalTotal,
      smallExchanged, largeExchanged, smallReturned, largeReturned].some(value => value === null)) {
      return NextResponse.json({ error: "Confira os valores e quantidades informados." }, { status: 400 });
    }
    const receivedTotal = cashReceived! + pixReceived! + invoicedSales!;
    if (Math.abs(grossSalesTotal! - receivedTotal) > 0 && !discrepancyReason) {
      return NextResponse.json({ error: "Informe o motivo quando o total vendido for diferente da soma de dinheiro, Pix e faturado." }, { status: 400 });
    }
    if ((smallReturned! + largeReturned! > 0) && !returnCondition) {
      return NextResponse.json({ error: "Descreva a condição dos bolos que retornaram." }, { status: 400 });
    }

    const db = getDb();
    const [driver] = await db.select({ id: drivers.id }).from(drivers)
      .where(and(eq(drivers.userId, user.id), eq(drivers.active, true))).limit(1);
    if (!driver) return NextResponse.json({ error: "Motorista não encontrado." }, { status: 404 });

    const [dispatch] = await db.select({
      id: dailyDispatches.id,
      fuelWithdrawalLimit: dailyDispatches.fuelWithdrawalLimit,
      status: dailyDispatches.status,
    }).from(dailyDispatches).where(and(
      eq(dailyDispatches.id, dispatchId),
      eq(dailyDispatches.driverId, driver.id),
    )).limit(1);
    if (!dispatch) return NextResponse.json({ error: "Distribuição não encontrada para este motorista." }, { status: 404 });
    if (fuelCashWithdrawalTotal! > Math.round(Number(dispatch.fuelWithdrawalLimit) * 100)) {
      return NextResponse.json({ error: `A retirada de combustível não pode ultrapassar R$ ${Number(dispatch.fuelWithdrawalLimit).toFixed(2).replace(".", ",")}.` }, { status: 400 });
    }

    const [existing] = await db.select({ id: dailyClosings.id }).from(dailyClosings)
      .where(eq(dailyClosings.dispatchId, dispatchId)).limit(1);
    if (existing) return NextResponse.json({ error: "Já existe um fechamento para esta distribuição." }, { status: 409 });

    const closingId = randomUUID();
    const values = {
      id: closingId,
      dispatchId,
      driverId: driver.id,
      smallExchanged: smallExchanged!,
      largeExchanged: largeExchanged!,
      smallReturned: smallReturned!,
      largeReturned: largeReturned!,
      cashReceived: (cashReceived! / 100).toFixed(2),
      pixReceived: (pixReceived! / 100).toFixed(2),
      invoicedSales: (invoicedSales! / 100).toFixed(2),
      invoicedSaleCount: invoicedSaleCount!,
      grossSalesTotal: (grossSalesTotal! / 100).toFixed(2),
      fuelCashWithdrawalTotal: (fuelCashWithdrawalTotal! / 100).toFixed(2),
      discrepancyReason: discrepancyReason || null,
      returnCondition: returnCondition || null,
      submittedAt: new Date(),
      status: "submitted" as const,
    };
    await db.transaction(async tx => {
      if (cashReceived! > 0 || fuelCashWithdrawalTotal! > 0) {
        const [account] = await tx.select({ id: cashAccounts.id, active: cashAccounts.active })
          .from(cashAccounts).where(and(eq(cashAccounts.driverId, driver.id), eq(cashAccounts.accountType, "driver"))).limit(1);
        if (!account || !account.active) throw new Error("CASH_ACCOUNT_MISSING");
        const [session] = await tx.select({ id: cashSessions.id, openingBalance: cashSessions.openingBalance })
          .from(cashSessions).where(and(eq(cashSessions.cashAccountId, account.id), eq(cashSessions.status, "open"))).orderBy(desc(cashSessions.openedAt)).limit(1);
        if (!session) throw new Error("CASH_SESSION_CLOSED");
        const movements = await tx.select({ movementType: cashMovements.movementType, amount: cashMovements.amount })
          .from(cashMovements).where(eq(cashMovements.sessionId, session.id));
        const currentBalance = Math.round(Number(session.openingBalance) * 100) + movements.reduce((sum, movement) => {
          const cents = Math.round(Number(movement.amount) * 100);
          if (movement.movementType === "expense" || movement.movementType === "fuel_withdrawal") return sum - cents;
          return sum + cents;
        }, 0);
        if (cashReceived! > 0) {
          await tx.insert(cashMovements).values({
            id: randomUUID(), cashAccountId: account.id, sessionId: session.id,
            movementType: "entry", paymentMethod: "cash",
            amount: (cashReceived! / 100).toFixed(2),
            description: "Dinheiro recebido nas vendas da rota",
            referenceId: dispatchId, createdBy: user.id,
          });
        }
        if (fuelCashWithdrawalTotal! > 0) {
          if (currentBalance + cashReceived! < fuelCashWithdrawalTotal!) throw new Error("CASH_INSUFFICIENT");
          await tx.insert(cashMovements).values({
            id: randomUUID(), cashAccountId: account.id, sessionId: session.id,
            movementType: "fuel_withdrawal", paymentMethod: "cash",
            amount: (fuelCashWithdrawalTotal! / 100).toFixed(2),
            description: "Abastecimento retirado do caixa da rota",
            referenceId: dispatchId, createdBy: user.id,
          });
        }
      }
      await tx.insert(dailyClosings).values(values);
      const reviews = [
        { size: "small" as const, quantity: smallReturned!, condition: "other" as const },
        { size: "large" as const, quantity: largeReturned!, condition: "other" as const },
      ].filter(item => item.quantity > 0);
      if (reviews.length) {
        await tx.insert(returnReviews).values(reviews.map(item => ({
          id: randomUUID(),
          closingId,
          size: item.size,
          quantity: item.quantity,
          condition: item.condition,
          driverNotes: returnCondition,
          disposition: "pending" as const,
        })));
      }
      await tx.update(dailyDispatches).set({ status: "returned" }).where(eq(dailyDispatches.id, dispatchId));
      await tx.insert(auditLogs).values({
        id: randomUUID(), userId: user.id, action: "submit", entity: "daily_closing",
        entityId: closingId, before: null,
        after: { ...values, salesMode: "consolidated_total_only" },
        reason: "Prestação de contas enviada pelo motorista",
      });
    });
    return NextResponse.json({ closing: values }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "CASH_ACCOUNT_MISSING") return NextResponse.json({ error: "Este motorista ainda não possui caixa individual cadastrado. Solicite à administração regularizar o caixa." }, { status: 409 });
    if (error instanceof Error && error.message === "CASH_SESSION_CLOSED") return NextResponse.json({ error: "Não existe uma sessão de caixa aberta para registrar o dinheiro da rota e o abastecimento. Solicite a abertura à administração." }, { status: 409 });
    if (error instanceof Error && error.message === "CASH_INSUFFICIENT") return NextResponse.json({ error: "Saldo insuficiente no caixa da rota para registrar esse abastecimento." }, { status: 400 });
    return NextResponse.json({ error: "Não foi possível enviar a prestação de contas." }, { status: 500 });
  }
}
