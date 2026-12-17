"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { mutateAdminSessions, mutateDb, newId, now } from "@/lib/db";
import { int, str, type FormState } from "@/lib/forms";
import {
  addMembers,
  advisorFromForm,
  assignTasksIn,
  createAdvisorIn,
  createAnnouncementIn,
  deleteTaskReviewIn,
  findActiveStudentNoConflict,
  passwordFrom,
  memberFromForm,
  normalizeName,
  parseMembersJson,
  removeAdvisor,
  removeAnnouncementIn,
  removeMember,
  removeTaskIn,
  removeTeam,
  resetMemberPersonalPasswordIn,
  saveSessionIn,
  saveTaskReviewIn,
  setAdvisorPassword,
  setAdvisorTeams,
  setTeamAdvisor,
  updateAdvisorIn,
  updateAnnouncementIn,
  updateMemberIn,
  updateTaskIn,
  UserError,
  validateAdvisor,
  type AuthorityActor,
  type SaveSessionInput,
  type TaskTarget,
} from "@/lib/mutations";

const ADMIN_ACTOR: AuthorityActor = { role: "admin" };
import type { Database } from "@/lib/types";

function revalidateAll() {
  revalidatePath("/admin", "layout");
  revalidatePath("/danisman", "layout");
  revalidatePath("/kaptan", "layout");
  revalidatePath("/uye", "layout");
}

async function run(fn: () => Promise<FormState | string | void>): Promise<FormState> {
  await requireAdmin();
  try {
    const result = await fn();
    revalidateAll();
    if (result && typeof result === "object") return result;
    return { ok: result || "Kaydedildi." };
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Beklenmeyen bir hata oluştu." };
  }
}

function assertUniqueTitle(db: Database, title: string, exceptId?: string) {
  const n = normalizeName(title);
  if (!n) throw new UserError("Takım adı harf veya rakam içermeli.");
  if (db.teams.some((w) => w.id !== exceptId && normalizeName(w.title) === n)) {
    throw new UserError("Bu ada çok benzeyen bir takım zaten var. Kaptan girişi ada göre yapıldığından farklı bir ad seçin.");
  }
}

/* ---------------------------- Takımlar ---------------------------- */

/**
 * AdvisorPicker alanlarını okur: `advisorMode` = "existing" (advisorId),
 * "new" (newAdvisorName/newAdvisorTitle/advisorPassword) veya "none".
 * Şifre hash'i mutateDb dışında (yavaş işlem) önceden hesaplanır.
 */
async function advisorChoiceFrom(fd: FormData) {
  const mode = str(fd, "advisorMode");
  if (mode === "existing") {
    const existingId = str(fd, "advisorId");
    if (!existingId) throw new UserError("Listeden bir danışman seçin.");
    return { existingId };
  }
  if (mode === "new") {
    const data = validateAdvisor({ fullName: str(fd, "newAdvisorName"), title: str(fd, "newAdvisorTitle") });
    const password = passwordFrom(fd, "advisorPassword");
    return { newAdvisor: { data, password, hash: await bcrypt.hash(password, 12) } };
  }
  return {};
}

type AdvisorChoice = Awaited<ReturnType<typeof advisorChoiceFrom>>;

/** Seçimi veritabanında uygular (gerekirse yeni danışman açar); danışman id'sini döner. */
function resolveAdvisorChoice(db: Database, choice: AdvisorChoice): string | undefined {
  if (choice.existingId) {
    if (!db.advisors.some((a) => a.id === choice.existingId)) throw new UserError("Seçilen danışman bulunamadı.");
    return choice.existingId;
  }
  if (choice.newAdvisor) return createAdvisorIn(db, choice.newAdvisor.data, choice.newAdvisor.hash).id;
  return undefined;
}

/**
 * Takım oluşturur. Danışman: `advisorMode` = "existing" (advisorId seçilir),
 * "new" (aynı formda yeni danışman hesabı açılır) veya "none".
 */
export async function createTeam(_: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const title = str(fd, "title");
    if (!title) throw new UserError("Takım adı zorunludur.");
    const { rows, errors } = parseMembersJson(str(fd, "members"));
    if (errors.length) throw new UserError(`Üye listesinde hata var — ${errors.slice(0, 5).join(" · ")}`);

    const choice = await advisorChoiceFrom(fd);

    const password = passwordFrom(fd);
    const passwordHash = await bcrypt.hash(password, 12);
    const id = newId();
    const { added, skipped } = await mutateDb((db) => {
      assertUniqueTitle(db, title);
      const advisorId = resolveAdvisorChoice(db, choice);
      db.teams.push({
        id,
        title,
        description: str(fd, "description") || undefined,
        captainName: str(fd, "captainName") || undefined,
        advisorId,
        category: str(fd, "category") || undefined,
        passwordHash,
        passwordVersion: 1,
        absenceLimit: int(fd, "absenceLimit", 2, 52),
        archived: false,
        createdAt: now(),
      });
      return addMembers(db, id, rows);
    });
    const dup = skipped.length ? ` (${skipped.length} tekrar eden satır atlandı)` : "";
    const secrets = [{ label: "Kaptan şifresi", value: password }];
    if (choice.newAdvisor) secrets.push({ label: `Danışman şifresi (${choice.newAdvisor.data.fullName})`, value: choice.newAdvisor.password });
    return {
      ok: `“${title}” ${added ? `${added} üyeyle ` : ""}oluşturuldu${dup}. Şifreler aşağıda; bir daha gösterilmeyecek.`,
      secrets,
    };
  });
}

export async function updateTeam(_: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const id = str(fd, "id");
    const title = str(fd, "title");
    if (!title) throw new UserError("Takım adı zorunludur.");
    await mutateDb((db) => {
      const w = db.teams.find((x) => x.id === id);
      if (!w) throw new UserError("Takım bulunamadı.");
      assertUniqueTitle(db, title, id);
      const nextArchived = fd.get("archived") === "on";
      if (w.archived && !nextArchived) {
        for (const m of db.members) {
          if (m.teamId !== w.id || !m.studentNo) continue;
          const conflict = findActiveStudentNoConflict(db, m.studentNo, m.id, w.id);
          if (conflict) {
            throw new UserError(
              `Bu takım arşivden çıkarılamıyor: ${m.fullName} (${m.studentNo}) şu anda “${conflict.team.title}” takımında aktif kayıtlı.`,
            );
          }
        }
      }
      w.title = title;
      w.description = str(fd, "description") || undefined;
      w.captainName = str(fd, "captainName") || undefined;
      w.category = str(fd, "category") || undefined;
      w.absenceLimit = int(fd, "absenceLimit", w.absenceLimit, 52);
      w.archived = nextArchived;
    });
  });
}

/** Mevcut takımın danışmanını değiştirir: kayıtlı danışman, yeni danışman hesabı veya danışmansız. */
export async function assignTeamAdvisor(_: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const id = str(fd, "id");
    const choice = await advisorChoiceFrom(fd);
    const name = await mutateDb((db) => {
      const advisorId = resolveAdvisorChoice(db, choice);
      setTeamAdvisor(db, id, advisorId);
      return db.advisors.find((a) => a.id === advisorId)?.fullName;
    });
    if (choice.newAdvisor) {
      return {
        ok: `${choice.newAdvisor.data.fullName} için danışman hesabı açıldı ve takıma atandı. Danışman /danisman adresinden adını seçip bu şifreyle girer; şifre bir daha gösterilmeyecek.`,
        secret: choice.newAdvisor.password,
      };
    }
    return name ? `Danışman ${name} olarak kaydedildi.` : "Takımın danışmanı kaldırıldı.";
  });
}

/** Yeni şifre belirler ve o takımdaki tüm açık kaptan oturumlarını kapatır. */
export async function resetTeamPassword(_: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const id = str(fd, "id");
    const password = passwordFrom(fd);
    const passwordHash = await bcrypt.hash(password, 12);
    await mutateDb((db) => {
      const w = db.teams.find((x) => x.id === id);
      if (!w) throw new UserError("Takım bulunamadı.");
      w.passwordHash = passwordHash;
      w.passwordVersion++;
    });
    return { ok: "Yeni şifre belirlendi, kaptanın açık oturumları kapatıldı. Şifre bir daha gösterilmeyecek.", secret: password };
  });
}

/** Üye girişi için ortak şifreyi belirler ve o takımdaki tüm açık üye oturumlarını kapatır. Kaptan şifresinden bağımsızdır. */
export async function resetMemberPassword(_: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const id = str(fd, "id");
    const password = passwordFrom(fd);
    const memberPasswordHash = await bcrypt.hash(password, 12);
    await mutateDb((db) => {
      const w = db.teams.find((x) => x.id === id);
      if (!w) throw new UserError("Takım bulunamadı.");
      w.memberPasswordHash = memberPasswordHash;
      w.memberPasswordVersion = (w.memberPasswordVersion ?? 0) + 1;
    });
    return { ok: "Ortak üye şifresi belirlendi, ortak şifreyi kullanan üyelerin açık oturumları kapatıldı. Şifre bir daha gösterilmeyecek.", secret: password };
  });
}

/** Üyenin kişisel şifresini sıfırlar; üye tekrar takımın ortak üye şifresiyle giriş yapar. */
export async function resetSingleMemberPassword(_: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const id = str(fd, "id");
    const m = await mutateDb((db) => resetMemberPersonalPasswordIn(db, id));
    return `${m.fullName} için kişisel şifre sıfırlandı; artık takımın ortak üye şifresiyle giriş yapabilir.`;
  });
}

export async function deleteTeam(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = str(fd, "id");
  await mutateDb((db) => removeTeam(db, id));
  revalidateAll();
  redirect("/admin/takimlar");
}

export async function addMembersToTeam(_: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const teamId = str(fd, "teamId");
    const { rows, errors } = parseMembersJson(str(fd, "members"));
    if (errors.length) throw new UserError(`Üye listesinde hata var — ${errors.slice(0, 5).join(" · ")}`);
    if (!rows.length) throw new UserError("En az bir üye girin.");
    const { added, skipped } = await mutateDb((db) => addMembers(db, teamId, rows));
    const dup = skipped.length ? ` ${skipped.length} kişi zaten listede olduğu için atlandı: ${skipped.slice(0, 5).join(", ")}` : "";
    return `${added} üye eklendi.${dup}`;
  });
}

export async function updateMember(_: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const id = str(fd, "id");
    const data = memberFromForm(fd);
    await mutateDb((db) => updateMemberIn(db, id, data, undefined, ADMIN_ACTOR));
  });
}

export async function deleteMember(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = str(fd, "id");
  const teamId = await mutateDb((db) => {
    const wid = db.members.find((p) => p.id === id)?.teamId;
    removeMember(db, id);
    return wid;
  });
  revalidateAll();
  if (fd.get("redirect") === "1" && teamId) redirect(`/admin/takimlar/${encodeURIComponent(teamId)}/uyeler`);
}

export async function adminSaveSession(input: SaveSessionInput): Promise<FormState> {
  return run(async () => {
    await mutateDb((db) => saveSessionIn(db, input, "admin"));
    return "Haftalık rapor kaydedildi.";
  });
}

export async function adminDeleteSession(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = str(fd, "id");
  const teamId = str(fd, "teamId");
  await mutateDb((db) => {
    db.sessions = db.sessions.filter((s) => s.id !== id);
  });
  revalidateAll();
  redirect(`/admin/takimlar/${encodeURIComponent(teamId)}/yoklama`);
}

/* ------------------------------- Danışmanlar ------------------------------- */

/** Formdaki `teams` checkbox'larından takım id'lerini okur. */
const teamIdsFrom = (fd: FormData) => fd.getAll("teams").map((v) => String(v)).filter(Boolean).slice(0, 500);

export async function createAdvisor(_: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const data = advisorFromForm(fd);
    const password = passwordFrom(fd);
    const passwordHash = await bcrypt.hash(password, 12);
    const teamIds = teamIdsFrom(fd);
    await mutateDb((db) => {
      const a = createAdvisorIn(db, data, passwordHash);
      setAdvisorTeams(db, a.id, teamIds);
    });
    return {
      ok: `${data.fullName} eklendi. Danışman, adını seçip bu şifreyle /danisman adresinden giriş yapacak; şifre bir daha gösterilmeyecek.`,
      secret: password,
    };
  });
}

export async function updateAdvisor(_: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const id = str(fd, "id");
    const data = advisorFromForm(fd);
    await mutateDb((db) => updateAdvisorIn(db, id, data));
  });
}

export async function updateAdvisorTeams(_: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const id = str(fd, "id");
    const teamIds = teamIdsFrom(fd);
    await mutateDb((db) => setAdvisorTeams(db, id, teamIds));
    return "Takım ataması kaydedildi.";
  });
}

/** Yeni şifre belirler ve danışmanın tüm açık oturumlarını kapatır. */
export async function resetAdvisorPassword(_: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const id = str(fd, "id");
    const password = passwordFrom(fd);
    const passwordHash = await bcrypt.hash(password, 12);
    await mutateDb((db) => setAdvisorPassword(db, id, passwordHash));
    return { ok: "Yeni şifre belirlendi, danışmanın açık oturumları kapatıldı. Şifre bir daha gösterilmeyecek.", secret: password };
  });
}

export async function deleteAdvisor(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = str(fd, "id");
  await mutateDb((db) => removeAdvisor(db, id));
  revalidateAll();
  redirect("/admin/danismanlar");
}

/* -------------------------------- Görevler -------------------------------- */

/** `target` alanı: "all", "team:<id>" veya "member:<id>". */
function parseTarget(raw: string): TaskTarget {
  if (raw === "all") return { kind: "all" };
  const [kind, id] = raw.split(":");
  if (kind === "team" && id) return { kind: "team", teamId: id };
  if (kind === "member" && id) return { kind: "member", memberId: id };
  throw new UserError("Görevin atanacağı kişiyi veya takımı seçin.");
}

const taskFields = (fd: FormData) => ({
  title: str(fd, "title"),
  description: str(fd, "description"),
});

export async function assignTasks(_: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const target = parseTarget(str(fd, "target"));
    const input = taskFields(fd);
    const count = await mutateDb((db) => assignTasksIn(db, target, input, ADMIN_ACTOR));
    return `Görev ${count} üyeye atandı.`;
  });
}

export async function updateTask(_: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const id = str(fd, "id");
    const input = taskFields(fd);
    await mutateDb((db) => updateTaskIn(db, id, input, undefined, ADMIN_ACTOR));
  });
}

export async function deleteTask(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = str(fd, "id");
  await mutateDb((db) => removeTaskIn(db, id, ADMIN_ACTOR));
  revalidateAll();
}

export async function saveTaskReview(_: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const taskId = str(fd, "taskId");
    const comment = str(fd, "comment");
    const { created } = await mutateDb((db) => saveTaskReviewIn(db, { taskId, comment, actor: ADMIN_ACTOR }));
    return created ? "Değerlendirme yorumu kaydedildi." : "Değerlendirme yorumu güncellendi.";
  });
}

export async function deleteTaskReview(fd: FormData): Promise<void> {
  await requireAdmin();
  const taskId = str(fd, "taskId");
  await mutateDb((db) => deleteTaskReviewIn(db, { taskId, actor: ADMIN_ACTOR }));
  revalidateAll();
}

/* ------------------------------- Duyurular -------------------------------- */

const announcementFields = (fd: FormData) => ({
  title: str(fd, "title"),
  body: str(fd, "body"),
  pinned: fd.get("pinned") === "on",
});

export async function createAnnouncement(_: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const teamId = str(fd, "teamId");
    await mutateDb((db) => createAnnouncementIn(db, teamId, announcementFields(fd), ADMIN_ACTOR));
    return "Duyuru yayınlandı.";
  });
}

export async function updateAnnouncement(_: FormState, fd: FormData): Promise<FormState> {
  return run(async () => {
    const id = str(fd, "id");
    await mutateDb((db) => updateAnnouncementIn(db, id, announcementFields(fd), ADMIN_ACTOR));
    return "Duyuru güncellendi.";
  });
}

export async function deleteAnnouncement(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = str(fd, "id");
  await mutateDb((db) => removeAnnouncementIn(db, id, ADMIN_ACTOR));
  revalidateAll();
}

/* ---------------------------- Admin oturumları ---------------------------- */

export async function revokeAdminSession(fd: FormData): Promise<void> {
  const current = await requireAdmin();
  const id = str(fd, "id");
  const all = fd.get("all") === "1";
  await mutateAdminSessions((list) => {
    for (let i = list.length - 1; i >= 0; i--) {
      if (all ? list[i].id !== current : list[i].id === id) list.splice(i, 1);
    }
  });
  revalidatePath("/admin/oturumlar");
}
