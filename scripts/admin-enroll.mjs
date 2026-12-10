import { issueEnrollment } from "../lib/admin-store.ts";
import { getSql } from "../lib/database.ts";

const flags = process.argv.slice(2);
if (flags.some(flag => flag !== "--replace")) throw new Error("Expected optional --replace");
try {
  if (!process.stdout.isTTY) throw new Error("Open a private interactive terminal for enrollment.");
  const ticket = await issueEnrollment(flags.includes("--replace"));
  console.log("관리자 본인의 브라우저에서 https://junhokang.com/admin/login 을 열고 ‘패스키 등록’을 선택하세요.");
  console.log("등록권은 10분 동안 한 번 사용할 수 있습니다. 채팅이나 URL에 붙여넣지 마세요.");
  console.log(ticket);
} finally {
  await getSql()?.end();
}
