"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { createMemberSession, isMemberSessionValid, requireMember } from "@/lib/auth";
import { mutateDb } from "@/lib/db";
import { str, type FormState } from "@/lib/forms";
import {
  logActivity,
  markAllNotificationsReadIn,
  markNotificationReadIn,
  memberFromForm,
  reportTaskIn,
  updateMemberIn,
  UserError,
} from "@/lib/mutations";
import type { Database, Member, Team } from "@/lib/types";

/**
 * Üyenin yetkileri: kendi görevlerinin ilerlemesini bildirmek, kendi profil
 * bilgilerini güncellemek ve kendi şifresini belirlemek/değiştirmek.
 * Üye kimliği her zaman imzalı oturumdan alınır, istemciden okunmaz.
 */

function assertMemberSession(db: Database, sessionMember: Member, sessionTeam: Team): { member: Member; team: Team } {
  const m = db.members.find((x) => x.id === sessionMember.id && x.teamId === sessionTeam.id);
  const w = db.teams.find((x) => x.id === sessionTeam.id);
  if (!isMemberSessionValid(w, m, sessionTeam.memberPasswordVersion ?? 0, sessionMember.passwordVersion ?? 0)) {
    throw new UserError("Oturumunuz geçersiz. Lütfen tekrar giriş yapın.");
  }
  return { member: m!, team: w! };
}

function revalidateAll() {
  revalidatePath("/uye", "layout");
  revalidatePath("/kaptan", "layout");
  revalidatePath("/danisman", "layout");
  revalidatePath("/admin", "layout");
}

export async function memberReportTask(input: {
  taskId: string;
  progress: number;
  done: boolean;
  note?: string;
}): Promise<FormState> {
  const { member, team } = await requireMember();
  try {
    await mutateDb((db) => {
      assertMemberSession(db, member, team);
      const wasDone = db.tasks.find((t) => t.id === String(input.taskId))?.done;
      const task = reportTaskIn(db, member.id, {
        taskId: String(input.taskId),
        progress: Number(input.progress),
        done: input.done === true,
        note: typeof input.note === "string" ? input.note : undefined,
      });
      // Akışı kalabalıklaştırmamak için yalnızca tamamlanma kaydedilir.
      if (task.done && !wasDone) {
        logActivity(db, { actor: "member", actorId: member.id, teamId: team.id, text: `Görevi tamamladı: “${task.title}”` });
      }
    });
    revalidateAll();
    return { ok: "Kaydedildi." };
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Beklenmeyen bir hata oluştu." };
  }
}

/** Üye kendi profil bilgilerini (okul no, birim, görev alanı, iletişim vb.) günceller. */
export async function memberUpdateProfile(_: FormState, fd: FormData): Promise<FormState> {
  const { member, team } = await requireMember();
  try {
    const data = memberFromForm(fd);
    if (!data.studentNo) throw new UserError("Giriş yapabilmeniz için okul numarası zorunludur.");
    await mutateDb((db) => {
      assertMemberSession(db, member, team);
      updateMemberIn(db, member.id, data, team.id);
      logActivity(db, { actor: "member", actorId: member.id, teamId: team.id, text: "Profil bilgilerini güncelledi" });
    });
    revalidateAll();
    return { ok: "Profil bilgileriniz kaydedildi." };
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Beklenmeyen bir hata oluştu." };
  }
}

/** Üye kendi kişisel şifresini belirler veya günceller; diğer cihazlardaki oturumları kapanır. */
export async function memberChangePassword(_: FormState, fd: FormData): Promise<FormState> {
  const { member, team } = await requireMember();
  try {
    const currentPassword = str(fd, "currentPassword", 200);
    const newPassword = str(fd, "newPassword", 200);
    const confirmPassword = str(fd, "confirmPassword", 200);

    if (!currentPassword) throw new UserError("Mevcut şifrenizi girin.");
    if (newPassword.length < 8) throw new UserError("Yeni şifre en az 8 karakter olmalı.");
    if (newPassword !== confirmPassword) throw new UserError("Yeni şifreler birbiriyle eşleşmiyor.");

    const activeHash = member.passwordHash ?? team.memberPasswordHash;
    const ok = activeHash ? await bcrypt.compare(currentPassword, activeHash) : false;
    if (!ok) throw new UserError("Mevcut şifreniz hatalı.");

    const passwordHash = await bcrypt.hash(newPassword, 12);
    const updated = await mutateDb((db) => {
      const { member: m, team: w } = assertMemberSession(db, member, team);
      m.passwordHash = passwordHash;
      m.passwordVersion = (m.passwordVersion ?? 0) + 1;
      logActivity(db, { actor: "member", actorId: m.id, teamId: w.id, text: "Kişisel şifresini güncelledi" });
      return { member: { ...m }, team: { ...w } };
    });

    await createMemberSession(updated.member, updated.team);
    revalidateAll();
    return { ok: "Kişisel şifreniz kaydedildi. Diğer cihazlardaki oturumlarınız kapatıldı." };
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Beklenmeyen bir hata oluştu." };
  }
}

/** Üyenin tek bir bildirimini okundu olarak işaretler ve siler. */
export async function memberMarkNotificationRead(fd: FormData): Promise<void> {
  const { member, team } = await requireMember();
  const id = str(fd, "id");
  if (!id) return;
  await mutateDb((db) => {
    try {
      assertMemberSession(db, member, team);
    } catch {
      return;
    }
    markNotificationReadIn(db, member.id, id);
  });
  revalidatePath("/uye", "layout");
}

/** Üyenin tüm bildirimlerini okundu olarak işaretler ve siler. */
export async function memberMarkAllNotificationsRead(): Promise<void> {
  const { member, team } = await requireMember();
  await mutateDb((db) => {
    try {
      assertMemberSession(db, member, team);
    } catch {
      return;
    }
    markAllNotificationsReadIn(db, member.id);
  });
  revalidatePath("/uye", "layout");
}
