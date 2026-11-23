import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { getDb } from "@/db";
import { auditLogs, flavors } from "@/db/schema";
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
    const rows = await getDb().select().from(flavors).orderBy(asc(flavors.name));
    return NextResponse.json({ flavors: rows }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Não foi possível carregar os sabores." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await manager();
    if (!user) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim().replace(/\\s+/g, " ") : "";
    if (!name || name.length > 100) return NextResponse.json({ error: "Informe um nome de sabor válido." }, { status: 400 });
    const db = getDb();
    const [existing] = await db.select({ id: flavors.id }).from(flavors).where(eq(flavors.name, name)).limit(1);
    if (existing) return NextResponse.json({ error: "Esse sabor já está cadastrado." }, { status: 409 });
    const id = randomUUID();
    await db.transaction(async (tx) => {
      await tx.insert(flavors).values({ id, name });
      await tx.insert(auditLogs).values({
        id: randomUUID(), userId: user.id, action: "create", entity: "flavor",
        entityId: id, before: null, after: { name }, reason: "Cadastro de sabor",
      });
    });
    return NextResponse.json({ flavor: { id, name, active: true } }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Não foi possível cadastrar o sabor." }, { status: 500 });
  }
}
