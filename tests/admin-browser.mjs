import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright-core";
import { adminDb, digest, issueEnrollment } from "../lib/admin-store.ts";
import { getSql } from "../lib/database.ts";
import { requireTestDatabase } from "./test-database.mjs";

requireTestDatabase();
const port = 33783;
const origin = "http://localhost:" + port;
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port), "-H", "127.0.0.1"], { stdio: "inherit" });
let browser;

async function device() {
  const context = await browser.newContext();
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("WebAuthn.enable", { enableUI: false });
  await cdp.send("WebAuthn.addVirtualAuthenticator", { options: {
    protocol: "ctap2", transport: "internal", hasResidentKey: true,
    hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true,
  } });
  return { context, page };
}

async function enroll(page, ticket) {
  await page.goto(origin + "/admin/login");
  await page.getByRole("button", { name: "패스키 등록", exact: true }).click();
  await page.getByLabel("10분 등록권").fill(ticket);
  await page.getByRole("button", { name: "이 기기에 패스키 등록" }).click();
  await page.waitForURL(origin + "/admin/news", { timeout: 12000 });
  await page.getByRole("heading", { name: "소식 관리" }).waitFor();
}

try {
  for (let attempt = 0; ; attempt++) {
    if (next.exitCode !== null) throw new Error("Isolated test server exited");
    if (await fetch(origin + "/admin/login").then(r => r.ok).catch(() => false)) break;
    if (attempt === 60) throw new Error("Isolated test server failed to start");
    await delay(500);
  }
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const owner = await device();
  for (const locale of ["ko", "en"]) {
    const response = await owner.page.goto(origin + "/" + locale);
    assert.equal(response.status(), 200);
    const policy = (await response.allHeaders())["content-security-policy"];
    const nonce = policy.match(/script-src[^;]*'nonce-([^']+)'/)[1];
    const scripts = await owner.page.locator("script:not([src])").evaluateAll(nodes => nodes.filter(n => n.type !== "application/ld+json").map(n => n.nonce));
    assert.ok(scripts.length && scripts.every(value => value === nonce));
  }
  await owner.page.goto(origin + "/admin/news");
  await owner.page.waitForURL(origin + "/admin/login");
  const db = await adminDb();
  const first = await issueEnrollment(false);
  await enroll(owner.page, first);
  const ticket = await db`SELECT 1 FROM cv_admin_tickets_v1 WHERE digest = ${digest(first)}`;
  assert.equal(ticket.length, 0);
  const cookie = (await owner.context.cookies()).find(c => c.name === "cv_admin_session");
  assert.ok(cookie.httpOnly && cookie.sameSite === "Strict");
  const [lifetime] = await db`SELECT extract(epoch FROM expires - now()) AS seconds FROM cv_admin_sessions_v1 WHERE digest = ${digest(cookie.value)}`;
  assert.ok(lifetime.seconds > 3500 && lifetime.seconds <= 3600);
  await owner.page.getByRole("button", { name: "로그아웃" }).click();
  await owner.page.waitForURL(origin + "/admin/login");
  const old = await db`SELECT 1 FROM cv_admin_sessions_v1 WHERE digest = ${digest(cookie.value)}`;
  assert.equal(old.length, 0);
  await owner.page.getByRole("button", { name: "패스키로 로그인" }).click();
  await owner.page.waitForURL(origin + "/admin/news", { timeout: 12000 });

  const replacement = await issueEnrollment(true);
  // A fresh visit still works with the old key until owner finishes replacement.
  await owner.page.reload();
  await owner.page.getByRole("heading", { name: "소식 관리" }).waitFor();
  const recovery = await device();
  await enroll(recovery.page, replacement);
  await owner.page.goto(origin + "/admin/news");
  await owner.page.waitForURL(origin + "/admin/login");
  const [counts] = await db`SELECT (SELECT count(*) FROM cv_admin_keys_v1) AS keys, (SELECT count(*) FROM cv_admin_sessions_v1) AS sessions`;
  assert.equal(Number(counts.keys), 1);
  assert.equal(Number(counts.sessions), 1);
  const active = (await recovery.context.cookies()).find(c => c.name === "cv_admin_session");
  await db`UPDATE cv_admin_sessions_v1 SET expires = NOW() - interval '1 second' WHERE digest = ${digest(active.value)}`;
  await recovery.page.goto(origin + "/admin/news");
  await recovery.page.waitForURL(origin + "/admin/login");
  console.log("Verified bilingual HTML nonces, anonymous redirect, owner enrollment, login, session expiry, logout revocation and lost-device replacement.");
} finally {
  await browser?.close();
  if (next.exitCode === null) {
    const stopped = once(next, "exit");
    next.kill();
    await stopped;
  }
  await getSql()?.end();
}
