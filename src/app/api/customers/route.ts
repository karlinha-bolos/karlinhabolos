import { NextRequest, NextResponse } from "next/server";
import { like, or, desc } from "drizzle-orm";
import { getDb } from "@/db";
import { auditLogs, customers } from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/auth";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";
const allowedPaymentModes = ["immediate", "invoiced", "both"] as const;

async function manager() {
  const user = await getAuthenticatedUser();
  return user && user.role !== "driver" ? user : null;
}

export async function GET(request: NextRequest) {
  try {
    const user = await manager();
    if (!user) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const term = request.nextUrl.searchParams.get("q")?.trim();
    const where = term ? or(like(customers.name, `%${term}%`), like(customers.phone, `%${term}%`)) : undefined;
    const rows = await getDb().select({
      id: customers.id,
      name: customers.name,
      contactName: customers.contactName,
      phone: customers.phone,
      address: customers.address,
      paymentMode: customers.paymentMode,
      creditLimit: customers.creditLimit,
      active: customers.active,
    }).from(customers).where(where).orderBy(desc(customers.createdAt)).limit(200);
    return NextResponse.json({ customers: rows }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Não foi possível carregar os clientes." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await manager();
    if (!user) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const contactName = typeof body.contactName === "string" ? body.contactName.trim() : "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const address = typeof body.address === "string" ? body.address.trim() : "";
    const paymentMode = body.paymentMode;
    const creditLimit = body.creditLimit === "" || body.creditLimit == null ? null : String(body.creditLimit);
    if (!name || name.length > 180 || contactName.length > 140 || phone.length > 30 || address.length > 5000) {
      return NextResponse.json({ error: "Confira os campos e tente novamente." }, { status: 400 });
    }
    if (!allowedPaymentModes.includes(paymentMode)) {
      return NextResponse.json({ error: "Forma de pagamento inválida." }, { status: 400 });
    }
    if (creditLimit !== null && !/^\\d{1,10}(\\.\\d{1,2})?$/.test(creditLimit)) {
      return NextResponse.json({ error: "Limite de crédito inválido." }, { status: 400 });
    }

    const id = randomUUID();
    const values = {
      id, name, contactName: contactName || null, phone: phone || null,
      address: address || null, paymentMode, creditLimit,
    };
    const db = getDb();
    await db.transaction(async (tx) => {
      await tx.insert(customers).values(values);
      await tx.insert(auditLogs).values({
        id: randomUUID(), userId: user.id, action: "create", entity: "customer",
        entityId: id, before: null, after: values, reason: "Cadastro de cliente",
      });
    });
    return NextResponse.json({ customer: { id, ...values, active: true } }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Não foi possível cadastrar o cliente." }, { status: 500 });
  }
}
