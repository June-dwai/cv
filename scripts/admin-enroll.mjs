import { readFileSync } from "node:fs";
import { parseArgs, parseEnv } from "node:util";
import { issueEnrollment } from "../lib/admin-store.ts";
import { getSql } from "../lib/database.ts";

const { values } = parseArgs({ options: { "env-file": { type: "string" }, replace: { type: "boolean" } } });
if (!values["env-file"]) throw new Error("Pass the homepage's private environment file using --env-file PATH.");
if (!process.stdout.isTTY) throw new Error("Open a private interactive terminal for enrollment.");
try {
  const privateEnv = parseEnv(readFileSync(values["env-file"], "utf8"));
  if (!privateEnv.DATABASE_URL?.trim()) throw new Error("The selected file has no homepage database.");
  // Ignore inherited variables from unrelated projects on the same workstation.
  process.env.DATABASE_URL = privateEnv.DATABASE_URL;
  const db = getSql();
  const [site] = await db`SELECT to_regclass('public.news_posts') IS NOT NULL AS present`;
  if (!site.present) throw new Error("The selected database does not have the homepage news schema.");
  const ticket = await issueEnrollment(Boolean(values.replace));
  console.log("관리자 본인의 브라우저에서 https://junhokang.com/admin/login 을 열고 ‘패스키 등록’을 선택하세요.");
  console.log("등록권은 10분 동안 한 번 사용할 수 있습니다. 채팅이나 URL에 붙여넣지 마세요.");
  console.log(ticket);
} catch {
  console.error("Homepage enrollment was unavailable. Check the private homepage environment file and its database connection.");
  process.exitCode = 1;
} finally {
  await getSql()?.end();
}
