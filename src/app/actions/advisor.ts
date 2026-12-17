"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdvisor } from "@/lib/auth";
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
  passwordFrom,
  removeAnnouncementIn,
  removeMember,
  removeTaskIn,
  resetMemberPersonalPasswordIn,
  saveSessionIn,
  saveTaskReviewIn,
  updateAnnouncementIn,
  updateMemberIn,
  updateTaskIn,
  UserError,
  type AuthorityActor,
  type SaveSessionInput,
} from "@/lib/mutations";
import { advisorLabel, type Advisor, type Database, type Team } from "@/lib/types";

/**
 * Danışmanın yetkileri: sorumlu olduğu (arşivlenmemiş) takımlarda üye, görev,
 * haftalık rapor ve kaptan/üye şifresi işlemleri. Takımı oluşturma, arşivleme,
 * silme ve takım bilgilerini düzenleme yalnızca admin'dedir.
 *
 * Takım/üye/görev id'leri istemciden gelir; bu yüzden her işlemde, güncel veri
 * üzerinde (mutateDb içinde) hedefin danışmanın kendi takımına ait olduğu
 * yeniden doğrulanır.
 */

type Session = { advisor: Advisor };

/** Danışman oturumu hâlâ geçerli mi ve takım bu danışmanın mı? Takımı döner. */
function ownTeam(db: Database, { advisor }: Session, teamId: string | undefined): Team {
  const a = db.advisors.find((x) => x.id === advisor.id);
  if (!a || a.passwordVersion !== advisor.passwordVersion) {
    throw new UserError("Oturumunuz geçersiz. Lütfen tekrar giriş yapın.");
  }
  const team = teamId ? db.teams.find((t) => t.id === teamId) : undefined;
  if (!team || team.advisorId !== a.id || team.archived) throw new UserError("Bu takımda işlem yetkiniz yok.");
  return team;
}

const log = (db: Database, { advisor }: Session, teamId: string, text: string) =>
  logActivity(db, { actor: "advisor", actorId: advisor.id, teamId, text });

const actorOf = (db: Database, { advisor }: Session): AuthorityActor => {
  const fresh = db.advisors.find((x) => x.id === advisor.id) ?? advisor;
  return { role: "advisor", id: fresh.id, name: advisorLabel(fresh) };
};

function revalidateAll() {
  revalidatePath("/danisman", "layout");
  revalidatePath("/admin", "layout");
  revalidatePath("/kaptan", "layout");
  revalidatePath("/uye", "layout");
}

async function run(fn: (s: Session) => Promise<FormState | string | void>): Promise<FormState> {
  const { advisor } = await requireAdvisor();
  try {
    const result = await fn({ advisor });
    revalidateAll();
    if (result && typeof result === "object") return result;
    return { ok: result || "Kaydedildi." };
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    console.error(err);
    return { error: "Beklenmeyen bir hata oluştu." };
  }
}

/** Form dışı (silme) işlemler: yetkisizse sessizce hiçbir şey yapmaz. */
async function runVoid<R>(fn: (s: Session) => Promise<R>): Promise<R | undefined> {
  const { advisor } = await requireAdvisor();
  try {
    return await fn({ advisor });
  } catch (err) {
    if (err instanceof UserError) return undefined;
    throw err;
  } finally {
    revalidateAll();
  }
}

const teamBase = (teamId: string) => `/danisman/takim/${encodeURIComponent(teamId)}`;

/* ---------------------------- Üyeler ---------------------------- */

export async function advisorAddMembers(_: FormState, fd: FormData): Promise<FormState> {
  return run(async (s) => {
    const teamId = str(fd, "teamId");
    const { rows, errors } = parseMembersJson(str(fd, "members"));
    if (errors.length) throw new UserError(`Üye listesinde hata var — ${errors.slice(0, 5).join(" · ")}`);
    if (!rows.length) throw new UserError("En az bir üye girin.");
    const { added, skipped } = await mutateDb((db) => {
      ownTeam(db, s, teamId);
      const r = addMembers(db, teamId, rows);
      if (r.added) log(db, s, teamId, `${r.added} üye ekledi`);
      return r;
    });
    const dup = skipped.length ? ` ${skipped.length} kişi zaten listede olduğu için atlandı: ${skipped.slice(0, 5).join(", ")}` : "";
    return `${added} üye eklendi.${dup}`;
  });
}

export async function advisorUpdateMember(_: FormState, fd: FormData): Promise<FormState> {
  return run(async (s) => {
    const id = str(fd, "id");
    const data = memberFromForm(fd);
    await mutateDb((db) => {
      const teamId = db.members.find((m) => m.id === id)?.teamId;
      ownTeam(db, s, teamId);
      updateMemberIn(db, id, data, teamId, actorOf(db, s));
      log(db, s, teamId!, `${data.fullName} bilgilerini güncelledi`);
    });
  });
}

export async function advisorDeleteMember(fd: FormData): Promise<void> {
  const id = str(fd, "id");
  const teamId = await runVoid((s) =>
    mutateDb((db) => {
      const m = db.members.find((x) => x.id === id);
      const team = ownTeam(db, s, m?.teamId);
      removeMember(db, id);
      log(db, s, team.id, `${m!.fullName} takımdan çıkarıldı`);
      return team.id;
    }),
  );
  if (fd.get("redirect") === "1" && teamId) redirect(`${teamBase(teamId)}/uyeler`);
}

/* ---------------------------- Görevler ---------------------------- */

export async function advisorAssignTasks(_: FormState, fd: FormData): Promise<FormState> {
  return run(async (s) => {
    const raw = str(fd, "target");
    const [kind, targetId] = raw.split(":");
    if (!targetId || (kind !== "team" && kind !== "member")) throw new UserError("Görevin atanacağı kişiyi veya takımı seçin.");
    const input = { title: str(fd, "title"), description: str(fd, "description") };
    const count = await mutateDb((db) => {
      const teamId = kind === "team" ? targetId : db.members.find((m) => m.id === targetId)?.teamId;
      ownTeam(db, s, teamId);
      const n = assignTasksIn(db, kind === "team" ? { kind: "team", teamId: teamId! } : { kind: "member", memberId: targetId }, input, actorOf(db, s));
      log(db, s, teamId!, `Görev atadı: “${input.title}” (${n} üye)`);
      return n;
    });
    return `Görev ${count} üyeye atandı.`;
  });
}

export async function advisorUpdateTask(_: FormState, fd: FormData): Promise<FormState> {
  return run(async (s) => {
    const id = str(fd, "id");
    const input = { title: str(fd, "title"), description: str(fd, "description") };
    await mutateDb((db) => {
      const team = ownTeam(db, s, db.tasks.find((t) => t.id === id)?.teamId);
      updateTaskIn(db, id, input, team.id, actorOf(db, s));
      log(db, s, team.id, `Görevi düzenledi: “${input.title}”`);
    });
  });
}

export async function advisorDeleteTask(fd: FormData): Promise<void> {
  const id = str(fd, "id");
  await runVoid((s) =>
    mutateDb((db) => {
      const task = db.tasks.find((t) => t.id === id);
      const team = ownTeam(db, s, task?.teamId);
      removeTaskIn(db, id, actorOf(db, s), team.id);
      log(db, s, team.id, `Görevi sildi: “${task!.title}”`);
    }),
  );
}

/** Danışmanın tamamlanmış göreve gizli değerlendirme yorumu eklemesi/güncellemesi (aktivite kaydı düşülmez). */
export async function advisorSaveTaskReview(_: FormState, fd: FormData): Promise<FormState> {
  return run(async (s) => {
    const taskId = str(fd, "taskId");
    const comment = str(fd, "comment");
    const { created } = await mutateDb((db) => {
      const task = db.tasks.find((t) => t.id === taskId);
      const team = ownTeam(db, s, task?.teamId);
      return saveTaskReviewIn(db, { taskId, comment, actor: actorOf(db, s), teamId: team.id });
    });
    return created ? "Değerlendirme yorumu kaydedildi." : "Değerlendirme yorumu güncellendi.";
  });
}

/** Danışmanın kendi yazdığı değerlendirme yorumunu silmesi (aktivite kaydı düşülmez). */
export async function advisorDeleteTaskReview(fd: FormData): Promise<void> {
  const taskId = str(fd, "taskId");
  await runVoid((s) =>
    mutateDb((db) => {
      const task = db.tasks.find((t) => t.id === taskId);
      const team = ownTeam(db, s, task?.teamId);
      deleteTaskReviewIn(db, { taskId, actor: actorOf(db, s), teamId: team.id });
    }),
  );
}

/* ---------------------------- Haftalık raporlar ---------------------------- */

export async function advisorSaveSession(input: SaveSessionInput): Promise<FormState> {
  return run(async (s) => {
    const teamId = typeof input?.teamId === "string" ? input.teamId : "";
    await mutateDb((db) => {
      ownTeam(db, s, teamId);
      const isNew = !input.sessionId;
      const id = saveSessionIn(
        db,
        {
          teamId,
          sessionId: typeof input.sessionId === "string" ? input.sessionId : undefined,
          week: input.week,
          date: input.date,
          topic: input.topic,
          attendance: input.attendance,
          notes: input.notes,
        },
        "advisor",
      );
      const week = db.sessions.find((x) => x.id === id)?.week;
      log(db, s, teamId, `${week}. hafta raporunu ${isNew ? "girdi" : "güncelledi"}`);
    });
    return "Haftalık rapor kaydedildi.";
  });
}

export async function advisorDeleteSession(fd: FormData): Promise<void> {
  const id = str(fd, "id");
  const teamId = await runVoid((s) =>
    mutateDb((db) => {
      const session = db.sessions.find((x) => x.id === id);
      const team = ownTeam(db, s, session?.teamId);
      db.sessions = db.sessions.filter((x) => x.id !== id);
      log(db, s, team.id, `${session!.week}. hafta raporunu sildi`);
      return team.id;
    }),
  );
  if (teamId) redirect(`${teamBase(teamId)}/yoklama`);
}

/* ---------------------------- Şifreler ---------------------------- */

/** Kaptan şifresini yeniler; kaptanın açık oturumları kapanır. */
export async function advisorResetCaptainPassword(_: FormState, fd: FormData): Promise<FormState> {
  return run(async (s) => {
    const teamId = str(fd, "id");
    const password = passwordFrom(fd);
    const passwordHash = await bcrypt.hash(password, 12);
    await mutateDb((db) => {
      const team = ownTeam(db, s, teamId);
      team.passwordHash = passwordHash;
      team.passwordVersion++;
      log(db, s, team.id, "Kaptan şifresini yeniledi");
    });
    return { ok: "Yeni kaptan şifresi belirlendi, kaptanın açık oturumları kapatıldı. Şifre bir daha gösterilmeyecek.", secret: password };
  });
}

/** Üye ortak şifresini yeniler; üyelerin açık oturumları kapanır. */
export async function advisorResetMemberPassword(_: FormState, fd: FormData): Promise<FormState> {
  return run(async (s) => {
    const teamId = str(fd, "id");
    const password = passwordFrom(fd);
    const hash = await bcrypt.hash(password, 12);
    await mutateDb((db) => {
      const team = ownTeam(db, s, teamId);
      team.memberPasswordHash = hash;
      team.memberPasswordVersion = (team.memberPasswordVersion ?? 0) + 1;
      log(db, s, team.id, "Üye şifresini yeniledi");
    });
    return { ok: "Ortak üye şifresi belirlendi, ortak şifreyi kullanan üyelerin açık oturumları kapatıldı. Şifre bir daha gösterilmeyecek.", secret: password };
  });
}

/** Üyenin kişisel şifresini sıfırlar; üye tekrar takımın ortak üye şifresiyle giriş yapar. */
export async function advisorResetSingleMemberPassword(_: FormState, fd: FormData): Promise<FormState> {
  return run(async (s) => {
    const id = str(fd, "id");
    const m = await mutateDb((db) => {
      const teamId = db.members.find((x) => x.id === id)?.teamId;
      const team = ownTeam(db, s, teamId);
      const member = resetMemberPersonalPasswordIn(db, id, team.id);
      log(db, s, team.id, `${member.fullName} şifresini ortak şifreye sıfırladı`);
      return member;
    });
    return `${m.fullName} için kişisel şifre sıfırlandı; artık takımın ortak üye şifresiyle giriş yapabilir.`;
  });
}

/* ------------------------------- Duyurular -------------------------------- */

const announcementFields = (fd: FormData) => ({
  title: str(fd, "title"),
  body: str(fd, "body"),
  pinned: fd.get("pinned") === "on",
});

export async function advisorCreateAnnouncement(_: FormState, fd: FormData): Promise<FormState> {
  return run(async (s) => {
    const teamId = str(fd, "teamId");
    const input = announcementFields(fd);
    await mutateDb((db) => {
      const team = ownTeam(db, s, teamId);
      const created = createAnnouncementIn(db, team.id, input, actorOf(db, s));
      log(db, s, team.id, `Duyuru yayınladı: “${created.title}”`);
    });
    return "Duyuru yayınlandı.";
  });
}

export async function advisorUpdateAnnouncement(_: FormState, fd: FormData): Promise<FormState> {
  return run(async (s) => {
    const id = str(fd, "id");
    const input = announcementFields(fd);
    await mutateDb((db) => {
      const existing = db.announcements.find((a) => a.id === id);
      const team = ownTeam(db, s, existing?.teamId);
      const updated = updateAnnouncementIn(db, id, input, actorOf(db, s), team.id);
      log(db, s, team.id, `Duyuruyu düzenledi: “${updated.title}”`);
    });
    return "Duyuru güncellendi.";
  });
}

export async function advisorDeleteAnnouncement(fd: FormData): Promise<void> {
  const id = str(fd, "id");
  await runVoid((s) =>
    mutateDb((db) => {
      const existing = db.announcements.find((a) => a.id === id);
      const team = ownTeam(db, s, existing?.teamId);
      const removed = removeAnnouncementIn(db, id, actorOf(db, s), team.id);
      if (removed) log(db, s, team.id, `Duyuruyu sildi: “${removed.title}”`);
    }),
  );
}
