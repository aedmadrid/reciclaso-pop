import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import pg from "pg";
import type { Pool as PgPool, PoolClient } from "pg";

const { Pool } = pg;

export type DbPool = PgPool;
export type DbClient = PoolClient;

export function createPool(connectionString: string): PgPool {
  return new Pool({
    connectionString,
    max: 10,
    connectionTimeoutMillis: 8_000,
    idleTimeoutMillis: 30_000,
  });
}

/**
 * `server/src/db.ts` → `server/migrations`; `server/dist/db.js` →
 * `server/migrations`. También se puede forzar con MIGRATIONS_DIR.
 */
export function resolveMigrationsDir(): string {
  const candidates = [
    process.env.MIGRATIONS_DIR?.trim(),
    fileURLToPath(new URL("../migrations/", import.meta.url)),
    path.resolve(process.cwd(), "migrations"),
    path.resolve(process.cwd(), "server/migrations"),
  ].filter((candidate): candidate is string => Boolean(candidate));

  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }

  throw new Error(
    `No se encontró la carpeta de migraciones. Revisados: ${candidates.join(", ")}`,
  );
}

const MIGRATION_LOCK = "reciclaso_pop_migrations";

/**
 * Runner idempotente: crea `schema_migrations` y aplica en orden los
 * `NNN_*.sql` que falten. Cada migración y su registro van en la misma
 * transacción. Un advisory lock evita que dos instancias migren a la vez.
 */
export async function runMigrations(
  pool: PgPool,
  migrationsDir: string = resolveMigrationsDir(),
): Promise<string[]> {
  const client = await pool.connect();
  const appliedNow: string[] = [];

  try {
    await client.query("select pg_advisory_lock(hashtext($1))", [
      MIGRATION_LOCK,
    ]);

    await client.query(`
      create table if not exists schema_migrations (
        version    text primary key,
        applied_at timestamptz not null default now()
      )
    `);

    const files = (await readdir(migrationsDir))
      .filter((file) => /^\d{3}_.*\.sql$/i.test(file))
      .sort((a, b) => a.localeCompare(b));

    const appliedRows = await client.query<{ version: string }>(
      "select version from schema_migrations",
    );
    const applied = new Set(appliedRows.rows.map((row) => row.version));

    for (const file of files) {
      if (applied.has(file)) continue;

      const sql = await readFile(path.join(migrationsDir, file), "utf8");
      await client.query("begin");
      try {
        await client.query(sql);
        await client.query(
          "insert into schema_migrations (version) values ($1)",
          [file],
        );
        await client.query("commit");
        appliedNow.push(file);
      } catch (error) {
        await client.query("rollback");
        throw new Error(`Falló la migración ${file}: ${String(error)}`, {
          cause: error,
        });
      }
    }
  } finally {
    try {
      await client.query("select pg_advisory_unlock(hashtext($1))", [
        MIGRATION_LOCK,
      ]);
    } catch {
      // Si la conexión ya no está, el lock se libera al cerrarla.
    }
    client.release();
  }

  return appliedNow;
}
