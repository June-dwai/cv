import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminDb, digest, sessionSeconds } from "./admin-store";

const production = process.env.VERCEL_ENV === "production";
export const sessionName = production ? "__Host-cv_admin_session" : "cv_admin_session";
export const challengeName = production ? "__Host-cv_admin_challenge" : "cv_admin_challenge";
export const cookieOptions = { httpOnly: true, sameSite: "strict" as const, secure: production, path: "/" };

export async function setAdminSession(raw: string) {
  const jar = await cookies();
  jar.set(sessionName, raw, { ...cookieOptions, maxAge: sessionSeconds });
  if (production) jar.delete("cv_admin_session");
}

export async function clearAdminSession() {
  const jar = await cookies();
  const raw = jar.get(sessionName)?.value;
  if (raw && /^[\w-]{43}$/.test(raw)) {
    const db = await adminDb();
    await db`DELETE FROM cv_admin_sessions_v1 WHERE digest = ${digest(raw)}`;
  }
  jar.set(sessionName, "", { ...cookieOptions, maxAge: 0 });
  if (production) jar.delete("cv_admin_session");
}

export async function isAdminAuthenticated() {
  const raw = (await cookies()).get(sessionName)?.value;
  if (!raw || !/^[\w-]{43}$/.test(raw)) return false;
  const db = await adminDb();
  const rows = await db`SELECT 1 FROM cv_admin_sessions_v1 WHERE digest = ${digest(raw)} AND expires > NOW()`;
  return rows.length === 1;
}

export async function requireAdminSession() {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");
}
