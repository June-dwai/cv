import assert from "node:assert/strict";
import { after, test } from "node:test";
import { requireTestDatabase } from "./test-database.mjs";
import { adminDb, digest, issueEnrollment, permitAttempt, token } from "../lib/admin-store.ts";
import { getSql } from "../lib/database.ts";
import { inspectMedia } from "../lib/news/media.ts";

requireTestDatabase();
after(async () => { await getSql()?.end(); });

test("owner registration rotates unused tickets with a ten-minute expiry", async () => {
  const db = await adminDb();
  const previous = await issueEnrollment(false);
  const current = await issueEnrollment(true);
  assert.match(current, /^[\w-]{43}$/);
  const tickets = await db`SELECT digest, replace_keys, (expires - now()) <= interval '10 minutes' AS bounded
    FROM cv_admin_tickets_v1 WHERE expires > now()`;
  assert.equal(tickets.length, 1);
  assert.equal(tickets[0].digest, digest(current));
  assert.equal(tickets[0].replace_keys, true);
  assert.equal(tickets[0].bounded, true);
  assert.notEqual(tickets[0].digest, digest(previous));
});

test("the persistent per-source budget reserves concurrent requests atomically", async () => {
  const source = token();
  const granted = await Promise.all(Array.from({ length: 32 }, () => permitAttempt(source)));
  assert.equal(granted.filter(Boolean).length, 30);
  const db = await adminDb();
  const [row] = await db`SELECT attempts FROM cv_admin_limits_v1 WHERE bucket = ${digest(source)}`;
  assert.equal(row.attempts, 30);
});

test("upload types follow the actual file signature and allowed declared type", async () => {
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a5aoAAAAASUVORK5CYII=", "base64");
  assert.deepEqual(await inspectMedia(new File([png], "picture.png", { type: "image/png" })), { mime: "image/png", extension: "png" });
  assert.equal(await inspectMedia(new File([png], "picture.jpg", { type: "image/jpeg" })), null);
  assert.equal(await inspectMedia(new File(["ordinary plain text"], "note.txt", { type: "text/plain" })), null);
});
