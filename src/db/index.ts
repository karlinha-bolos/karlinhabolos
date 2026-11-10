import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL não foi configurada.");
}

const pool = mysql.createPool({
  uri: connectionString,
  connectionLimit: 5,
  enableKeepAlive: true,
});

export const db = drizzle(pool, { schema, mode: "default" });
