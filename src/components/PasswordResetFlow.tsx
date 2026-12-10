"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import {
  completePasswordReset,
  requestPasswordResetSms,
  verifyPasswordResetCode,
} from "@/app/actions/password-reset";
import type { PasswordResetRole } from "@/lib/types";

export interface ResetOption {
  id: string;
  label: string;
}

type Step = "request" | "verify" | "reset" | "done";

const STEPS: { key: Exclude<Step, "done">; label: string }[] = [
  { key: "request", label: "1. Bilgiler" },
  { key: "verify", label: "2. SMS Kodu" },
  { key: "reset", label: "3. Yeni Şifre" },
];

export function PasswordResetFlow({
  role,
  options = [],
  loginHref,
  title,
}: {
  role: PasswordResetRole;
  options?: ResetOption[];
  loginHref: string;
  title: string;
}) {
  const [step, setStep] = useState<Step>("request");
  const [pending, startTransition] = useTransition();

  // Adım 1 alanları
  const [selectedId, setSelectedId] = useState("");
  const [studentNo, setStudentNo] = useState("");
  const [phone, setPhone] = useState("");

  // Adım 2 alanları
  const [challengeId, setChallengeId] = useState("");
  const [maskedPhone, setMaskedPhone] = useState("");
  const [expiresInMinutes, setExpiresInMinutes] = useState(5);
  const [devMode, setDevMode] = useState(false);
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);

  // Adım 3 alanları
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Geri bildirim
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  function sendCode(isResend = false) {
    setError(null);
    setInfo(null);
    startTransition(async () => {
      const res = await requestPasswordResetSms({
        role,
        studentNo: role === "member" ? studentNo : undefined,
        advisorId: role === "advisor" ? selectedId : undefined,
        phone,
      });
      if (!res.ok) {
        setError(res.error);
        if (res.retryAfterSeconds) setCooldown(res.retryAfterSeconds);
        return;
      }
      setChallengeId(res.challengeId);
      setMaskedPhone(res.maskedPhone);
      setExpiresInMinutes(res.expiresInMinutes);
      setDevMode(res.devMode);
      setCooldown(res.cooldownSeconds);
      setCode("");
      setStep("verify");
      if (isResend) {
        setInfo("Yeni doğrulama kodu telefonunuza gönderildi.");
      }
    });
  }

  function handleRequestSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    sendCode(false);
  }

  function handleVerifySubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    startTransition(async () => {
      const res = await verifyPasswordResetCode({ role, challengeId, code });
      if (!res.ok) {
        setError(res.error);
        if (res.expired) setCode("");
        return;
      }
      setResetToken(res.resetToken);
      setNewPassword("");
      setConfirmPassword("");
      setStep("reset");
    });
  }

  function handleResetSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (newPassword.trim().length < 8) {
      setError("Yeni şifre en az 8 karakter olmalı.");
      return;
    }
    if (newPassword.trim() !== confirmPassword.trim()) {
      setError("Yeni şifreler birbiriyle eşleşmiyor.");
      return;
    }
    startTransition(async () => {
      const res = await completePasswordReset({
        role,
        challengeId,
        resetToken,
        newPassword,
        confirmPassword,
      });
      if (!res.ok) {
        setError(res.error);
        if (res.expired) {
          setChallengeId("");
          setResetToken("");
          setCode("");
          setStep("request");
        }
        return;
      }
      setNewPassword("");
      setConfirmPassword("");
      setResetToken("");
      setStep("done");
    });
  }

  const activeStepIdx = step === "request" ? 0 : step === "verify" ? 1 : step === "reset" ? 2 : 3;
  const passwordsEntered = newPassword.length > 0 && confirmPassword.length > 0;
  const passwordsMatch = passwordsEntered && newPassword.trim() === confirmPassword.trim();

  return (
    <div>
      <h2 className="text-lg font-bold">{title}</h2>

      {step !== "done" && (
        <ol className="mt-3 mb-5 grid grid-cols-3 gap-1.5 text-center text-[11px] font-semibold">
          {STEPS.map((s, idx) => {
            const done = idx < activeStepIdx;
            const current = idx === activeStepIdx;
            return (
              <li
                key={s.key}
                className={`rounded-lg px-2 py-1.5 transition ${
                  current
                    ? "bg-navy-900 text-white"
                    : done
                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                      : "bg-navy-50 text-navy-700/50"
                }`}
              >
                {s.label}
              </li>
            );
          })}
        </ol>
      )}

      {step === "request" && (
        <>
          <p className="mt-1 mb-5 text-sm text-navy-700/70">
            {role === "member"
              ? "Okul numaranızı ve sistemde kayıtlı cep telefonunuzu girin. Telefonunuza 6 haneli doğrulama kodu göndereceğiz."
              : "Adınızı ve sistemde kayıtlı cep telefonunuzu girin. Telefonunuza 6 haneli doğrulama kodu göndereceğiz."}
          </p>
          <form onSubmit={handleRequestSubmit} className="space-y-4">
            {role === "advisor" && (
              <div>
                <label className="label" htmlFor="reset-select">
                  Danışman
                </label>
                <select
                  id="reset-select"
                  value={selectedId}
                  onChange={(e) => setSelectedId(e.target.value)}
                  className="input py-3 text-base"
                  required
                >
                  <option value="" disabled>
                    {options.length ? "Adınızı seçin" : "Kayıtlı danışman yok"}
                  </option>
                  {options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {role === "member" && (
              <div>
                <label className="label" htmlFor="reset-studentNo">
                  Okul numarası
                </label>
                <input
                  id="reset-studentNo"
                  type="text"
                  inputMode="numeric"
                  autoComplete="username"
                  autoFocus
                  value={studentNo}
                  onChange={(e) => setStudentNo(e.target.value)}
                  className="input py-3 text-base"
                  required
                  maxLength={30}
                />
              </div>
            )}

            <div>
              <label className="label" htmlFor="reset-phone">
                Kayıtlı cep telefonu
              </label>
              <input
                id="reset-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="05XX XXX XX XX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="input py-3 text-base"
                required
                maxLength={30}
              />
            </div>

            <button type="submit" disabled={pending} className="btn-accent w-full py-3 text-base">
              {pending ? "SMS gönderiliyor…" : "Doğrulama kodu gönder"}
            </button>
          </form>
        </>
      )}

      {step === "verify" && (
        <>
          <div className="mb-4 rounded-xl border border-navy-100 bg-navy-50/70 p-3 text-sm text-navy-800">
            <p>
              <strong className="font-semibold text-navy-900">{maskedPhone}</strong> numarasına 6 haneli doğrulama kodu gönderildi. Kod{" "}
              {expiresInMinutes} dakika geçerlidir.
            </p>
            {devMode && (
              <p className="mt-1.5 text-xs font-medium text-accent-700">
                Geliştirme modu aktif: SMS kodu sunucu konsoluna yazdırıldı.
              </p>
            )}
          </div>

          <form onSubmit={handleVerifySubmit} className="space-y-4">
            <div>
              <label className="label" htmlFor="reset-code">
                SMS doğrulama kodu
              </label>
              <input
                id="reset-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="input py-3 text-center font-mono text-xl tracking-[0.4em]"
                required
                minLength={6}
                maxLength={6}
                autoFocus
              />
            </div>

            <button type="submit" disabled={pending || code.length !== 6} className="btn-accent w-full py-3 text-base">
              {pending ? "Doğrulanıyor…" : "Kodu doğrula"}
            </button>

            <div className="flex items-center justify-between gap-2 pt-1 text-xs">
              <button
                type="button"
                disabled={pending || cooldown > 0}
                onClick={() => sendCode(true)}
                className="font-semibold text-accent-700 hover:underline disabled:cursor-not-allowed disabled:text-navy-700/40 disabled:no-underline"
              >
                {cooldown > 0 ? `Tekrar gönder (${cooldown} sn)` : "Kodu tekrar gönder"}
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setError(null);
                  setInfo(null);
                  setStep("request");
                }}
                className="font-medium text-navy-700/70 hover:text-navy-900 hover:underline"
              >
                Bilgileri değiştir
              </button>
            </div>
          </form>
        </>
      )}

      {step === "reset" && (
        <>
          <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            SMS doğrulaması tamamlandı. Yeni şifrenizi iki kez girerek belirleyin.
          </div>

          <form onSubmit={handleResetSubmit} className="space-y-4">
            <div>
              <label className="label" htmlFor="reset-newPassword">
                Yeni şifre
              </label>
              <input
                id="reset-newPassword"
                type="password"
                autoComplete="new-password"
                placeholder="En az 8 karakter"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="input py-3 text-base"
                required
                minLength={8}
                maxLength={200}
                autoFocus
              />
            </div>

            <div>
              <label className="label" htmlFor="reset-confirmPassword">
                Yeni şifre (tekrar)
              </label>
              <input
                id="reset-confirmPassword"
                type="password"
                autoComplete="new-password"
                placeholder="Yeni şifreyi tekrar girin"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="input py-3 text-base"
                required
                minLength={8}
                maxLength={200}
              />
              {passwordsEntered && (
                <p className={`mt-1 text-xs font-medium ${passwordsMatch ? "text-emerald-700" : "text-red-600"}`}>
                  {passwordsMatch ? "Şifreler eşleşiyor." : "Şifreler eşleşmiyor."}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={pending || newPassword.trim().length < 8 || !passwordsMatch}
              className="btn-accent w-full py-3 text-base"
            >
              {pending ? "Kaydediliyor…" : "Yeni şifreyi kaydet"}
            </button>
          </form>
        </>
      )}

      {step === "done" && (
        <div className="mt-4 space-y-4">
          <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            <p className="font-semibold">Yeni şifreniz ayarlandı.</p>
            <p className="mt-1">
              Diğer cihazlardaki açık oturumlarınız güvenlik amacıyla kapatıldı. Artık yeni şifrenizle giriş yapabilirsiniz.
            </p>
          </div>
          <Link href={loginHref} className="btn-accent w-full py-3 text-base">
            Giriş sayfasına dön
          </Link>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {info && (
        <p role="status" className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {info}
        </p>
      )}

      {step !== "done" && (
        <p className="mt-4 text-center text-sm text-navy-700/70">
          <Link href={loginHref} className="font-semibold text-accent-700 hover:underline">
            Giriş sayfasına dön
          </Link>
        </p>
      )}
    </div>
  );
}
