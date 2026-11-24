import { NextRequest, NextResponse } from "next/server";
import { and, asc, desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { getDb } from "@/db";
import { auditLogs, flavors, ingredientMovements, ingredients, recipeIngredients, recipes } from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/auth";

export const runtime = "nodejs";
async function manager() {
  const user = await getAuthenticatedUser();
  return user && user.role !== "driver" ? user : null;
}
function amount(value: unknown, decimals = 3): number | null {
  const raw = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim().replace(",", ".") : "";
  if (!new RegExp("^\\d+(?:\\.\\d{1," + decimals + "})?$").test(raw)) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
export async function GET() {
  try {
    if (!await manager()) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const db = getDb();
    const [flavorRows, ingredientRows, recipeRows, links, purchases] = await Promise.all([
      db.select({ id: flavors.id, name: flavors.name }).from(flavors).where(eq(flavors.active, true)).orderBy(asc(flavors.name)),
      db.select({ id: ingredients.id, name: ingredients.name, unit: ingredients.unit, active: ingredients.active }).from(ingredients).where(eq(ingredients.active, true)).orderBy(asc(ingredients.name)),
      db.select({ id: recipes.id, name: recipes.name, flavorId: recipes.flavorId, flavorName: flavors.name, size: recipes.size, yieldQuantity: recipes.yieldQuantity, packagingCost: recipes.packagingCost, gasEnergyCost: recipes.gasEnergyCost, laborCost: recipes.laborCost, otherCost: recipes.otherCost, active: recipes.active, updatedAt: recipes.updatedAt })
        .from(recipes).innerJoin(flavors, eq(recipes.flavorId, flavors.id)).orderBy(desc(recipes.updatedAt)),
      db.select({ recipeId: recipeIngredients.recipeId, ingredientId: recipeIngredients.ingredientId, ingredientName: ingredients.name, unit: ingredients.unit, quantity: recipeIngredients.quantity })
        .from(recipeIngredients).innerJoin(ingredients, eq(recipeIngredients.ingredientId, ingredients.id)),
      db.select({ ingredientId: ingredientMovements.ingredientId, unitCost: ingredientMovements.unitCost, createdAt: ingredientMovements.createdAt })
        .from(ingredientMovements).where(eq(ingredientMovements.movementType, "purchase")).orderBy(desc(ingredientMovements.createdAt)),
    ]);
    const latestCost = new Map<string, number>();
    for (const purchase of purchases) if (!latestCost.has(purchase.ingredientId) && purchase.unitCost != null) latestCost.set(purchase.ingredientId, Number(purchase.unitCost));
    const recipesWithCosts = recipeRows.map(recipe => {
      const recipeItems = links.filter(item => item.recipeId === recipe.id).map(item => ({
        ...item, unitCost: latestCost.get(item.ingredientId) ?? null,
        lineCost: latestCost.has(item.ingredientId) ? Number(item.quantity) * latestCost.get(item.ingredientId)! : null,
      }));
      const ingredientCost = recipeItems.every(item => item.lineCost !== null) ? recipeItems.reduce((sum, item) => sum + (item.lineCost ?? 0), 0) : null;
      const overhead = Number(recipe.packagingCost) + Number(recipe.gasEnergyCost) + Number(recipe.laborCost) + Number(recipe.otherCost);
      return { ...recipe, ingredients: recipeItems, ingredientCost, totalCost: ingredientCost === null ? null : ingredientCost + overhead, unitCost: ingredientCost === null ? null : (ingredientCost + overhead) / Math.max(1, recipe.yieldQuantity) };
    });
    return NextResponse.json({ flavors: flavorRows, ingredients: ingredientRows, recipes: recipesWithCosts }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Não foi possível carregar as receitas." }, { status: 500 });
  }
}
export async function POST(request: NextRequest) {
  try {
    const user = await manager();
    if (!user) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const flavorId = typeof body.flavorId === "string" ? body.flavorId : "";
    const size = body.size;
    const yieldQuantity = Number(body.yieldQuantity);
    const packagingCost = amount(body.packagingCost, 2);
    const gasEnergyCost = amount(body.gasEnergyCost, 2);
    const laborCost = amount(body.laborCost, 2);
    const otherCost = amount(body.otherCost, 2);
    const rows: unknown[] = Array.isArray(body.ingredients) ? body.ingredients : [];
    if (!name || name.length > 160 || !flavorId || !["small", "large"].includes(size) || !Number.isInteger(yieldQuantity) || yieldQuantity < 1 || yieldQuantity > 10000 ||
      packagingCost === null || gasEnergyCost === null || laborCost === null || otherCost === null || rows.length === 0 || rows.length > 100) {
      return NextResponse.json({ error: "Confira nome, sabor, tamanho, rendimento, custos e ingredientes da receita." }, { status: 400 });
    }
    const parsed: { ingredientId: string; quantity: number | null }[] = rows.map((value: unknown) => {
      const row = value && typeof value === "object" ? value as { ingredientId?: unknown; quantity?: unknown } : {};
      return { ingredientId: typeof row.ingredientId === "string" ? row.ingredientId : "", quantity: amount(row.quantity, 3) };
    });
    if (parsed.some(row => !row.ingredientId || row.quantity === null || row.quantity <= 0) || new Set(parsed.map(row => row.ingredientId)).size !== parsed.length) {
      return NextResponse.json({ error: "Cada ingrediente deve ser único e ter uma quantidade maior que zero." }, { status: 400 });
    }
    const db = getDb();
    const [flavor] = await db.select({ id: flavors.id }).from(flavors).where(eq(flavors.id, flavorId)).limit(1);
    const existingRecipe = await db.select({ id: recipes.id }).from(recipes).where(and(eq(recipes.flavorId, flavorId), eq(recipes.size, size), eq(recipes.active, true))).limit(1);
    if (existingRecipe.length) return NextResponse.json({ error: "Já existe uma ficha técnica ativa para este sabor e tamanho. Desative a anterior antes de cadastrar outra." }, { status: 409 });
    if (!flavor) return NextResponse.json({ error: "Sabor não encontrado." }, { status: 404 });
    const available = await db.select({ id: ingredients.id }).from(ingredients).where(eq(ingredients.active, true));
    const availableIds = new Set(available.map(item => item.id));
    if (parsed.some(row => !availableIds.has(row.ingredientId))) return NextResponse.json({ error: "Uma ou mais matérias-primas não estão disponíveis." }, { status: 400 });
    const id = randomUUID();
    await db.transaction(async tx => {
      await tx.insert(recipes).values({ id, name, flavorId, size, yieldQuantity, packagingCost: packagingCost.toFixed(4), gasEnergyCost: gasEnergyCost.toFixed(4), laborCost: laborCost.toFixed(4), otherCost: otherCost.toFixed(4), active: true });
      await tx.insert(recipeIngredients).values(parsed.map(row => ({ id: randomUUID(), recipeId: id, ingredientId: row.ingredientId, quantity: row.quantity!.toFixed(3) })));
      await tx.insert(auditLogs).values({ id: randomUUID(), userId: user.id, action: "create", entity: "recipe", entityId: id, before: null, after: { name, flavorId, size, yieldQuantity, ingredients: parsed, packagingCost, gasEnergyCost, laborCost, otherCost }, reason: "Cadastro de ficha técnica" });
    });
    return NextResponse.json({ success: true, recipeId: id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Não foi possível salvar a ficha técnica." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await manager();
    if (!user) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const body = await request.json();
    const recipeId = typeof body.recipeId === "string" ? body.recipeId : "";
    if (!recipeId || body.action !== "deactivate") return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
    const db = getDb();
    const [recipe] = await db.select().from(recipes).where(eq(recipes.id, recipeId)).limit(1);
    if (!recipe) return NextResponse.json({ error: "Ficha técnica não encontrada." }, { status: 404 });
    if (!recipe.active) return NextResponse.json({ success: true });
    await db.transaction(async tx => {
      await tx.update(recipes).set({ active: false }).where(eq(recipes.id, recipeId));
      await tx.insert(auditLogs).values({ id: randomUUID(), userId: user.id, action: "deactivate", entity: "recipe", entityId: recipeId,
        before: { active: true }, after: { active: false }, reason: "Desativação de ficha técnica" });
    });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Não foi possível desativar a ficha técnica." }, { status: 500 });
  }
}
