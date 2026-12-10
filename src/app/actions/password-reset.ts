"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { mutateDb, readDb } from "@/lib/db";
import { findActiveMembersByStudentNo, logActivity, UserError } from "@/lib/mutations";
import {
  consumeResetToken,
  createResetChallenge,
  removeResetChallenge,
  verifyResetCode,
} from "@/lib/password-reset";
import { clearFailures, clientIp, lockedMinutes, recordFailure } from "@/lib/ratelimit";
import { maskTrPhone, normalizeTrPhone, sendSms, SmsConfigError, SmsDeliveryError } from "@/lib/sms";
import type { PasswordResetRole } from "@/lib/types";

const lockedMessage = (min: number) => `Çok fazla deneme yapıldı. ${min} dakika sonra tekrar deneyin.`;
const MISMATCH_ERROR =
  "Girilen bilgiler sistemdeki kayıtlı telefon numarasıyla eşleşmiyor. Sistemde kayıtlı telefonunuz yoksa yöneticiniz veya danışmanınızla iletişime geçin.";

const cleanStr = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const isValidRole = (v: unknown): v is PasswordResetRole => v === "member" || v === "advisor";

export type RequestSmsResult =
  | {
      ok: true;
      challengeId: string;
      maskedPhone: string;
      expiresInMinutes: number;
      cooldownSeconds: number;
      devMode: boolean;
    }
  | {
      ok: false;
      error: string;
      retryAfterSeconds?: number;
    };

/**
 * Üye veya danışman hesabını kayıtlı cep telefonu ile doğrular ve
 * 6 haneli SMS doğrulama kodu gönderir.
 */
export async function requestPasswordResetSms(input: {
  role: PasswordResetRole;
  studentNo?: string;
  advisorId?: string;
  phone: string;
}): Promise<RequestSmsResult> {
  if (!isValidRole(input.role)) {
    return { ok: false, error: "Geçersiz istek." };
  }

  const ip = await clientIp();
  const rateKey = `sms-send:${input.role}:${ip}`;
  const locked = await lockedMinutes(rateKey);
  if (locked) return { ok: false, error: lockedMessage(locked) };

  const normalizedPhone = normalizeTrPhone(cleanStr(input.phone, 30));
  if (!normalizedPhone) {
    return { ok: false, error: "Geçerli bir cep telefonu numarası girin (ör. 05XX XXX XX XX)." };
  }

  const db = await readDb();
  let accountId: string | undefined;
  let teamId: string | undefined;
  let registeredPhone: string | null = null;

  if (input.role === "member") {
    const reqStudentNo = cleanStr(input.studentNo, 30);
    if (!reqStudentNo) {
      return { ok: false, error: "Okul numarası zorunludur." };
    }
    const candidates = findActiveMembersByStudentNo(db, reqStudentNo);
    const phoneMatches = candidates.filter((c) => normalizeTrPhone(c.member.phone) === normalizedPhone);
    if (phoneMatches.length > 1) {
      return {
        ok: false,
        error: "Bu okul numarası birden fazla aktif takımda kayıtlı. Lütfen yöneticiniz veya danışmanınızla iletişime geçin.",
      };
    }
    if (phoneMatches.length === 1) {
      accountId = phoneMatches[0].member.id;
      teamId = phoneMatches[0].team.id;
      registeredPhone = normalizedPhone;
    }
  } else {
    const reqAdvisorId = cleanStr(input.advisorId, 100);
    if (!reqAdvisorId) {
      return { ok: false, error: "Lütfen listeden adınızı seçin." };
    }
    const advisor = db.advisors.find((a) => a.id === reqAdvisorId);
    if (advisor) {
      accountId = advisor.id;
      registeredPhone = normalizeTrPhone(advisor.phone);
    }
  }

  if (!accountId || !registeredPhone || registeredPhone !== normalizedPhone) {
    await recordFailure(rateKey);
    return { ok: false, error: MISMATCH_ERROR };
  }

  const challenge = await createResetChallenge({
    role: input.role,
    accountId,
    teamId,
    phone: registeredPhone,
  });

  if (!challenge.ok) {
    return {
      ok: false,
      error: `Yeni kod istemek için ${challenge.retryAfterSeconds} saniye bekleyin.`,
      retryAfterSeconds: challenge.retryAfterSeconds,
    };
  }

  try {
    const smsText = `TTS şifre sıfırlama doğrulama kodunuz: ${challenge.code}. Bu kod ${challenge.expiresInMinutes} dakika geçerlidir.`;
    const sent = await sendSms(registeredPhone, smsText);
    await recordFailure(rateKey);
    return {
      ok: true,
      challengeId: challenge.challengeId,
      maskedPhone: maskTrPhone(registeredPhone),
      expiresInMinutes: challenge.expiresInMinutes,
      cooldownSeconds: challenge.cooldownSeconds,
      devMode: sent.mode === "dev",
    };
  } catch (err) {
    await removeResetChallenge(challenge.challengeId);
    if (err instanceof SmsConfigError) {
      console.error("[TTS SMS]", err.message);
      return { ok: false, error: "SMS servisi henüz yapılandırılmamış. Lütfen yöneticinizle iletişime geçin." };
    }
    if (err instanceof SmsDeliveryError) {
      return { ok: false, error: err.message };
    }
    console.error("[TTS SMS]", err);
    return { ok: false, error: "SMS gönderilirken beklenmeyen bir hata oluştu." };
  }
}

export type VerifySmsCodeResult =
  | { ok: true; resetToken: string }
  | { ok: false; error: string; expired?: boolean };

/**
 * Kullanıcının girdiği 6 haneli SMS doğrulama kodunu kontrol eder.
 * Doğruysa yeni şifre belirleme adımı için tek kullanımlık sıfırlama anahtarı döner.
 */
export async function verifyPasswordResetCode(input: {
  role: PasswordResetRole;
  challengeId: string;
  code: string;
}): Promise<VerifySmsCodeResult> {
  if (!isValidRole(input.role)) {
    return { ok: false, error: "Geçersiz istek." };
  }

  const ip = await clientIp();
  const rateKey = `sms-verify:${input.role}:${ip}`;
  const locked = await lockedMinutes(rateKey);
  if (locked) return { ok: false, error: lockedMessage(locked) };

  const challengeId = cleanStr(input.challengeId, 100);
  const code = cleanStr(input.code, 20).replace(/\D/g, "");
  if (!challengeId) {
    return { ok: false, expired: true, error: "Doğrulama oturumu bulunamadı. Lütfen yeni bir kod isteyin." };
  }
  if (code.length !== 6) {
    return { ok: false, error: "Lütfen SMS ile gelen 6 haneli kodu girin." };
  }

  const result = await verifyResetCode({ challengeId, role: input.role, code });
  if (!result.ok) {
    await recordFailure(rateKey);
    if (result.reason === "expired") {
      return { ok: false, expired: true, error: "Doğrulama kodunun süresi dolmuş veya geçersiz. Lütfen yeni bir kod isteyin." };
    }
    if (result.reason === "too_many_attempts") {
      return { ok: false, expired: true, error: "Çok fazla hatalı kod denemesi yapıldı. Lütfen yeni bir kod isteyin." };
    }
    return {
      ok: false,
      error:
        result.remainingAttempts !== undefined
          ? `Doğrulama kodu hatalı. Kalan deneme hakkı: ${result.remainingAttempts}.`
          : "Doğrulama kodu hatalı.",
    };
  }

  await clearFailures(rateKey);
  return { ok: true, resetToken: result.resetToken };
}

export type CompleteResetResult =
  | { ok: true }
  | { ok: false; error: string; expired?: boolean };

/**
 * Doğrulanmış sıfırlama anahtarıyla yeni şifreyi iki kez girilen doğrulama
 * üzerinden kaydeder ve hesabın eski oturumlarını geçersiz kılar.
 */
export async function completePasswordReset(input: {
  role: PasswordResetRole;
  challengeId: string;
  resetToken: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<CompleteResetResult> {
  if (!isValidRole(input.role)) {
    return { ok: false, error: "Geçersiz istek." };
  }

  const challengeId = cleanStr(input.challengeId, 100);
  const resetToken = cleanStr(input.resetToken, 200);
  const newPassword = cleanStr(input.newPassword, 200);
  const confirmPassword = cleanStr(input.confirmPassword, 200);

  if (!challengeId || !resetToken) {
    return { ok: false, expired: true, error: "Şifre sıfırlama oturumu geçersiz. Lütfen işlemi baştan başlatın." };
  }
  if (newPassword.length < 8) {
    return { ok: false, error: "Yeni şifre en az 8 karakter olmalı." };
  }
  if (newPassword !== confirmPassword) {
    return { ok: false, error: "Yeni şifreler birbiriyle eşleşmiyor." };
  }

  // Yavaş işlem olan bcrypt hash'ini atomik veritabanı yazımından önce hesapla.
  const passwordHash = await bcrypt.hash(newPassword, 12);
  const consumed = await consumeResetToken({ challengeId, role: input.role, resetToken });
  if (!consumed.ok) {
    return { ok: false, expired: true, error: "Şifre sıfırlama oturumunuzun süresi doldu. Lütfen işlemi baştan başlatın." };
  }

  try {
    await mutateDb((db) => {
      if (input.role === "member") {
        const team = db.teams.find((t) => !t.archived && t.id === consumed.teamId);
        const member = team ? db.members.find((m) => m.id === consumed.accountId && m.teamId === team.id) : undefined;
        if (!team || !member) throw new UserError("Üye hesabı bulunamadı veya takım arşivlenmiş.");
        member.passwordHash = passwordHash;
        member.passwordVersion = (member.passwordVersion ?? 0) + 1;
        logActivity(db, {
          actor: "member",
          actorId: member.id,
          teamId: team.id,
          text: "SMS doğrulaması ile şifresini sıfırladı",
        });
      } else {
        const advisor = db.advisors.find((a) => a.id === consumed.accountId);
        if (!advisor) throw new UserError("Danışman hesabı bulunamadı.");
        advisor.passwordHash = passwordHash;
        advisor.passwordVersion += 1;
        logActivity(db, {
          actor: "advisor",
          actorId: advisor.id,
          text: "SMS doğrulaması ile şifresini sıfırladı",
        });
      }
    });
  } catch (err) {
    if (err instanceof UserError) return { ok: false, expired: true, error: err.message };
    console.error("[TTS SMS]", err);
    return { ok: false, error: "Şifre kaydedilirken beklenmeyen bir hata oluştu." };
  }

  const ip = await clientIp();
  await clearFailures(`${input.role === "member" ? "uye" : "danisman"}:${ip}`);

  revalidatePath("/uye", "layout");
  revalidatePath("/danisman", "layout");
  revalidatePath("/kaptan", "layout");
  revalidatePath("/admin", "layout");

  return { ok: true };
}
