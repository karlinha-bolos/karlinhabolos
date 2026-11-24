import { NextRequest, NextResponse } from "next/server";
import { and, asc, desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { getDb } from "@/db";
import { auditLogs, ingredientMovements, ingredients } from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/auth";

export const runtime = "nodejs";
async function manager() {
  const user = await getAuthenticatedUser();
  return user && user.role !== "driver" ? user : null;
}
const units = ["g", "kg", "ml", "l", "unit"] as const;
const movementTypes = ["purchase", "production_use", "adjustment", "loss"] as const;
function decimal(value: unknown): number | null {
  const raw = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim().replace(",", ".") : "";
  if (!/^\d+(?:\\.\d{1,3})?$/.test(raw)) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}
export async function GET() {
  try {
    if (!await manager()) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const db = getDb();
    const rows = await db.select().from(ingredients).orderBy(asc(ingredients.name));
    const result = [];
    for (const item of rows) {
      const movements = await db.select({ movementType: ingredientMovements.movementType, quantity: ingredientMovements.quantity })
        .from(ingredientMovements).where(eq(ingredientMovements.ingredientId, item.id));
      const stock = movements.reduce((sum, movement) => {
        const quantity = Number(movement.quantity);
        return sum + (movement.movementType === "purchase" || movement.movementType === "adjustment" ? quantity : -quantity);
      }, 0);
      const history = await db.select({
        id: ingredientMovements.id, movementType: ingredientMovements.movementType,
        quantity: ingredientMovements.quantity, unitCost: ingredientMovements.unitCost,
        notes: ingredientMovements.notes, createdAt: ingredientMovements.createdAt,
      }).from(ingredientMovements).where(eq(ingredientMovements.ingredientId, item.id))
        .orderBy(desc(ingredientMovements.createdAt)).limit(8);
      result.push({ ...item, currentStock: Number(stock.toFixed(3)), lowStock: stock <= Number(item.minimumStock), history });
    }
    return NextResponse.json({ ingredients: result }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Não foi possível carregar os ingredientes." }, { status: 500 });
  }
}
export async function POST(request: NextRequest) {
  try {
    const user = await manager();
    if (!user) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const body = await request.json();
    const action = body.action;
    const db = getDb();
    if (action === "create") {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      const unit = body.unit;
      const minimumStock = body.minimumStock == null || body.minimumStock === "" ? 0 : Number(String(body.minimumStock).replace(",", "."));
      if (!name || name.length > 160 || !units.includes(unit) || !Number.isFinite(minimumStock) || minimumStock < 0) {
        return NextResponse.json({ error: "Confira nome, unidade e estoque mínimo." }, { status: 400 });
      }
      const [existing] = await db.select({ id: ingredients.id }).from(ingredients).where(eq(ingredients.name, name)).limit(1);
      if (existing) return NextResponse.json({ error: "Já existe um ingrediente com esse nome." }, { status: 409 });
      const id = randomUUID();
      await db.transaction(async tx => {
        await tx.insert(ingredients).values({ id, name, unit, minimumStock: minimumStock.toFixed(3) });
        await tx.insert(auditLogs).values({ id: randomUUID(), userId: user.id, action: "create", entity: "ingredient", entityId: id, before: null, after: { name, unit, minimumStock }, reason: "Cadastro de ingrediente" });
      });
      return NextResponse.json({ ingredient: { id, name, unit, minimumStock, active: true, currentStock: 0 } }, { status: 201 });
    }
    if (action === "movement") {
      const ingredientId = typeof body.ingredientId === "string" ? body.ingredientId : "";
      const movementType = body.movementType;
      const quantity = decimal(body.quantity);
      const notes = typeof body.notes === "string" ? body.notes.trim() : "";
      const unitCost = body.unitCost == null || body.unitCost === "" ? null : decimal(body.unitCost);
      if (!ingredientId || !movementTypes.includes(movementType) || quantity === null || (body.unitCost != null && body.unitCost !== "" && unitCost === null)) {
        return NextResponse.json({ error: "Confira o tipo e a quantidade da movimentação." }, { status: 400 });
      }
      const [ingredient] = await db.select().from(ingredients).where(and(eq(ingredients.id, ingredientId), eq(ingredients.active, true))).limit(1);
      if (!ingredient) return NextResponse.json({ error: "Ingrediente não encontrado ou inativo." }, { status: 404 });
      const movements = await db.select({ movementType: ingredientMovements.movementType, quantity: ingredientMovements.quantity })
        .from(ingredientMovements).where(eq(ingredientMovements.ingredientId, ingredientId));
      const current = movements.reduce((sum, item) => sum + (item.movementType === "purchase" || item.movementType === "adjustment" ? Number(item.quantity) : -Number(item.quantity)), 0);
      if ((movementType === "loss" || movementType === "production_use") && quantity > current) return NextResponse.json({ error: "A perda não pode ser maior que o estoque disponível." }, { status: 409 });
      if ((movementType === "adjustment" || movementType === "production_use") && !notes) return NextResponse.json({ error: "Informe o motivo do ajuste de estoque." }, { status: 400 });
      const id = randomUUID();
      await db.transaction(async tx => {
        await tx.insert(ingredientMovements).values({ id, ingredientId, movementType, quantity: quantity.toFixed(3), unitCost: unitCost === null ? null : unitCost.toFixed(4), notes: notes || null, createdBy: user.id });
        await tx.insert(auditLogs).values({ id: randomUUID(), userId: user.id, action: "create", entity: "ingredient_movement", entityId: id, before: { currentStock: current }, after: { ingredientId, movementType, quantity, unitCost, notes, currentStock: current + (movementType === "loss" || movementType === "production_use" ? -quantity : quantity) }, reason: "Movimentação de estoque de ingrediente" });
      });
      return NextResponse.json({ success: true, currentStock: Number((current + (movementType === "loss" ? -quantity : quantity)).toFixed(3)) }, { status: 201 });
    }
    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Não foi possível salvar a operação de ingrediente." }, { status: 500 });
  }
}
