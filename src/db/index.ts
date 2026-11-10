import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL não foi configurada.");
}

// TiDB Cloud exposes a MySQL-compatible endpoint. Keep TLS options in the
// connection URL supplied by the TiDB dashboard; never hard-code credentials.
const pool = mysql.createPool(connectionString);

export const db = drizzle(pool, { schema, mode: "default" });
