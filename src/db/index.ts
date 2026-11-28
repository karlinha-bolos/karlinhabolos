import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import mysql, { type Pool } from "mysql2/promise";
import * as schema from "./schema";

let pool: Pool | undefined;
let database: MySql2Database<typeof schema> | undefined;

// Conexão criada sob demanda: o build da Vercel não precisa de DATABASE_URL.
// A URL deve conter as opções TLS fornecidas pelo TiDB Cloud.
export function getDb() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL não foi configurada.");
  }

  if (!pool) {
    pool = mysql.createPool(connectionString);
    database = drizzle(pool, { schema, mode: "default" });
  }

  return database!;
}

export type Database = ReturnType<typeof getDb>;
