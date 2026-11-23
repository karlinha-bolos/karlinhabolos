import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { getDb } from "@/db";
import { auditLogs, customers } from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/auth";

export const runtime = "nodejs";
const paymentModes = ["immediate", "invoiced", "both"] as const;

async function manager() {
  const user = await getAuthenticatedUser();
  return user && user.role !== "driver" ? user : null;
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await manager();
    if (!user) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const { id } = await context.params;
    const body = await request.json();
    const db = getDb();
    const [before] = await db.select().from(customers).where(eq(customers.id, id)).limit(1);
    if (!before) return NextResponse.json({ error: "Cliente não encontrado." }, { status: 404 });

    const name = typeof body.name === "string" ? body.name.trim() : before.name;
    const contactName = typeof body.contactName === "string" ? body.contactName.trim() : before.contactName;
    const phone = typeof body.phone === "string" ? body.phone.trim() : before.phone;
    const address = typeof body.address === "string" ? body.address.trim() : before.address;
    const paymentMode = body.paymentMode ?? before.paymentMode;
    const creditLimit = body.creditLimit === undefined ? before.creditLimit :
      body.creditLimit === "" || body.creditLimit === null ? null : String(body.creditLimit);
    if (!name || name.length > 180 || (contactName?.length ?? 0) > 140 || (phone?.length ?? 0) > 30 || (address?.length ?? 0) > 5000 ||
      !paymentModes.includes(paymentMode) || (creditLimit !== null && !/^\\d{1,10}(\\.\\d{1,2})?$/.test(creditLimit))) {
      return NextResponse.json({ error: "Confira os campos e tente novamente." }, { status: 400 });
    }

    const after = { name, contactName: contactName || null, phone: phone || null, address: address || null, paymentMode, creditLimit };
    await db.transaction(async (tx) => {
      await tx.update(customers).set(after).where(eq(customers.id, id));
      await tx.insert(auditLogs).values({
        id: randomUUID(), userId: user.id, action: "update", entity: "customer",
        entityId: id, before: { name: before.name, contactName: before.contactName, phone: before.phone, address: before.address, paymentMode: before.paymentMode, creditLimit: before.creditLimit },
        after, reason: "Atualização de cadastro de cliente",
      });
    });
    return NextResponse.json({ customer: { id, ...after, active: before.active } });
  } catch {
    return NextResponse.json({ error: "Não foi possível atualizar o cliente." }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await manager();
    if (!user) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const { id } = await context.params;
    const db = getDb();
    const [before] = await db.select().from(customers).where(eq(customers.id, id)).limit(1);
    if (!before) return NextResponse.json({ error: "Cliente não encontrado." }, { status: 404 });
    if (!before.active) return NextResponse.json({ success: true });
    await db.transaction(async (tx) => {
      await tx.update(customers).set({ active: false }).where(eq(customers.id, id));
      await tx.insert(auditLogs).values({
        id: randomUUID(), userId: user.id, action: "deactivate", entity: "customer",
        entityId: id, before: { active: true }, after: { active: false },
        reason: "Desativação de cliente sem excluir histórico",
      });
    });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Não foi possível desativar o cliente." }, { status: 500 });
  }
}
