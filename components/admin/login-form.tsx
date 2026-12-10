"use client";

import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function LoginForm() {
  const router = useRouter();
  const [register, setRegister] = useState(false);
  const [ticket, setTicket] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const purpose = register ? "register" : "login";
    async function send(fields: object) {
      const res = await fetch("/api/admin/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purpose, ...fields }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "인증을 완료하지 못했습니다.");
      return data;
    }
    try {
      const { options } = await send({ step: "start", ...(register ? { ticket: ticket.trim() } : {}) });
      const credential = register
        ? await startRegistration({ optionsJSON: options })
        : await startAuthentication({ optionsJSON: options });
      await send({ step: "finish", credential });
      router.push("/admin/news");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error && err.name === "Error" ? err.message : "인증이 취소되었거나 패스키를 사용할 수 없습니다.");
    } finally {
      setPending(false);
    }
  }
  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      {register && <label className="block">10분 등록권
        <input type="password" autoComplete="off" value={ticket}
          onChange={e => setTicket(e.target.value)} required maxLength={43}
          className="mt-2 w-full rounded-2xl border border-border bg-white px-4 py-3" />
      </label>}
      {error && <p role="alert" className="text-sm text-[#9b3c3c]">{error}</p>}
      <button className="btn-primary w-full" type="submit" disabled={pending}>{pending ? "확인 중…" : register ? "이 기기에 패스키 등록" : "패스키로 로그인"}</button>
      <button className="btn-secondary w-full" type="button" disabled={pending}
        onClick={() => { setRegister(!register); setError(""); setTicket(""); }}>{register ? "로그인으로 돌아가기" : "패스키 등록"}</button>
    </form>
  );
}
