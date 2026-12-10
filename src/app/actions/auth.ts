"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import {
  checkAdminPassword,
  createAdminSession,
  createAdvisorSession,
  createCaptainSession,
  createMemberSession,
  destroyAdminSession,
  destroyAdvisorSession,
  destroyCaptainSession,
  destroyMemberSession,
} from "@/lib/auth";
import { mutateDb, now, readDb } from "@/lib/db";
import { str, type FormState } from "@/lib/forms";
import { findActiveMembersByStudentNo } from "@/lib/mutations";
import { clearFailures, clientIp, lockedMinutes, recordFailure } from "@/lib/ratelimit";

// Takım bulunamadığında da bcrypt karşılaştırması yaparak geçersiz ve
// geçerli seçimlerin yanıt süresinden ayırt edilmesini engeller.
const DUMMY_HASH = bcrypt.hashSync("tts-dummy-password", 10);

const lockedMessage = (min: number) => `Çok fazla hatalı deneme. ${min} dakika sonra tekrar deneyin.`;

export async function captainLogin(_: FormState, fd: FormData): Promise<FormState> {
  const key = `kaptan:${await clientIp()}`;
  const locked = await lockedMinutes(key);
  if (locked) return { error: lockedMessage(locked) };

  const teamId = str(fd, "team");
  const password = str(fd, "password", 200);
  const db = await readDb();
  const team = db.teams.find((w) => !w.archived && w.id === teamId);
  const ok = await bcrypt.compare(password, team?.passwordHash ?? DUMMY_HASH);

  if (!team || !ok) {
    await recordFailure(key);
    return { error: "Takım veya şifre hatalı." };
  }
  await clearFailures(key);
  await createCaptainSession(team);
  redirect("/kaptan");
}

export async function captainLogout(): Promise<void> {
  await destroyCaptainSession();
  redirect("/");
}

export async function memberLogin(_: FormState, fd: FormData): Promise<FormState> {
  const key = `uye:${await clientIp()}`;
  const locked = await lockedMinutes(key);
  if (locked) return { error: lockedMessage(locked) };

  const studentNo = str(fd, "studentNo", 30);
  const password = str(fd, "password", 200);
  const db = await readDb();
  const candidates = findActiveMembersByStudentNo(db, studentNo);

  if (candidates.length === 0) {
    await bcrypt.compare(password, DUMMY_HASH);
    await recordFailure(key);
    return { error: "Okul numarası veya şifre hatalı." };
  }

  // Eski veride aynı okul numarasıyla birden fazla aktif kayıt kalmışsa şifresi uyan tek kaydı bul.
  const matched: typeof candidates = [];
  for (const c of candidates) {
    const activeHash = c.member.passwordHash ?? c.team.memberPasswordHash;
    const ok = await bcrypt.compare(password, activeHash ?? DUMMY_HASH);
    if (activeHash && ok) matched.push(c);
  }

  if (matched.length > 1) {
    return { error: "Bu okul numarası birden fazla aktif takımda kayıtlı. Lütfen yöneticiniz veya danışmanınızla iletişime geçin." };
  }
  if (matched.length === 0) {
    await recordFailure(key);
    return { error: "Okul numarası veya şifre hatalı." };
  }

  const { member, team } = matched[0];
  await clearFailures(key);
  await createMemberSession(member, team);
  redirect("/uye");
}

export async function memberLogout(): Promise<void> {
  await destroyMemberSession();
  redirect("/uye/giris");
}

export async function advisorLogin(_: FormState, fd: FormData): Promise<FormState> {
  const key = `danisman:${await clientIp()}`;
  const locked = await lockedMinutes(key);
  if (locked) return { error: lockedMessage(locked) };

  const advisorId = str(fd, "advisor");
  const password = str(fd, "password", 200);
  const db = await readDb();
  const advisor = db.advisors.find((a) => a.id === advisorId);
  const ok = await bcrypt.compare(password, advisor?.passwordHash ?? DUMMY_HASH);

  if (!advisor || !ok) {
    await recordFailure(key);
    return { error: "Danışman veya şifre hatalı." };
  }
  await clearFailures(key);
  const t = now();
  await mutateDb((d) => {
    const a = d.advisors.find((x) => x.id === advisor.id);
    if (a) a.lastLoginAt = t;
  });
  await createAdvisorSession(advisor);
  redirect("/danisman");
}

export async function advisorLogout(): Promise<void> {
  await destroyAdvisorSession();
  redirect("/danisman/giris");
}

export async function adminLogin(_: FormState, fd: FormData): Promise<FormState> {
  const ip = await clientIp();
  const key = `admin:${ip}`;
  const locked = await lockedMinutes(key);
  if (locked) return { error: lockedMessage(locked) };

  if (!checkAdminPassword(str(fd, "password", 500))) {
    await recordFailure(key);
    return { error: "Şifre hatalı." };
  }
  await clearFailures(key);
  await createAdminSession(ip);
  redirect("/admin");
}

export async function adminLogout(): Promise<void> {
  await destroyAdminSession();
  redirect("/admin/giris");
}
