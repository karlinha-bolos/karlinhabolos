import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { getDb } from "@/db";
import { auditLogs, cashAccounts, drivers, users, vehicles } from "@/db/schema";
import { getAuthenticatedUser, hashPassword } from "@/lib/auth";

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
      id: drivers.id, userId: users.id, name: users.name, cpf: users.cpf,
      active: drivers.active, fuelWithdrawalLimit: drivers.fuelWithdrawalLimit,
      vehicleId: vehicles.id, plate: vehicles.plate, model: vehicles.model,
    }).from(drivers).innerJoin(users, eq(drivers.userId, users.id))
      .leftJoin(vehicles, eq(drivers.vehicleId, vehicles.id))
      .orderBy(desc(drivers.createdAt)).limit(200);
    return NextResponse.json({ drivers: rows }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Não foi possível carregar os motoristas." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await manager();
    if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    const body = await request.json();
    const cpf = typeof body.cpf === "string" ? body.cpf.replace(/\D/g, "") : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const plate = typeof body.plate === "string" ? body.plate.trim().toUpperCase() : "";
    const model = typeof body.model === "string" ? body.model.trim() : "";
    if (!/^\d{11}$/.test(cpf) || !name || name.length > 140 || password.length < 12 || password.length > 128) {
      return NextResponse.json({ error: "Informe nome, CPF válido e senha com pelo menos 12 caracteres." }, { status: 400 });
    }
    if ((plate && !model) || (!plate && model) || plate.length > 10 || model.length > 120) {
      return NextResponse.json({ error: "Preencha placa e modelo do veículo ou deixe ambos vazios." }, { status: 400 });
    }
    const db = getDb();
    const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.cpf, cpf)).limit(1);
    if (existing) return NextResponse.json({ error: "Já existe um usuário com esse CPF." }, { status: 409 });
    const userId = randomUUID();
    const driverId = randomUUID();
    let vehicleId: string | null = null;
    if (plate) {
      const [existingVehicle] = await db.select().from(vehicles).where(eq(vehicles.plate, plate)).limit(1);
      if (existingVehicle && existingVehicle.model !== model) {
        return NextResponse.json({ error: "Essa placa já está cadastrada com outro modelo." }, { status: 409 });
      }
      vehicleId = existingVehicle?.id ?? randomUUID();
    }
    const passwordHash = await hashPassword(password);
    await db.transaction(async (tx) => {
      await tx.insert(users).values({ id: userId, cpf, name, passwordHash, role: "driver" });
      if (vehicleId && !((await tx.select({ id: vehicles.id }).from(vehicles).where(eq(vehicles.id, vehicleId)).limit(1))[0])) await tx.insert(vehicles).values({ id: vehicleId, plate, model });
      await tx.insert(drivers).values({ id: driverId, userId, vehicleId, fuelWithdrawalLimit: "100.00" });
      await tx.insert(cashAccounts).values({ id: randomUUID(), name: `Caixa - ${name}`, accountType: "driver", driverId });
      await tx.insert(auditLogs).values({
        id: randomUUID(), userId: admin.id, action: "create", entity: "driver",
        entityId: driverId, before: null, after: { name, cpf, plate: plate || null, model: model || null },
        reason: "Cadastro de motorista",
      });
    });
    return NextResponse.json({ driver: { id: driverId, userId, name, cpf, active: true, plate: plate || null, model: model || null } }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Não foi possível cadastrar o motorista." }, { status: 500 });
  }
}
