import { NextRequest, NextResponse } from "next/server";
import { and, asc, desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { getDb } from "@/db";
import { auditLogs, cakeStockMovements, flavors, ingredientMovements, ingredients, productionBatches, recipeIngredients, recipes } from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/auth";

export const runtime = "nodejs";
async function manager() {
  const user = await getAuthenticatedUser();
  return user && user.role !== "driver" ? user : null;
}
function money(value: unknown): number | null {
  const raw = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim().replace(",", ".") : "";
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}
export async function GET() {
  try {
    if (!await manager()) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const db = getDb();
    const flavorRows = await db.select({ id: flavors.id, name: flavors.name }).from(flavors).where(eq(flavors.active, true)).orderBy(asc(flavors.name));
    const batches = await db.select({ id: productionBatches.id, batchCode: productionBatches.batchCode, flavorId: productionBatches.flavorId, flavorName: flavors.name, size: productionBatches.size, quantityProduced: productionBatches.quantityProduced, manufacturedAt: productionBatches.manufacturedAt, expiresAt: productionBatches.expiresAt, totalCost: productionBatches.totalCost, status: productionBatches.status })
      .from(productionBatches).innerJoin(flavors, eq(productionBatches.flavorId, flavors.id)).orderBy(desc(productionBatches.manufacturedAt)).limit(100);
    const movements = await db.select({ size: cakeStockMovements.size, movementType: cakeStockMovements.movementType, quantity: cakeStockMovements.quantity }).from(cakeStockMovements);
    const stock = { small: 0, large: 0 };
    for (const movement of movements) stock[movement.size] += (["production", "return", "adjustment"].includes(movement.movementType) ? 1 : -1) * Number(movement.quantity);
    return NextResponse.json({ flavors: flavorRows, batches, stock }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Não foi possível carregar a produção." }, { status: 500 });
  }
}
export async function POST(request: NextRequest) {
  try {
    const user = await manager();
    if (!user) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const body = await request.json();
    const flavorId = typeof body.flavorId === "string" ? body.flavorId : "";
    const size = body.size;
    const quantity = Number(body.quantity);
    const manufacturedAt = typeof body.manufacturedAt === "string" ? body.manufacturedAt : "";
    const expiresAt = typeof body.expiresAt === "string" ? body.expiresAt : "";
    const overrideCost = body.totalCost == null || body.totalCost === "" ? null : money(body.totalCost);
    if (!flavorId || !["small", "large"].includes(size) || !Number.isInteger(quantity) || quantity < 1 || quantity > 10000 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(manufacturedAt) || !/^\d{4}-\d{2}-\d{2}$/.test(expiresAt) || expiresAt < manufacturedAt || (body.totalCost != null && body.totalCost !== "" && overrideCost === null)) {
      return NextResponse.json({ error: "Confira sabor, tamanho, quantidade e datas." }, { status: 400 });
    }
    const db = getDb();
    const [flavor] = await db.select({ id: flavors.id, name: flavors.name }).from(flavors).where(and(eq(flavors.id, flavorId), eq(flavors.active, true))).limit(1);
    if (!flavor) return NextResponse.json({ error: "Sabor não encontrado ou inativo." }, { status: 404 });
    const matching = await db.select().from(recipes).where(and(eq(recipes.flavorId, flavorId), eq(recipes.size, size), eq(recipes.active, true))).limit(2);
    if (matching.length !== 1) {
      return NextResponse.json({ error: matching.length === 0 ? "Cadastre uma ficha técnica ativa para este sabor e tamanho antes de produzir." : "Há mais de uma ficha técnica ativa para este sabor e tamanho. Ajuste as receitas antes de produzir." }, { status: 409 });
    }
    const recipe = matching[0];
    const recipeRows = await db.select({ ingredientId: recipeIngredients.ingredientId, quantity: recipeIngredients.quantity, name: ingredients.name, unit: ingredients.unit, active: ingredients.active })
      .from(recipeIngredients).innerJoin(ingredients, eq(recipeIngredients.ingredientId, ingredients.id)).where(eq(recipeIngredients.recipeId, recipe.id));
    if (!recipeRows.length || recipeRows.some(row => !row.active)) return NextResponse.json({ error: "A ficha técnica não possui ingredientes ativos suficientes." }, { status: 409 });
    const id = randomUUID();
    const batchCode = `BK-${manufacturedAt.replaceAll("-", "")}-${id.slice(0, 8).toUpperCase()}`;
    const result = await db.transaction(async tx => {
      const allMovements = await tx.select({ ingredientId: ingredientMovements.ingredientId, movementType: ingredientMovements.movementType, quantity: ingredientMovements.quantity, unitCost: ingredientMovements.unitCost, createdAt: ingredientMovements.createdAt }).from(ingredientMovements);
      const stockByIngredient = new Map<string, number>();
      const latestCost = new Map<string, number>();
      const sortedMovements = [...allMovements].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      for (const movement of allMovements) {
        const sign = movement.movementType === "purchase" || movement.movementType === "adjustment" ? 1 : -1;
        stockByIngredient.set(movement.ingredientId, (stockByIngredient.get(movement.ingredientId) ?? 0) + sign * Number(movement.quantity));
      }
      for (const movement of sortedMovements) if (movement.movementType === "purchase" && movement.unitCost != null && !latestCost.has(movement.ingredientId)) latestCost.set(movement.ingredientId, Number(movement.unitCost));
      let ingredientCost = 0;
      const consumption = recipeRows.map(row => {
        const required = Number(row.quantity) * quantity / recipe.yieldQuantity;
        const available = stockByIngredient.get(row.ingredientId) ?? 0;
        if (required > available + 0.0000001) throw new Error(`INSUFFICIENT:${row.name}: estoque ${available.toFixed(3)}, necessário ${required.toFixed(3)} ${row.unit}.`);
        const unitCost = latestCost.get(row.ingredientId);
        if (unitCost === undefined) throw new Error(`NO_COST:${row.name}`);
        ingredientCost += required * unitCost;
        return { ingredientId: row.ingredientId, name: row.name, quantity: required, unit: row.unit };
      });
      const overhead = Number(recipe.packagingCost) + Number(recipe.gasEnergyCost) + Number(recipe.laborCost) + Number(recipe.otherCost);
      const calculatedCost = ingredientCost + overhead * quantity / recipe.yieldQuantity;
      const finalCost = overrideCost ?? calculatedCost;
      await tx.insert(productionBatches).values({ id, batchCode, flavorId, size, quantityProduced: quantity, manufacturedAt, expiresAt, totalCost: finalCost.toFixed(2), createdBy: user.id, status: "available" });
      for (const item of consumption) {
        await tx.insert(ingredientMovements).values({ id: randomUUID(), ingredientId: item.ingredientId, movementType: "production_use", quantity: item.quantity.toFixed(3), referenceId: id, notes: `Consumo na produção do lote ${batchCode}`, createdBy: user.id });
      }
      await tx.insert(cakeStockMovements).values({ id: randomUUID(), size, movementType: "production", quantity, batchId: id, referenceId: id, notes: `Produção lote ${batchCode}`, createdBy: user.id });
      await tx.insert(auditLogs).values({ id: randomUUID(), userId: user.id, action: "create", entity: "production_batch", entityId: id, before: null, after: { batchCode, flavorId, flavorName: flavor.name, size, quantity, manufacturedAt, expiresAt, totalCost: finalCost, calculatedCost, costOverridden: overrideCost !== null, ingredientConsumption: consumption }, reason: "Produção com baixa automática dos ingredientes da ficha técnica" });
      return { finalCost, calculatedCost, consumption };
    });
    return NextResponse.json({ success: true, batch: { id, batchCode, flavorName: flavor.name, size, quantityProduced: quantity, manufacturedAt, expiresAt, totalCost: result.finalCost.toFixed(2), calculatedCost: result.calculatedCost.toFixed(2), ingredientConsumption: result.consumption } }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("INSUFFICIENT:")) return NextResponse.json({ error: `Estoque insuficiente. ${error.message.slice(12)}` }, { status: 409 });
    if (error instanceof Error && error.message.startsWith("NO_COST:")) return NextResponse.json({ error: `Registre o custo unitário da compra de ${error.message.slice(8)} antes de produzir.` }, { status: 409 });
    return NextResponse.json({ error: "Não foi possível registrar a produção." }, { status: 500 });
  }
}
