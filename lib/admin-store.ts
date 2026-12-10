import { createHash, randomBytes } from "node:crypto";
import { getSql } from "./database.ts";

let schema: Promise<void> | undefined;
export const token = () => randomBytes(32).toString("base64url");
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export const sessionSeconds = 3600;

export async function adminDb() {
  const db = getSql();
  if (!db) throw new Error("Admin database unavailable");
  schema ??= db.begin(async tx => {
    await tx`SELECT pg_advisory_xact_lock(1178003119)`;
    await tx`CREATE TABLE IF NOT EXISTS cv_admin_keys_v1 (
      id TEXT PRIMARY KEY, public_key BYTEA NOT NULL, counter BIGINT NOT NULL)`;
    await tx`CREATE TABLE IF NOT EXISTS cv_admin_sessions_v1 (
      digest TEXT PRIMARY KEY, expires TIMESTAMPTZ NOT NULL)`;
    await tx`CREATE TABLE IF NOT EXISTS cv_admin_tickets_v1 (
      digest TEXT PRIMARY KEY, expires TIMESTAMPTZ NOT NULL, replace_keys BOOLEAN NOT NULL)`;
    await tx`CREATE TABLE IF NOT EXISTS cv_admin_challenges_v1 (
      digest TEXT PRIMARY KEY, challenge TEXT NOT NULL, purpose TEXT NOT NULL,
      ticket TEXT, expires TIMESTAMPTZ NOT NULL)`;
    await tx`CREATE TABLE IF NOT EXISTS cv_admin_limits_v1 (
      bucket TEXT PRIMARY KEY, starts TIMESTAMPTZ NOT NULL, attempts INTEGER NOT NULL)`;
  }).then(() => {}).catch(err => { schema = undefined; throw err; });
  await schema;
  return db;
}

export async function issueEnrollment(replace: boolean) {
  const db = await adminDb();
  const raw = token();
  await db.begin(async tx => {
    await tx`SELECT pg_advisory_xact_lock(1178003120)`;
    await tx`DELETE FROM cv_admin_tickets_v1`;
    await tx`INSERT INTO cv_admin_tickets_v1 VALUES (${digest(raw)}, now() + interval '10 minutes', ${replace})`;
  });
  return raw;
}

export async function pruneExpired() {
  const db = await adminDb();
  await db.begin(async tx => {
    await tx`DELETE FROM cv_admin_limits_v1 WHERE starts < now() - interval '15 minutes'`;
    await tx`DELETE FROM cv_admin_challenges_v1 WHERE expires <= now()`;
    await tx`DELETE FROM cv_admin_tickets_v1 WHERE expires <= now()`;
    await tx`DELETE FROM cv_admin_sessions_v1 WHERE expires <= now()`;
  });
}

export async function permitAttempt(source: string) {
  const db = await adminDb();
  // One row per bucket and an atomic reservation across all application instances.
  // Reserve the aggregate budget first to bound the number of per-source rows.
  for (const [bucket, limit] of [["all", 600], [digest(source), 30]] as const) {
    const updated = await db`INSERT INTO cv_admin_limits_v1 AS b (bucket, starts, attempts)
      VALUES (${bucket}, NOW(), 1)
      ON CONFLICT (bucket) DO UPDATE SET
        starts = CASE WHEN b.starts <= NOW() - interval '10 minutes' THEN NOW() ELSE b.starts END,
        attempts = CASE WHEN b.starts <= NOW() - interval '10 minutes' THEN 1 ELSE b.attempts + 1 END
      WHERE b.starts <= NOW() - interval '10 minutes' OR b.attempts < ${limit}
      RETURNING attempts`;
    if (!updated.length) return false;
    if (Number(updated[0].attempts) === limit) {
      console.warn(JSON.stringify({ event: "cv_admin_rate_limit_reached", scope: bucket === "all" ? "site" : "source", windowMinutes: 10 }));
    }
    if (bucket === "all" && Number(updated[0].attempts) === 1) await pruneExpired();
  }
  return true;
}

export async function recordDeniedAttempt() {
  const db = await adminDb();
  const [row] = await db`INSERT INTO cv_admin_limits_v1 AS b (bucket, starts, attempts)
    VALUES ('rejected', NOW(), 1)
    ON CONFLICT (bucket) DO UPDATE SET
      starts = CASE WHEN b.starts <= NOW() - interval '10 minutes' THEN NOW() ELSE b.starts END,
      attempts = CASE WHEN b.starts <= NOW() - interval '10 minutes' THEN 1 ELSE b.attempts + 1 END
    RETURNING attempts`;
  if ([5, 20, 100].includes(Number(row.attempts))) {
    console.warn(JSON.stringify({ event: "cv_admin_verification_failures", count: row.attempts, windowMinutes: 10 }));
  }
}
