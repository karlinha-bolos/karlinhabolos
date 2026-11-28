import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { dailyClosings, dailyDispatches, drivers, users, cakeStockMovements, receivables, customers } from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser();
    if (!user || user.role === "driver") return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });

    const from = req.nextUrl.searchParams.get("from") || "";
    const to = req.nextUrl.searchParams.get("to") || "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to)
      return NextResponse.json({ error: "Informe um período válido." }, { status: 400 });

    const db = getDb();
    const start = new Date(from + "T00:00:00.000Z");
    const end = new Date(to + "T23:59:59.999Z");
    const closings = await db.select({
      closing: dailyClosings,
      date: dailyDispatches.dispatchDate,
      driverName: users.name,
    }).from(dailyClosings)
      .innerJoin(dailyDispatches, eq(dailyClosings.dispatchId, dailyDispatches.id))
      .innerJoin(drivers, eq(dailyClosings.driverId, drivers.id))
      .innerJoin(users, eq(drivers.userId, users.id))
      .where(eq(dailyClosings.status, "approved"));

    const period = closings.filter(x => x.date >= start && x.date <= end);
    const stockMoves = await db.select().from(cakeStockMovements);
    const stock = { small: 0, large: 0 };
    for (const m of stockMoves) {
      const factor = ["production", "return", "adjustment"].includes(m.movementType) ? 1 : -1;
      stock[m.size] += factor * Number(m.quantity);
    }

    const titles = await db.select({ receivable: receivables, customerName: customers.name })
      .from(receivables).innerJoin(customers, eq(receivables.customerId, customers.id));
    const open = titles.filter(x => Number(x.receivable.amount) > Number(x.receivable.paidAmount));
    const totals = period.reduce((a, x) => {
      const c = x.closing;
      a.sales += Number(c.grossSalesTotal); a.cash += Number(c.cashReceived);
      a.pix += Number(c.pixReceived); a.invoiced += Number(c.invoicedSales);
      a.fuel += Number(c.fuelCashWithdrawalTotal);
      a.exchanges += Number(c.smallExchanged) + Number(c.largeExchanged);
      a.returns += Number(c.smallReturned) + Number(c.largeReturned);
      return a;
    }, { sales: 0, cash: 0, pix: 0, invoiced: 0, fuel: 0, exchanges: 0, returns: 0 });

    return NextResponse.json({
      totals, approvedClosings: period.length, stock,
      openReceivables: open.reduce((a, x) => a + Number(x.receivable.amount) - Number(x.receivable.paidAmount), 0),
      titles: open.map(x => ({ customerName: x.customerName, amount: x.receivable.amount, paidAmount: x.receivable.paidAmount, dueDate: x.receivable.dueDate, status: x.receivable.status })),
      drivers: period.map(x => ({
        driver: x.driverName, date: x.date, sales: x.closing.grossSalesTotal,
        cash: x.closing.cashReceived, pix: x.closing.pixReceived, invoiced: x.closing.invoicedSales,
        fuel: x.closing.fuelCashWithdrawalTotal,
        exchanges: Number(x.closing.smallExchanged) + Number(x.closing.largeExchanged),
        returns: Number(x.closing.smallReturned) + Number(x.closing.largeReturned),
      })),
    });
  } catch {
    return NextResponse.json({ error: "Não foi possível gerar o relatório." }, { status: 500 });
  }
}