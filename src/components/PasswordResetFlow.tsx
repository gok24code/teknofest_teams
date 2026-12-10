"use client";

import Link from "next/link";
import { useState } from "react";
import type { PasswordResetRole } from "@/lib/types";
import { buildWhatsAppUrl } from "@/lib/whatsapp";

export interface ResetOption {
  id: string;
  label: string;
}

const DESCRIPTIONS: Record<PasswordResetRole, string> = {
  member: "Bilgilerinizi doldurun ve tek tıkla yöneticiye WhatsApp üzerinden şifre sıfırlama talebi gönderin.",
  captain: "Takımınızı ve adınızı girin, tek tıkla yöneticiye WhatsApp üzerinden şifre sıfırlama talebi gönderin.",
  advisor: "Adınızı seçin ve tek tıkla yöneticiye WhatsApp üzerinden şifre sıfırlama talebi gönderin.",
};

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.59 5.95L0 24l6.33-1.66a11.86 11.86 0 0 0 5.73 1.46h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42ZM12.07 21.8h-.01a9.88 9.88 0 0 1-5.04-1.38l-.36-.21-3.76.99 1-3.66-.24-.38a9.86 9.86 0 0 1-1.51-5.26c0-5.46 4.44-9.9 9.91-9.9 2.64 0 5.13 1.03 7 2.9a9.83 9.83 0 0 1 2.9 7c0 5.46-4.45 9.9-9.89 9.9Zm5.43-7.42c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.08-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.06 2.88 1.21 3.08.15.2 2.09 3.19 5.06 4.47.71.31 1.26.49 1.69.63.71.22 1.35.19 1.86.12.57-.08 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
    </svg>
  );
}

export function PasswordResetFlow({
  role,
  options = [],
  adminWhatsAppPhone,
  loginHref,
  title,
}: {
  role: PasswordResetRole;
  options?: ResetOption[];
  adminWhatsAppPhone: string | null;
  loginHref: string;
  title: string;
}) {
  const [selectedId, setSelectedId] = useState("");
  const [fullName, setFullName] = useState("");
  const [studentNo, setStudentNo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const selectedLabel = options.find((o) => o.id === selectedId)?.label ?? "";
  const cleanName = fullName.trim();
  const cleanStudentNo = studentNo.trim();

  const needsOption = role === "advisor" || role === "captain" || (role === "member" && options.length > 0);
  const needsName = role === "member" || role === "captain";
  const needsStudentNo = role === "member";

  const isReady =
    (!needsOption || Boolean(selectedLabel)) &&
    (!needsName || cleanName.length > 0) &&
    (!needsStudentNo || cleanStudentNo.length > 0);

  function buildMessage(): string {
    if (role === "member") {
      const lines = [
        "Merhaba, TTS üye şifremi sıfırlayabilir misiniz?",
        "",
        "Rol: Takım Üyesi",
        ...(selectedLabel ? [`Takım: ${selectedLabel}`] : []),
        `Ad Soyad: ${cleanName}`,
        `Okul No: ${cleanStudentNo}`,
      ];
      return lines.join("\n");
    }
    if (role === "captain") {
      return [
        "Merhaba, TTS kaptan şifremi sıfırlayabilir misiniz?",
        "",
        "Rol: Takım Kaptanı",
        `Takım: ${selectedLabel}`,
        `Ad Soyad: ${cleanName}`,
      ].join("\n");
    }
    return [
      "Merhaba, TTS danışman şifremi sıfırlayabilir misiniz?",
      "",
      "Rol: Danışman",
      `Ad Soyad: ${selectedLabel}`,
    ].join("\n");
  }

  function validate(): boolean {
    if (needsOption && !selectedLabel) {
      setError(role === "advisor" ? "Lütfen listeden adınızı seçin." : "Lütfen takımınızı seçin.");
      return false;
    }
    if (needsName && !cleanName) {
      setError("Lütfen adınızı ve soyadınızı girin.");
      return false;
    }
    if (needsStudentNo && !cleanStudentNo) {
      setError("Lütfen okul numaranızı girin.");
      return false;
    }
    setError(null);
    return true;
  }

  const message = isReady ? buildMessage() : "";
  const waUrl = adminWhatsAppPhone && isReady ? buildWhatsAppUrl(adminWhatsAppPhone, message) : null;

  async function handleCopy() {
    if (!validate()) return;
    try {
      await navigator.clipboard.writeText(buildMessage());
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Mesaj panoya kopyalanamadı.");
    }
  }

  return (
    <div>
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-1 mb-5 text-sm text-navy-700/70">{DESCRIPTIONS[role]}</p>

      {!adminWhatsAppPhone ? (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">WhatsApp iletişim numarası henüz tanımlanmamış.</p>
          <p className="mt-1 text-amber-800/90">
            Şifrenizi sıfırlamak için lütfen doğrudan yöneticiniz veya danışmanınızla iletişime geçin.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {needsOption && (
            <div>
              <label className="label" htmlFor="reset-select">
                {role === "advisor" ? "Danışman" : "Takım"}
              </label>
              <select
                id="reset-select"
                value={selectedId}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  setError(null);
                }}
                className="input py-3 text-base"
                required
              >
                <option value="" disabled>
                  {options.length
                    ? role === "advisor"
                      ? "Adınızı seçin"
                      : "Takımınızı seçin"
                    : role === "advisor"
                      ? "Kayıtlı danışman yok"
                      : "Aktif takım yok"}
                </option>
                {options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {needsName && (
            <div>
              <label className="label" htmlFor="reset-fullName">
                Ad soyad
              </label>
              <input
                id="reset-fullName"
                type="text"
                autoComplete="name"
                autoFocus={role === "member"}
                placeholder="Ör. Ahmet Yılmaz"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setError(null);
                }}
                className="input py-3 text-base"
                required
                maxLength={100}
              />
            </div>
          )}

          {needsStudentNo && (
            <div>
              <label className="label" htmlFor="reset-studentNo">
                Okul numarası
              </label>
              <input
                id="reset-studentNo"
                type="text"
                inputMode="numeric"
                autoComplete="username"
                value={studentNo}
                onChange={(e) => {
                  setStudentNo(e.target.value);
                  setError(null);
                }}
                className="input py-3 text-base"
                required
                maxLength={30}
              />
            </div>
          )}

          {waUrl ? (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-[#1fb858] active:scale-[0.99]"
            >
              <WhatsAppIcon className="h-5 w-5 shrink-0" />
              <span>WhatsApp&apos;tan İste</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={() => validate()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-[#1fb858] active:scale-[0.99]"
            >
              <WhatsAppIcon className="h-5 w-5 shrink-0" />
              <span>WhatsApp&apos;tan İste</span>
            </button>
          )}

          {isReady && (
            <button
              type="button"
              onClick={handleCopy}
              className="w-full rounded-xl border border-navy-200 bg-navy-50/70 px-3 py-2 text-xs font-semibold text-navy-700 transition hover:bg-navy-100"
            >
              {copied ? "Mesaj panoya kopyalandı" : "Mesajı kopyala"}
            </button>
          )}

          <p className="text-xs leading-relaxed text-navy-700/60">
            Butona bastığınızda yöneticiye göndermeye hazır WhatsApp mesajı açılır. Yönetici şifrenizi yeniledikten sonra giriş yapabilirsiniz.
          </p>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <p className="mt-4 text-center text-sm text-navy-700/70">
        <Link href={loginHref} className="font-semibold text-accent-700 hover:underline">
          Giriş sayfasına dön
        </Link>
      </p>
    </div>
  );
}
