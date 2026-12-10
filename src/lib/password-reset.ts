import "server-only";
import { createHash, randomBytes, randomInt, timingSafeEqual } from "crypto";
import { mutatePasswordResets, newId } from "./db";
import type { PasswordResetChallenge, PasswordResetRole } from "./types";

export const OTP_TTL_MS = 5 * 60 * 1000; // 5 dakika
export const RESET_TOKEN_TTL_MS = 10 * 60 * 1000; // 10 dakika
export const RESEND_COOLDOWN_MS = 60 * 1000; // 60 saniye
export const MAX_CODE_ATTEMPTS = 5;

const hashWithSalt = (salt: string, value: string): string =>
  createHash("sha256").update(`${salt}:${value}`).digest("hex");

function safeEqualHex(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}

function isChallengeExpired(c: PasswordResetChallenge, t: number): boolean {
  if (c.resetTokenHash) return !c.resetExpiresAt || c.resetExpiresAt <= t;
  return c.expiresAt <= t;
}

function pruneExpired(list: PasswordResetChallenge[], t: number): void {
  for (let i = list.length - 1; i >= 0; i--) {
    if (isChallengeExpired(list[i], t)) list.splice(i, 1);
  }
}

export type CreateChallengeResult =
  | { ok: true; challengeId: string; code: string; expiresInMinutes: number; cooldownSeconds: number }
  | { ok: false; retryAfterSeconds: number };

/**
 * Hesap için 6 haneli SMS doğrulama kaydı oluşturur.
 * Aynı hesap için bekleme süresi dolmadıysa yeni kayıt açmaz.
 */
export async function createResetChallenge(input: {
  role: PasswordResetRole;
  accountId: string;
  teamId?: string;
  phone: string;
}): Promise<CreateChallengeResult> {
  // Yeniden denemede (ETag çakışması) deterministik olması için değerler mutate dışında üretilir.
  const id = newId();
  const code = String(randomInt(100_000, 1_000_000));
  const salt = randomBytes(16).toString("hex");
  const codeHash = hashWithSalt(salt, code);

  const outcome = await mutatePasswordResets<CreateChallengeResult>((list) => {
    const t = Date.now();
    pruneExpired(list, t);

    const existing = list.find((c) => c.role === input.role && c.accountId === input.accountId);
    if (existing) {
      const elapsed = t - existing.createdAt;
      if (elapsed < RESEND_COOLDOWN_MS) {
        return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000)) };
      }
    }

    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].role === input.role && list[i].accountId === input.accountId) {
        list.splice(i, 1);
      }
    }

    list.push({
      id,
      role: input.role,
      accountId: input.accountId,
      teamId: input.teamId,
      phone: input.phone,
      salt,
      codeHash,
      attempts: 0,
      createdAt: t,
      expiresAt: t + OTP_TTL_MS,
    });

    return {
      ok: true,
      challengeId: id,
      code,
      expiresInMinutes: Math.round(OTP_TTL_MS / 60_000),
      cooldownSeconds: Math.round(RESEND_COOLDOWN_MS / 1000),
    };
  });

  return outcome;
}

/** SMS gönderimi başarısız olursa açılan doğrulama kaydını geri alır. */
export async function removeResetChallenge(challengeId: string): Promise<void> {
  if (!challengeId) return;
  await mutatePasswordResets((list) => {
    const i = list.findIndex((c) => c.id === challengeId);
    if (i >= 0) list.splice(i, 1);
  });
}

export type VerifyCodeResult =
  | { ok: true; resetToken: string }
  | { ok: false; reason: "expired" | "invalid_code" | "too_many_attempts"; remainingAttempts?: number };

/**
 * 6 haneli SMS kodunu doğrular; doğruysa şifre belirleme adımı için
 * tek kullanımlık sıfırlama anahtarı üretir.
 */
export async function verifyResetCode(input: {
  challengeId: string;
  role: PasswordResetRole;
  code: string;
}): Promise<VerifyCodeResult> {
  const digits = input.code.replace(/\D/g, "");
  if (digits.length !== 6) {
    return { ok: false, reason: "invalid_code" };
  }

  const resetToken = randomBytes(32).toString("hex");

  return mutatePasswordResets<VerifyCodeResult>((list) => {
    const t = Date.now();
    pruneExpired(list, t);

    const idx = list.findIndex((c) => c.id === input.challengeId && c.role === input.role);
    if (idx < 0) return { ok: false, reason: "expired" };
    const challenge = list[idx];

    if (!challenge.codeHash || challenge.resetTokenHash || challenge.expiresAt <= t) {
      return { ok: false, reason: "expired" };
    }

    const expected = hashWithSalt(challenge.salt, digits);
    if (!safeEqualHex(expected, challenge.codeHash)) {
      challenge.attempts += 1;
      if (challenge.attempts >= MAX_CODE_ATTEMPTS) {
        list.splice(idx, 1);
        return { ok: false, reason: "too_many_attempts" };
      }
      return { ok: false, reason: "invalid_code", remainingAttempts: MAX_CODE_ATTEMPTS - challenge.attempts };
    }

    challenge.codeHash = "";
    challenge.resetTokenHash = hashWithSalt(challenge.salt, resetToken);
    challenge.resetExpiresAt = t + RESET_TOKEN_TTL_MS;
    return { ok: true, resetToken };
  });
}

export type ConsumeResetTokenResult =
  | { ok: true; accountId: string; teamId?: string; phone: string }
  | { ok: false };

/**
 * Doğrulanmış tek kullanımlık sıfırlama anahtarını kontrol eder ve tüketir (siler).
 */
export async function consumeResetToken(input: {
  challengeId: string;
  role: PasswordResetRole;
  resetToken: string;
}): Promise<ConsumeResetTokenResult> {
  if (!input.challengeId || !input.resetToken) return { ok: false };

  return mutatePasswordResets<ConsumeResetTokenResult>((list) => {
    const t = Date.now();
    pruneExpired(list, t);

    const idx = list.findIndex((c) => c.id === input.challengeId && c.role === input.role);
    if (idx < 0) return { ok: false };
    const challenge = list[idx];

    if (!challenge.resetTokenHash || !challenge.resetExpiresAt || challenge.resetExpiresAt <= t) {
      list.splice(idx, 1);
      return { ok: false };
    }

    const providedHash = hashWithSalt(challenge.salt, input.resetToken);
    if (!safeEqualHex(providedHash, challenge.resetTokenHash)) {
      return { ok: false };
    }

    const result: ConsumeResetTokenResult = {
      ok: true,
      accountId: challenge.accountId,
      teamId: challenge.teamId,
      phone: challenge.phone,
    };
    list.splice(idx, 1);
    return result;
  });
}
