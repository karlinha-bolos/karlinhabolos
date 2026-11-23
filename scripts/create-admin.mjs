import { randomUUID, randomBytes, scryptSync } from "node:crypto";
import mysql from "mysql2/promise";

const cpf = (process.env.ADMIN_CPF || "").replace(/\\D/g, "");
const name = (process.env.ADMIN_NAME || "").trim();
const password = process.env.ADMIN_PASSWORD || "";
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl || cpf.length !== 11 || !name || password.length < 12) {
  console.error("Defina DATABASE_URL, ADMIN_CPF (11 dígitos), ADMIN_NAME e ADMIN_PASSWORD (mínimo 12 caracteres).");
  process.exit(1);
}

const salt = randomBytes(16);
const hash = scryptSync(password, salt, 64);
const passwordHash = `scrypt:${salt.toString("base64url")}:${hash.toString("base64url")}`;
const connection = await mysql.createConnection(databaseUrl);
try {
  const [existing] = await connection.execute("SELECT id FROM users WHERE cpf = ? LIMIT 1", [cpf]);
  if (Array.isArray(existing) && existing.length) {
    throw new Error("Já existe um usuário com esse CPF. Nenhuma alteração foi feita.");
  }
  await connection.execute(
    "INSERT INTO users (id, cpf, name, password_hash, role, active) VALUES (?, ?, ?, ?, 'admin_general', 1)",
    [randomUUID(), cpf, name, passwordHash],
  );
  console.log("Administrador geral criado. Remova ADMIN_PASSWORD do ambiente após a execução.");
} finally {
  await connection.end();
}
