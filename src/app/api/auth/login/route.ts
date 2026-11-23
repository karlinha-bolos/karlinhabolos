import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { createSessionToken, SESSION_COOKIE, verifyPassword } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const cpf = typeof body.cpf === "string" ? body.cpf.replace(/\\D/g, "") : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (cpf.length !== 11 || password.length < 1 || password.length > 128) {
      return NextResponse.json({ error: "CPF ou senha inválidos." }, { status: 400 });
    }

    const [user] = await getDb().select({
      id: users.id,
      name: users.name,
      passwordHash: users.passwordHash,
      role: users.role,
      active: users.active,
    }).from(users).where(eq(users.cpf, cpf)).limit(1);

    if (!user || !user.active || !(await verifyPassword(password, user.passwordHash))) {
      return NextResponse.json({ error: "CPF ou senha inválidos." }, { status: 401 });
    }

    const session = createSessionToken(user.id, user.role);
    const response = NextResponse.json({
      user: { id: user.id, name: user.name, role: user.role },
    });
    response.cookies.set(SESSION_COOKIE, session.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: session.maxAge,
    });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch {
    return NextResponse.json({ error: "Não foi possível entrar. Verifique a conexão e tente novamente." }, { status: 500 });
  }
}
