"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createCaptainSession, requireCaptain } from "@/lib/auth";
import { mutateDb } from "@/lib/db";
import { str, type FormState } from "@/lib/forms";
import {
  addMembers,
  assignTasksIn,
  createAnnouncementIn,
  deleteTaskReviewIn,
  logActivity,
  memberFromForm,
  parseMembersJson,
  removeAnnouncementIn,
  removeMember,
  removeTaskIn,
  saveSessionIn,
  saveTaskReviewIn,
  updateAnnouncementIn,
  updateMemberIn,
  updateTaskIn,
  UserError,
  type AuthorityActor,
  type SaveSessionInput,
} from "@/lib/mutations";
import type { Database, Team } from "@/lib/types";

/**
 * Kaptanın yetkileri: kendi takımında haftalık rapor girmek/düzeltmek,
 * üye eklemek/düzenlemek/çıkarmak ve takım üyelerine görev atamak/düzenlemek/silmek.
 * Takım id'si istemciden değil, imzalı oturumdan alınır.
 */

/** Oturumdaki takım hâlâ geçerli mi? (arşivlenmemiş ve şifresi değişmemiş) */
function assertTeamValid(db: Database, team: Team): Team {
  const w = db.teams.find((x) => x.id === team.id);
  if (!w || w.archived || w.passwordVersion !== team.passwordVersion) {
    throw new UserError("Oturumunuz geçersiz. Lütfen tekrar giriş yapın.");
  }
  return w;
}

const captainActor = (w: Team): AuthorityActor => ({ role: "captain", name: w.captainName });

const log = (db: Database, teamId: string, text: string) => logActivity(db, { actor: "captain", teamId, text });

function revalidateAll() {
  revalidatePath("/danisman", "layout");
  revalidatePath("/kaptan", "layout");
  revalidatePath("/uye", "layout");
  revalidatePath("/admin", "layout");
}

export async function captainSaveSession(input: Omit<SaveSessionInput, "teamId">): Promise<FormState> {
  const { team } = await requireCaptain();
  try {
    await mutateDb((db) => {
      assertTeamValid(db, team);
      const isNew = !input.sessionId;
      const id = saveSessionIn(
        db,
        {
          teamId: team.id,
          sessionId: typeof input.sessionId === "string" ? input.sessionId : undefined,
          week: input.week,
          date: input.date,
          topic: input.topic,
          attendance: input.attendance,
          notes: input.notes,
        },
        "captain",
      );
      log(db, team.id, `${db.sessions.find((x) => x.id === id)?.week}. hafta raporunu ${isNew ? "girdi" : "güncelledi"}`);
    });
    // Aktif kaptanın çerez ömrünü yenile (süresiz oturum).
    await createCaptainSession(team);
    revalidateAll();
    return { ok: "Haftalık rapor kaydedildi." };
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Beklenmeyen bir hata oluştu." };
  }
}

/** Kaptanın görev atama formu: `target` "team" (tüm takım) veya "member:<id>"; yalnızca kendi takımı. */
export async function captainAssignTasks(_: FormState, fd: FormData): Promise<FormState> {
  const { team } = await requireCaptain();
  try {
    const raw = str(fd, "target");
    const memberId = raw.startsWith("member:") ? raw.slice(7) : "";
    if (raw !== "team" && !memberId) throw new UserError("Görevin atanacağı kişiyi veya takımı seçin.");
    const input = { title: str(fd, "title"), description: str(fd, "description") };
    const count = await mutateDb((db) => {
      const w = assertTeamValid(db, team);
      if (memberId && !db.members.some((m) => m.id === memberId && m.teamId === team.id)) {
        throw new UserError("Üye bu takımda bulunamadı.");
      }
      const n = assignTasksIn(db, memberId ? { kind: "member", memberId } : { kind: "team", teamId: team.id }, input, captainActor(w));
      log(db, team.id, `Görev atadı: “${input.title}” (${n} üye)`);
      return n;
    });
    revalidateAll();
    return { ok: `Görev ${count} üyeye atandı.` };
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Beklenmeyen bir hata oluştu." };
  }
}

/** Kaptan yalnızca kendi takımındaki görevi düzenleyebilir. */
export async function captainUpdateTask(_: FormState, fd: FormData): Promise<FormState> {
  const { team } = await requireCaptain();
  try {
    const id = str(fd, "id");
    const input = { title: str(fd, "title"), description: str(fd, "description") };
    await mutateDb((db) => {
      const w = assertTeamValid(db, team);
      updateTaskIn(db, id, input, team.id, captainActor(w));
      log(db, team.id, `Görevi düzenledi: “${input.title}”`);
    });
    revalidateAll();
    return { ok: "Kaydedildi." };
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Beklenmeyen bir hata oluştu." };
  }
}

/** Kaptan yalnızca kendi takımındaki görevi silebilir. */
export async function captainDeleteTask(fd: FormData): Promise<void> {
  const { team } = await requireCaptain();
  const id = str(fd, "id");
  await mutateDb((db) => {
    const w = db.teams.find((x) => x.id === team.id);
    if (!w || w.archived || w.passwordVersion !== team.passwordVersion) return;
    const task = db.tasks.find((t) => t.id === id && t.teamId === team.id);
    if (task) {
      removeTaskIn(db, id, captainActor(w), team.id);
      log(db, team.id, `Görevi sildi: “${task.title}”`);
    }
  });
  revalidateAll();
}

/** Kaptanın tamamlanmış göreve değerlendirme yorumu eklemesi/güncellemesi (aktivite kaydı düşülmez). */
export async function captainSaveTaskReview(_: FormState, fd: FormData): Promise<FormState> {
  const { team } = await requireCaptain();
  try {
    const taskId = str(fd, "taskId");
    const comment = str(fd, "comment");
    const { created } = await mutateDb((db) => {
      const w = assertTeamValid(db, team);
      return saveTaskReviewIn(db, { taskId, comment, actor: captainActor(w), teamId: w.id });
    });
    revalidateAll();
    return { ok: created ? "Değerlendirme yorumu kaydedildi." : "Değerlendirme yorumu güncellendi." };
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Beklenmeyen bir hata oluştu." };
  }
}

/** Kaptanın kendi yazdığı değerlendirme yorumunu silmesi (aktivite kaydı düşülmez). */
export async function captainDeleteTaskReview(fd: FormData): Promise<void> {
  const { team } = await requireCaptain();
  const taskId = str(fd, "taskId");
  await mutateDb((db) => {
    const w = db.teams.find((x) => x.id === team.id);
    if (!w || w.archived || w.passwordVersion !== team.passwordVersion) return;
    deleteTaskReviewIn(db, { taskId, actor: captainActor(w), teamId: w.id });
  });
  revalidateAll();
}

/* ---------------------------- Üyeler ---------------------------- */

export async function captainAddMembers(_: FormState, fd: FormData): Promise<FormState> {
  const { team } = await requireCaptain();
  try {
    const { rows, errors } = parseMembersJson(str(fd, "members"));
    if (errors.length) throw new UserError(`Üye listesinde hata var — ${errors.slice(0, 5).join(" · ")}`);
    if (!rows.length) throw new UserError("En az bir üye girin.");
    const { added, skipped } = await mutateDb((db) => {
      assertTeamValid(db, team);
      const r = addMembers(db, team.id, rows);
      if (r.added) log(db, team.id, `${r.added} üye ekledi`);
      return r;
    });
    revalidateAll();
    const dup = skipped.length ? ` ${skipped.length} kişi zaten listede olduğu için atlandı: ${skipped.slice(0, 5).join(", ")}` : "";
    return { ok: `${added} üye eklendi.${dup}` };
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Beklenmeyen bir hata oluştu." };
  }
}

/** Kaptan yalnızca kendi takımındaki üyeyi düzenleyebilir. */
export async function captainUpdateMember(_: FormState, fd: FormData): Promise<FormState> {
  const { team } = await requireCaptain();
  try {
    const id = str(fd, "id");
    const data = memberFromForm(fd);
    await mutateDb((db) => {
      const w = assertTeamValid(db, team);
      updateMemberIn(db, id, data, team.id, captainActor(w));
      log(db, team.id, `${data.fullName} bilgilerini güncelledi`);
    });
    revalidateAll();
    return { ok: "Kaydedildi." };
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Beklenmeyen bir hata oluştu." };
  }
}

/** Kaptan yalnızca kendi takımındaki üyeyi çıkarabilir. */
export async function captainDeleteMember(fd: FormData): Promise<void> {
  const { team } = await requireCaptain();
  const id = str(fd, "id");
  await mutateDb((db) => {
    const w = db.teams.find((x) => x.id === team.id);
    if (!w || w.archived || w.passwordVersion !== team.passwordVersion) return;
    const m = db.members.find((x) => x.id === id && x.teamId === team.id);
    if (m) {
      removeMember(db, id);
      log(db, team.id, `${m.fullName} takımdan çıkarıldı`);
    }
  });
  revalidateAll();
  redirect("/kaptan/uyeler");
}

/* ------------------------------- Duyurular -------------------------------- */

const announcementFields = (fd: FormData) => ({
  title: str(fd, "title"),
  body: str(fd, "body"),
  pinned: fd.get("pinned") === "on",
});

/** Kaptan kendi takımı için genel duyuru yayınlar. */
export async function captainCreateAnnouncement(_: FormState, fd: FormData): Promise<FormState> {
  const { team } = await requireCaptain();
  try {
    const input = announcementFields(fd);
    await mutateDb((db) => {
      const w = assertTeamValid(db, team);
      const created = createAnnouncementIn(db, w.id, input, captainActor(w));
      log(db, w.id, `Duyuru yayınladı: “${created.title}”`);
    });
    revalidateAll();
    return { ok: "Duyuru yayınlandı." };
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Beklenmeyen bir hata oluştu." };
  }
}

/** Kaptan yalnızca kendi takımındaki kaptan duyurularını düzenleyebilir. */
export async function captainUpdateAnnouncement(_: FormState, fd: FormData): Promise<FormState> {
  const { team } = await requireCaptain();
  try {
    const id = str(fd, "id");
    const input = announcementFields(fd);
    await mutateDb((db) => {
      const w = assertTeamValid(db, team);
      const updated = updateAnnouncementIn(db, id, input, captainActor(w), w.id);
      log(db, w.id, `Duyuruyu düzenledi: “${updated.title}”`);
    });
    revalidateAll();
    return { ok: "Duyuru güncellendi." };
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Beklenmeyen bir hata oluştu." };
  }
}

/** Kaptan yalnızca kendi takımındaki kaptan duyurularını silebilir. */
export async function captainDeleteAnnouncement(fd: FormData): Promise<void> {
  const { team } = await requireCaptain();
  const id = str(fd, "id");
  try {
    await mutateDb((db) => {
      const w = db.teams.find((x) => x.id === team.id);
      if (!w || w.archived || w.passwordVersion !== team.passwordVersion) return;
      const removed = removeAnnouncementIn(db, id, captainActor(w), w.id);
      if (removed) log(db, w.id, `Duyuruyu sildi: “${removed.title}”`);
    });
  } catch (err) {
    if (!(err instanceof UserError)) throw err;
  }
  revalidateAll();
}
