import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { getDb } from "@/db";
import { auditLogs, flavors, products } from "@/db/schema";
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
      id: products.id, flavorId: products.flavorId, flavorName: flavors.name,
      size: products.size, defaultPrice: products.defaultPrice, active: products.active,
    }).from(products).innerJoin(flavors, eq(products.flavorId, flavors.id))
      .orderBy(asc(flavors.name), asc(products.size));
    return NextResponse.json({ products: rows }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Não foi possível carregar os produtos." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await manager();
    if (!user) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const body = await request.json();
    const flavorId = typeof body.flavorId === "string" ? body.flavorId : "";
    const size = body.size;
    const defaultPrice = typeof body.defaultPrice === "string" || typeof body.defaultPrice === "number" ? String(body.defaultPrice).replace(",", ".") : "";
    if (!flavorId || !["small", "large"].includes(size) || !/^\\d{1,8}(\\.\\d{1,2})?$/.test(defaultPrice)) {
      return NextResponse.json({ error: "Confira o sabor, tamanho e preço." }, { status: 400 });
    }
    const db = getDb();
    const [flavor] = await db.select({ id: flavors.id }).from(flavors).where(eq(flavors.id, flavorId)).limit(1);
    if (!flavor) return NextResponse.json({ error: "Sabor não encontrado." }, { status: 404 });
    const [existing] = await db.select({ id: products.id }).from(products)
      .where(eq(products.flavorId, flavorId)).limit(50);
    if (existing) {
      const [sameSize] = await db.select({ id: products.id }).from(products)
        .where(eq(products.flavorId, flavorId)).limit(50);
      const productRows = await db.select().from(products).where(eq(products.flavorId, flavorId));
      if (productRows.some(row => row.size === size)) {
        return NextResponse.json({ error: "Esse sabor já possui preço cadastrado para esse tamanho." }, { status: 409 });
      }
    }
    const id = randomUUID();
    await db.transaction(async (tx) => {
      await tx.insert(products).values({ id, flavorId, size, defaultPrice });
      await tx.insert(auditLogs).values({
        id: randomUUID(), userId: user.id, action: "create", entity: "product",
        entityId: id, before: null, after: { flavorId, size, defaultPrice }, reason: "Cadastro de preço de produto",
      });
    });
    return NextResponse.json({ product: { id, flavorId, size, defaultPrice, active: true } }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Não foi possível cadastrar o preço." }, { status: 500 });
  }
}
