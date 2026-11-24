import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { getDb } from "@/db";
import { auditLogs, cakeStockMovements, dailyClosings, dailyDispatches, drivers, users, vehicles } from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const date = request.nextUrl.searchParams.get("date");
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: "Data inválida." }, { status: 400 });
    }
    const db = getDb();
    const base = db.select({
      id: dailyDispatches.id,
      driverId: dailyDispatches.driverId,
      driverName: users.name,
      dispatchDate: dailyDispatches.dispatchDate,
      smallQuantity: dailyDispatches.smallQuantity,
      largeQuantity: dailyDispatches.largeQuantity,
      suggestedSmallQuantity: dailyDispatches.suggestedSmallQuantity,
      suggestedLargeQuantity: dailyDispatches.suggestedLargeQuantity,
      quantityChangeReason: dailyDispatches.quantityChangeReason,
      fuelWithdrawalLimit: dailyDispatches.fuelWithdrawalLimit,
      status: dailyDispatches.status,
      plate: vehicles.plate,
      model: vehicles.model,
      closingId: dailyClosings.id,
      closingStatus: dailyClosings.status,
      closingReviewNote: dailyClosings.discrepancyReason,
      closingSmallExchanged: dailyClosings.smallExchanged,
      closingLargeExchanged: dailyClosings.largeExchanged,
      closingSmallReturned: dailyClosings.smallReturned,
      closingLargeReturned: dailyClosings.largeReturned,
      closingCashReceived: dailyClosings.cashReceived,
      closingPixReceived: dailyClosings.pixReceived,
      closingInvoicedSales: dailyClosings.invoicedSales,
      closingInvoicedSaleCount: dailyClosings.invoicedSaleCount,
      closingGrossSalesTotal: dailyClosings.grossSalesTotal,
      closingFuelCashWithdrawalTotal: dailyClosings.fuelCashWithdrawalTotal,
      closingReturnCondition: dailyClosings.returnCondition,
    }).from(dailyDispatches)
      .innerJoin(drivers, eq(dailyDispatches.driverId, drivers.id))
      .innerJoin(users, eq(drivers.userId, users.id))
      .leftJoin(vehicles, eq(dailyDispatches.vehicleId, vehicles.id))
      .leftJoin(dailyClosings, eq(dailyClosings.dispatchId, dailyDispatches.id));
    const rows = user.role === "driver"
      ? await base.where(and(eq(drivers.userId, user.id), ...(date ? [eq(dailyDispatches.dispatchDate, new Date(`${date}T00:00:00.000Z`))] : []))).orderBy(desc(dailyDispatches.dispatchDate)).limit(30)
      : await base.where(date ? eq(dailyDispatches.dispatchDate, new Date(`${date}T00:00:00.000Z`)) : undefined).orderBy(desc(dailyDispatches.dispatchDate)).limit(200);
    return NextResponse.json({ dispatches: rows }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Não foi possível carregar as distribuições." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser();
    if (!user || user.role === "driver") return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const body = await request.json();
    const driverId = typeof body.driverId === "string" ? body.driverId : "";
    const dispatchDate = typeof body.dispatchDate === "string" ? body.dispatchDate : "";
    const smallQuantity = Number(body.smallQuantity);
    const largeQuantity = Number(body.largeQuantity);
    const suggestedSmallQuantity = body.suggestedSmallQuantity == null ? smallQuantity : Number(body.suggestedSmallQuantity);
    const suggestedLargeQuantity = body.suggestedLargeQuantity == null ? largeQuantity : Number(body.suggestedLargeQuantity);
    const reason = typeof body.quantityChangeReason === "string" ? body.quantityChangeReason.trim() : "";
    if (!driverId || !/^\d{4}-\d{2}-\d{2}$/.test(dispatchDate) ||
      !Number.isInteger(smallQuantity) || smallQuantity < 0 || smallQuantity > 10000 ||
      !Number.isInteger(largeQuantity) || largeQuantity < 0 || largeQuantity > 10000 ||
      !Number.isInteger(suggestedSmallQuantity) || suggestedSmallQuantity < 0 ||
      !Number.isInteger(suggestedLargeQuantity) || suggestedLargeQuantity < 0 ||
      ((smallQuantity !== suggestedSmallQuantity || largeQuantity !== suggestedLargeQuantity) && !reason)) {
      return NextResponse.json({ error: "Confira a data, motorista e quantidades. Justifique alterações da quantidade sugerida." }, { status: 400 });
    }
    const db = getDb();
    const [driver] = await db.select({
      id: drivers.id, userId: drivers.userId, name: users.name, vehicleId: drivers.vehicleId,
      fuelWithdrawalLimit: drivers.fuelWithdrawalLimit,
    }).from(drivers).innerJoin(users, eq(drivers.userId, users.id))
      .where(and(eq(drivers.id, driverId), eq(drivers.active, true), eq(users.active, true))).limit(1);
    if (!driver) return NextResponse.json({ error: "Motorista ativo não encontrado." }, { status: 404 });
    const [existing] = await db.select({ id: dailyDispatches.id }).from(dailyDispatches)
      .where(and(eq(dailyDispatches.driverId, driverId), eq(dailyDispatches.dispatchDate, new Date(`${dispatchDate}T00:00:00.000Z`)))).limit(1);
    if (existing) return NextResponse.json({ error: "Já existe uma distribuição para esse motorista nessa data." }, { status: 409 });
    const id = randomUUID();
    const values = {
      id, driverId, vehicleId: driver.vehicleId, dispatchDate: new Date(`${dispatchDate}T00:00:00.000Z`), smallQuantity, largeQuantity,
      suggestedSmallQuantity, suggestedLargeQuantity, quantityChangeReason: reason || null,
      quantityEnteredBy: user.id, fuelWithdrawalLimit: driver.fuelWithdrawalLimit,
      status: "planned" as const,
    };
    await db.transaction(async (tx) => {
      const movements = await tx.select({ size: cakeStockMovements.size, movementType: cakeStockMovements.movementType, quantity: cakeStockMovements.quantity }).from(cakeStockMovements);
      const stock = { small: 0, large: 0 };
      for (const movement of movements) stock[movement.size] += (["production", "return", "adjustment"].includes(movement.movementType) ? 1 : -1) * Number(movement.quantity);
      if (smallQuantity > stock.small || largeQuantity > stock.large) throw new Error("STOCK_INSUFFICIENT");
      await tx.insert(dailyDispatches).values(values);
      if (smallQuantity > 0) await tx.insert(cakeStockMovements).values({ id: randomUUID(), size: "small", movementType: "dispatch", quantity: smallQuantity, driverId, referenceId: id, notes: "Carga diária enviada ao motorista", createdBy: user.id });
      if (largeQuantity > 0) await tx.insert(cakeStockMovements).values({ id: randomUUID(), size: "large", movementType: "dispatch", quantity: largeQuantity, driverId, referenceId: id, notes: "Carga diária enviada ao motorista", createdBy: user.id });
      await tx.insert(auditLogs).values({
        id: randomUUID(), userId: user.id, action: "create", entity: "daily_dispatch",
        entityId: id, before: null,
        after: { ...values, driverName: driver.name },
        reason: "Planejamento de carga diária",
      });
    });
    return NextResponse.json({ dispatch: { ...values, driverName: driver.name } }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "STOCK_INSUFFICIENT") {
      return NextResponse.json({ error: "Estoque insuficiente para essa distribuição. Confira o estoque disponível por tamanho." }, { status: 409 });
    }
    return NextResponse.json({ error: "Não foi possível registrar a distribuição." }, { status: 500 });
  }
}
