import mysql from "mysql2/promise";

const expectedDatabase = "karlinhabolos_test";
const appEnvironment = process.env.APP_ENV;
const databaseUrl = process.env.DATABASE_URL;
const sessionSecret = process.env.SESSION_SECRET || "";

function stop(message) {
  console.error(`[TEST DB] BLOQUEADO: ${message}`);
  process.exit(1);
}

if (appEnvironment !== "test") {
  stop("APP_ENV precisa ser exatamente 'test'.");
}
if (!databaseUrl) {
  stop("DATABASE_URL não foi configurada.");
}
if (Buffer.byteLength(sessionSecret, "utf8") < 32 || sessionSecret.includes("COLOQUE_UM_SEGREDO")) {
  stop("SESSION_SECRET precisa ter pelo menos 32 bytes e não pode ser o valor de exemplo.");
}

let parsed;
try {
  parsed = new URL(databaseUrl);
} catch {
  stop("DATABASE_URL não é uma URL válida.");
}

const configuredDatabase = decodeURIComponent(parsed.pathname.replace(/^\//, ""));
if (configuredDatabase !== expectedDatabase) {
  stop(`o banco configurado precisa se chamar '${expectedDatabase}'. Nenhuma conexão foi aberta.`);
}

let connection;
try {
  connection = await mysql.createConnection(databaseUrl);
  const [rows] = await connection.query("SELECT DATABASE() AS databaseName");
  const actualDatabase = rows[0]?.databaseName;
  if (actualDatabase !== expectedDatabase) {
    stop(`o servidor selecionou '${actualDatabase ?? "nenhum banco"}', diferente do banco de teste esperado.`);
  }
  console.log(`[TEST DB] OK: conexão confirmada exclusivamente com '${actualDatabase}'. Nenhum dado foi alterado.`);
} catch (error) {
  console.error("[TEST DB] Falha ao validar a conexão:", error.message);
  process.exitCode = 1;
} finally {
  if (connection) await connection.end();
}
