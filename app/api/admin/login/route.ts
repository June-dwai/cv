import { isIP } from "node:net";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  generateAuthenticationOptions, generateRegistrationOptions,
  verifyAuthenticationResponse, verifyRegistrationResponse,
  type AuthenticationResponseJSON, type RegistrationResponseJSON
} from "@simplewebauthn/server";
import { challengeName, cookieOptions, setAdminSession } from "@/lib/admin-auth";
import { adminDb, digest, permitAttempt, recordDeniedAttempt, sessionSeconds, token } from "@/lib/admin-store";
import { trustedOrigin } from "@/lib/admin-origin";

export const runtime = "nodejs";

function reply(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
async function denied() {
  await recordDeniedAttempt();
  return reply({ error: "인증 또는 등록을 완료하지 못했습니다. 다시 시도해주세요." }, 401);
}
const userID = new TextEncoder().encode("junho-cv-owner-v1");

export async function POST(request: Request) {
  const origin = trustedOrigin(request);
  if (!origin) return reply({ error: "허용되지 않은 요청입니다." }, 403);
  const rpID = new URL(origin).hostname;
  const address = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ?? "";
  try {
    if (!(await permitAttempt(isIP(address) ? address : "unknown"))) {
      const response = reply({ error: "잠시 후 다시 시도해주세요." }, 429);
      response.headers.set("Retry-After", "600");
      return response;
    }
    if (Number(request.headers.get("content-length")) > 64 * 1024) return reply({ error: "요청이 너무 큽니다." }, 413);
    const body = await request.json().catch(() => null);
    if (!body || !["register", "login"].includes(body.purpose)) return await denied();
    const registration = body.purpose === "register";
    const jar = await cookies();
    const db = await adminDb();

    if (body.step === "start") {
      let ticket: string | null = null;
      let excludeCredentials: { id: string }[] = [];
      if (registration) {
        if (typeof body.ticket !== "string" || !/^[\w-]{43}$/.test(body.ticket)) return await denied();
        ticket = digest(body.ticket);
        const valid = await db`SELECT 1 FROM cv_admin_tickets_v1 WHERE digest = ${ticket} AND expires > NOW()`;
        if (!valid.length) return await denied();
        // Keep an existing device credential intact when the owner adds another device.
        const registered = await db<{ id: string }[]>`SELECT id FROM cv_admin_keys_v1`;
        excludeCredentials = registered.map(({ id }) => ({ id }));
      }
      const options = registration
        ? await generateRegistrationOptions({
            rpName: "Jun-Ho Kang 홈페이지 관리자", rpID, userName: "홈페이지 관리자", userID,
            attestationType: "none", authenticatorSelection: { residentKey: "required", userVerification: "required" },
            timeout: 120000, excludeCredentials,
          })
        : await generateAuthenticationOptions({ rpID, userVerification: "required", timeout: 120000 });
      const binding = token();
      await db`INSERT INTO cv_admin_challenges_v1 (digest, challenge, purpose, ticket, expires)
        VALUES (${digest(binding)}, ${options.challenge}, ${body.purpose}, ${ticket}, NOW() + interval '3 minutes')`;
      jar.set(challengeName, binding, { ...cookieOptions, maxAge: 180 });
      return reply({ options });
    }

    const binding = jar.get(challengeName)?.value;
    if (body.step !== "finish" || !binding || !/^[\w-]{43}$/.test(binding) || !body.credential || typeof body.credential.id !== "string") return await denied();
    jar.set(challengeName, "", { ...cookieOptions, maxAge: 0 });
    const [record] = await db`DELETE FROM cv_admin_challenges_v1
      WHERE digest = ${digest(binding)} AND purpose = ${body.purpose} AND expires > NOW() RETURNING challenge, ticket`;
    if (!record) return await denied();
    const conditions = { expectedChallenge: String(record.challenge), expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true };
    const session = token();
    if (registration) {
      const result = await verifyRegistrationResponse({ ...conditions, response: body.credential as RegistrationResponseJSON }).catch(() => null);
      if (!result?.verified || !result.registrationInfo?.userVerified) return await denied();
      const key = result.registrationInfo.credential;
      const ok = await db.begin(async tx => {
        // Serialize new enrollment with ticket rotation and lost-device recovery.
        await tx`SELECT pg_advisory_xact_lock(1178003120)`;
        const [ticket] = await tx`DELETE FROM cv_admin_tickets_v1 WHERE digest = ${record.ticket} AND expires > NOW() RETURNING replace_keys`;
        if (!ticket) return false;
        if (ticket.replace_keys) {
          await tx`DELETE FROM cv_admin_keys_v1`;
          await tx`DELETE FROM cv_admin_sessions_v1`;
        }
        await tx`INSERT INTO cv_admin_keys_v1 (id, public_key, counter) VALUES (${key.id}, ${Buffer.from(key.publicKey)}, ${key.counter})`;
        await tx`INSERT INTO cv_admin_sessions_v1 VALUES (${digest(session)}, NOW() + ${sessionSeconds} * interval '1 second')`;
        return true;
      });
      if (!ok) return await denied();
    } else {
      const assertion = body.credential as AuthenticationResponseJSON;
      const [key] = await db`SELECT id, public_key, counter FROM cv_admin_keys_v1 WHERE id = ${assertion.id}`;
      if (!key || assertion.response?.userHandle !== Buffer.from(userID).toString("base64url")) return await denied();
      const result = await verifyAuthenticationResponse({
        ...conditions, response: assertion,
        credential: { id: key.id, publicKey: new Uint8Array(key.public_key), counter: Number(key.counter) },
      }).catch(() => null);
      if (!result?.verified || !result.authenticationInfo.userVerified) return await denied();
      const ok = await db.begin(async tx => {
        // Recovery and login serialize so a removed key cannot create a late session.
        await tx`SELECT pg_advisory_xact_lock(1178003120)`;
        const updated = await tx`UPDATE cv_admin_keys_v1 SET counter = ${result.authenticationInfo.newCounter}
          WHERE id = ${key.id} AND counter = ${key.counter} RETURNING id`;
        if (!updated.length) return false;
        await tx`INSERT INTO cv_admin_sessions_v1 VALUES (${digest(session)}, NOW() + ${sessionSeconds} * interval '1 second')`;
        return true;
      });
      if (!ok) return await denied();
    }
    await setAdminSession(session);
    return reply({ ok: true });
  } catch {
    console.error("CV administrator authentication temporarily unavailable");
    return reply({ error: "인증 서비스를 이용할 수 없습니다. 잠시 후 다시 시도해주세요." }, 503);
  }
}
