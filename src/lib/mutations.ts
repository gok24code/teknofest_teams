import "server-only";
import { randomInt } from "crypto";
import { newId, now } from "./db";
import { str } from "./forms";
import {
  canManageAnnouncement,
  isUnit,
  reviewForViewer,
  TASK_STATUS_LABELS,
  taskStatus,
  type Activity,
  type Advisor,
  type Announcement,
  type AttendanceStatus,
  type Database,
  type Member,
  type MemberNotification,
  type MemberNotificationKind,
  type ReportAuthor,
  type ReviewViewer,
  type SaveSessionInput,
  type Task,
  type Team,
  type Unit,
} from "./types";

/** Üyeye yönelik değişiklikleri yapan yetkili bilgisi (bildirim ve gizli değerlendirmeler için). */
export interface AuthorityActor {
  role: ReportAuthor;
  /** Danışman için danışman id'si; admin ve kaptan için tanımsız. */
  id?: string;
  /** Görünen ad (ör. danışmanın unvanlı adı veya kaptan adı). */
  name?: string;
}

const viewerOf = (actor: AuthorityActor): ReviewViewer => {
  if (actor.role === "advisor") {
    if (!actor.id) throw new UserError("Danışman kimliği doğrulanamadı.");
    return { role: "advisor", advisorId: actor.id };
  }
  return { role: actor.role };
};

export type { SaveSessionInput };

export class UserError extends Error {}


/**
 * Bir haftanın raporunu (katılım + üye notları) oluşturur veya günceller.
 * `allowed` dışındaki durumlar yok sayılır; kaptan yalnızca Var/Yok girebilir,
 * yönetimin/danışmanın girdiği "İzinli" kayıtları kaptan düzenlemesinde korunur.
 */
export function saveSessionIn(
  db: Database,
  input: SaveSessionInput,
  by: ReportAuthor,
): string {
  const team = db.teams.find((w) => w.id === input.teamId);
  if (!team) throw new UserError("Takım bulunamadı.");
  if (typeof input.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(input.date) || Number.isNaN(Date.parse(input.date))) {
    throw new UserError("Geçerli bir tarih seçin.");
  }
  const week = Math.trunc(Number(input.week));
  if (!Number.isFinite(week) || week < 1 || week > 100) throw new UserError("Geçerli bir hafta numarası girin.");

  const existing = input.sessionId
    ? db.sessions.find((s) => s.id === input.sessionId && s.teamId === team.id)
    : undefined;
  if (input.sessionId && !existing) throw new UserError("Rapor bulunamadı.");
  if (db.sessions.some((s) => s.teamId === team.id && s.week === week && s.id !== existing?.id)) {
    throw new UserError(`${week}. haftanın raporu zaten girilmiş. Düzenlemek için o haftayı açın.`);
  }

  const allowed: AttendanceStatus[] = by === "captain" ? ["present", "absent"] : ["present", "absent", "excused"];
  const attendance: Record<string, AttendanceStatus> = {};
  for (const { id: sid } of db.members.filter((p) => p.teamId === team.id)) {
    const prev = existing?.attendance[sid];
    if (by === "captain" && prev === "excused") {
      attendance[sid] = prev;
      continue;
    }
    const status = typeof input.attendance === "object" && input.attendance ? input.attendance[sid] : undefined;
    if (status && allowed.includes(status)) attendance[sid] = status;
  }

  const notes: Record<string, string> = {};
  const memberIds = new Set(db.members.filter((p) => p.teamId === team.id).map((p) => p.id));
  if (input.notes && typeof input.notes === "object") {
    for (const [mid, raw] of Object.entries(input.notes)) {
      const note = typeof raw === "string" ? raw.trim() : "";
      if (note && memberIds.has(mid)) notes[mid] = note;
    }
  }

  const topic = String(input.topic ?? "").trim() || undefined;
  if (existing) {
    Object.assign(existing, { week, date: input.date, topic, attendance, notes, takenBy: by, updatedAt: now() });
    return existing.id;
  }
  const id = newId();
  db.sessions.push({ id, teamId: team.id, week, date: input.date, topic, attendance, notes, takenBy: by, updatedAt: now() });
  return id;
}

export interface MemberInput {
  fullName: string;
  studentNo?: string;
  email?: string;
  phone?: string;
  department?: string;
  unit?: string;
  duty?: string;
}

const clean = (v: string | undefined) => (v ?? "").trim() || undefined;

/** Üye alanlarını doğrular ve temizler. */
export type ValidMember = Omit<MemberInput, "unit" | "fullName"> & { fullName: string; unit: Unit };

export function validateMember(input: MemberInput): ValidMember {
  const fullName = (input.fullName ?? "").trim().replace(/\s+/g, " ");
  if (!fullName) throw new UserError("Ad soyad zorunludur.");
  const email = clean(input.email);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new UserError(`Geçersiz e-posta: ${email}`);
  const unit = input.unit && input.unit.trim() ? input.unit.trim() : "diger";
  if (!isUnit(unit)) throw new UserError(`Geçersiz birim: ${unit}`);
  return {
    fullName,
    studentNo: clean(input.studentNo),
    email,
    phone: clean(input.phone),
    department: clean(input.department),
    unit,
    duty: clean(input.duty),
  };
}

const sameName = (a: string, b: string) => normalizeName(a) === normalizeName(b);

/** Takımda aynı kişi zaten var mı? (öğrenci numarası, numara yoksa ad soyad) */
export function findDuplicate(db: Database, teamId: string, p: MemberInput, exceptId?: string) {
  return db.members.find(
    (x) =>
      x.teamId === teamId &&
      x.id !== exceptId &&
      (p.studentNo && x.studentNo ? x.studentNo === p.studentNo : sameName(x.fullName, p.fullName)),
  );
}

/**
 * Arşivlenmemiş (aktif) başka bir takımda aynı okul numarasına sahip üye varsa döner.
 * Üyeler takım seçmeden yalnızca okul numarasıyla giriş yaptığı için aktif takımlar
 * genelinde okul numarası benzersiz olmalıdır.
 */
export function findActiveStudentNoConflict(
  db: Database,
  studentNo: string | undefined,
  exceptMemberId?: string,
  exceptTeamId?: string,
): { member: Member; team: Team } | undefined {
  if (!studentNo) return undefined;
  const activeTeams = new Map(db.teams.filter((t) => !t.archived).map((t) => [t.id, t]));
  for (const m of db.members) {
    if (m.id === exceptMemberId) continue;
    if (exceptTeamId && m.teamId === exceptTeamId) continue;
    if (m.studentNo !== studentNo) continue;
    const team = activeTeams.get(m.teamId);
    if (team) return { member: m, team };
  }
  return undefined;
}

/** Aktif (arşivlenmemiş) takımlarda verilen okul numarasına sahip üye kayıtlarını döner. */
export function findActiveMembersByStudentNo(db: Database, studentNo: string): { member: Member; team: Team }[] {
  if (!studentNo) return [];
  const activeTeams = new Map(db.teams.filter((t) => !t.archived).map((t) => [t.id, t]));
  const matches: { member: Member; team: Team }[] = [];
  for (const member of db.members) {
    if (member.studentNo !== studentNo) continue;
    const team = activeTeams.get(member.teamId);
    if (team) matches.push({ member, team });
  }
  return matches;
}

/** Üye düzenleme formundaki alanları okuyup doğrular. */
export function memberFromForm(fd: FormData): ValidMember {
  return validateMember({
    fullName: str(fd, "fullName"),
    studentNo: str(fd, "studentNo"),
    email: str(fd, "email"),
    phone: str(fd, "phone"),
    department: str(fd, "department"),
    unit: str(fd, "unit"),
    duty: str(fd, "duty"),
  });
}

/** Üyenin bilgilerini günceller; `teamId` verilirse üye o takımda olmalıdır. */
export function updateMemberIn(db: Database, memberId: string, data: ValidMember, teamId?: string, actor?: AuthorityActor) {
  const p = db.members.find((x) => x.id === memberId && (!teamId || x.teamId === teamId));
  if (!p) throw new UserError("Üye bulunamadı.");
  if (findDuplicate(db, p.teamId, data, memberId)) throw new UserError("Bu takımda aynı kişi zaten kayıtlı.");
  const ownTeam = db.teams.find((t) => t.id === p.teamId);
  if (ownTeam && !ownTeam.archived && findActiveStudentNoConflict(db, data.studentNo, memberId)) {
    throw new UserError(`Bu okul numarası (${data.studentNo}) zaten başka bir aktif takımda kayıtlı.`);
  }
  const prevDuty = p.duty ?? "";
  Object.assign(p, { studentNo: undefined, email: undefined, phone: undefined, department: undefined, duty: undefined }, data);
  const nextDuty = p.duty ?? "";
  if (actor && prevDuty !== nextDuty) {
    const detail = !prevDuty
      ? `Yeni görev alanı: ${nextDuty}`
      : !nextDuty
        ? `Önceki görev alanı kaldırıldı: ${prevDuty}`
        : `Önceki: ${prevDuty}\nYeni: ${nextDuty}`;
    notifyMember(db, {
      memberId: p.id,
      teamId: p.teamId,
      kind: "duty_updated",
      actor,
      title: "Uygulama planındaki göreviniz güncellendi",
      detail,
    });
  }
}

/** Üyenin kişisel şifresini sıfırlayıp takımın ortak üye şifresine geri çeker; açık oturumlarını kapatır. */
export function resetMemberPersonalPasswordIn(db: Database, memberId: string, teamId?: string): Member {
  const p = db.members.find((x) => x.id === memberId && (!teamId || x.teamId === teamId));
  if (!p) throw new UserError("Üye bulunamadı.");
  const t = db.teams.find((x) => x.id === p.teamId);
  if (!t?.memberPasswordHash) {
    throw new UserError("Bu takım için henüz ortak üye şifresi belirlenmemiş. Önce takım şifrelerinden ortak üye şifresi belirleyin.");
  }
  if (!p.passwordHash) {
    throw new UserError("Bu üye zaten takımın ortak üye şifresini kullanıyor.");
  }
  p.passwordHash = undefined;
  p.passwordVersion = (p.passwordVersion ?? 0) + 1;
  return p;
}

/** Üyeleri takıma ekler; aynı takımda zaten varsa atlar, başka aktif takımda çakışan okul no varsa reddeder. */
export function addMembers(db: Database, teamId: string, rows: MemberInput[]) {
  const team = db.teams.find((w) => w.id === teamId);
  if (!team) throw new UserError("Takım bulunamadı.");
  const validated = rows.map((row) => validateMember(row));
  if (!team.archived) {
    for (const p of validated) {
      if (findDuplicate(db, teamId, p)) continue;
      if (findActiveStudentNoConflict(db, p.studentNo, undefined, teamId)) {
        throw new UserError(`${p.fullName} (${p.studentNo}) başka bir aktif takımda zaten kayıtlı.`);
      }
    }
  }
  let added = 0;
  const skipped: string[] = [];
  for (const p of validated) {
    if (findDuplicate(db, teamId, p)) {
      skipped.push(p.fullName);
      continue;
    }
    db.members.push({ id: newId(), teamId, ...p, createdAt: now() });
    added++;
  }
  return { added, skipped };
}

/** Bir takımı üyeleri ve raporlarıyla birlikte siler. */
export function removeTeam(db: Database, teamId: string) {
  db.teams = db.teams.filter((w) => w.id !== teamId);
  db.members = db.members.filter((p) => p.teamId !== teamId);
  db.sessions = db.sessions.filter((s) => s.teamId !== teamId);
  db.tasks = db.tasks.filter((t) => t.teamId !== teamId);
  db.notifications = db.notifications.filter((n) => n.teamId !== teamId);
  db.announcements = db.announcements.filter((a) => a.teamId !== teamId);
}

/** Üyeyi ve rapor kayıtlarını siler. */
export function removeMember(db: Database, memberId: string) {
  const p = db.members.find((x) => x.id === memberId);
  if (!p) return;
  db.members = db.members.filter((x) => x.id !== memberId);
  db.tasks = db.tasks.filter((t) => t.memberId !== memberId);
  db.notifications = db.notifications.filter((n) => n.memberId !== memberId);
  for (const s of db.sessions) {
    if (s.teamId !== p.teamId) continue;
    delete s.attendance[memberId];
    if (s.notes) delete s.notes[memberId];
  }
}

/**
 * Formdaki üye tablosundan gelen JSON'u doğrular. Hatalı satırlar
 * satır numarasıyla bildirilir; tamamen boş satırlar yok sayılır.
 */
export function parseMembersJson(json: string): { rows: ValidMember[]; errors: string[] } {
  let data: unknown;
  try {
    data = JSON.parse(json || "[]");
  } catch {
    return { rows: [], errors: ["Üye listesi okunamadı."] };
  }
  if (!Array.isArray(data)) return { rows: [], errors: ["Üye listesi okunamadı."] };

  const rows: ValidMember[] = [];
  const errors: string[] = [];
  data.slice(0, 2000).forEach((item, i) => {
    const r = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    const val = (k: string) => (typeof r[k] === "string" ? (r[k] as string) : "");
    const input = { fullName: val("fullName"), studentNo: val("studentNo"), email: val("email"), phone: val("phone"), department: val("department"), unit: val("unit"), duty: val("duty") };
    if (Object.values(input).every((v) => !v.trim())) return;
    try {
      rows.push(validateMember(input));
    } catch (err) {
      errors.push(`${i + 1}. satır: ${err instanceof Error ? err.message : "geçersiz"}`);
    }
  });
  return { rows, errors };
}

/** Giriş için takım adını karşılaştırılabilir hale getirir (büyük/küçük harf, Türkçe karakter, boşluk). */
export function normalizeName(name: string): string {
  return name
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Karıştırılması kolay karakterler (0/O, 1/l/I) olmadan rastgele şifre üretir. */
export function generatePassword(length = 10): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < length; i++) out += alphabet[randomInt(alphabet.length)];
  return out;
}

/** Formdan gelen şifreyi alır; boşsa güçlü bir şifre üretir. */
export function passwordFrom(fd: FormData, field = "password"): string {
  const custom = str(fd, field);
  if (!custom) return generatePassword();
  if (custom.length < 8) throw new UserError("Şifre en az 8 karakter olmalı (boş bırakırsanız otomatik üretilir).");
  return custom;
}

/* ------------------------------------------------------------------ */
/* Görevler                                                            */
/* ------------------------------------------------------------------ */

export interface TaskInput {
  title: string;
  description?: string;
}

export type TaskTarget = { kind: "member"; memberId: string } | { kind: "team"; teamId: string } | { kind: "all" };

function validateTask(input: TaskInput): { title: string; description?: string } {
  const title = String(input.title ?? "").trim();
  const description = String(input.description ?? "").trim();
  if (!title) throw new UserError("Görev başlığı gerekli.");
  return { title, description: description || undefined };
}

/** Hedef kapsamdaki (arşivlenmemiş takımlardaki) üyelere birer görev atar; atanan sayısını döner. */
export function assignTasksIn(db: Database, target: TaskTarget, input: TaskInput, actor?: AuthorityActor): number {
  const v = validateTask(input);
  const activeTeams = new Set(db.teams.filter((t) => !t.archived).map((t) => t.id));
  let members = db.members.filter((m) => activeTeams.has(m.teamId));
  if (target.kind === "member") {
    members = members.filter((m) => m.id === target.memberId);
  } else if (target.kind === "team") {
    members = members.filter((m) => m.teamId === target.teamId);
  }
  if (members.length === 0) throw new UserError("Görev atanacak üye bulunamadı.");
  const t = now();
  for (const m of members) {
    const taskId = newId();
    db.tasks.push({ id: taskId, teamId: m.teamId, memberId: m.id, ...v, assignedAt: t, progress: 0, done: false, updatedAt: t });
    if (actor) {
      notifyMember(db, {
        memberId: m.id,
        teamId: m.teamId,
        taskId,
        kind: "task_assigned",
        actor,
        title: `Yeni görev atandı: “${v.title}”`,
        detail: v.description,
      });
    }
  }
  return members.length;
}

/** Görevin başlık ve açıklamasını günceller; `teamId` verilirse görev o takımda olmalıdır. */
export function updateTaskIn(db: Database, taskId: string, input: TaskInput, teamId?: string, actor?: AuthorityActor) {
  const task = db.tasks.find((x) => x.id === taskId && (!teamId || x.teamId === teamId));
  if (!task) throw new UserError("Görev bulunamadı.");
  const prevTitle = task.title;
  const prevDesc = task.description ?? "";
  const v = validateTask(input);
  Object.assign(task, v, { updatedAt: now() });
  const nextDesc = task.description ?? "";
  if (actor && (prevTitle !== task.title || prevDesc !== nextDesc)) {
    const parts: string[] = [];
    if (prevTitle !== task.title) parts.push(`Başlık değişti: “${prevTitle}” → “${task.title}”`);
    if (prevDesc !== nextDesc) {
      if (!prevDesc) parts.push(`Açıklama eklendi: ${nextDesc}`);
      else if (!nextDesc) parts.push("Açıklama kaldırıldı.");
      else parts.push(`Açıklama güncellendi: ${nextDesc}`);
    }
    notifyMember(db, {
      memberId: task.memberId,
      teamId: task.teamId,
      taskId: task.id,
      kind: "task_updated",
      actor,
      title: `Görev güncellendi: “${task.title}”`,
      detail: parts.join("\n"),
    });
  }
}

export function removeTaskIn(db: Database, taskId: string, actor?: AuthorityActor, teamId?: string) {
  const task = db.tasks.find((x) => x.id === taskId && (!teamId || x.teamId === teamId));
  if (!task) return;
  db.tasks = db.tasks.filter((x) => x.id !== task.id);
  if (actor) {
    const st = taskStatus(task);
    const statusText = st === "progress" ? `${TASK_STATUS_LABELS[st]} (%${task.progress})` : TASK_STATUS_LABELS[st];
    notifyMember(db, {
      memberId: task.memberId,
      teamId: task.teamId,
      kind: "task_deleted",
      actor,
      title: `Görev kaldırıldı: “${task.title}”`,
      detail: `Önceki durum: ${statusText}`,
    });
  }
}

/**
 * Tamamlanmış bir görev için yetkilinin değerlendirme yorumunu ekler veya günceller.
 * Her yetkili rol (danışman için kendi hesabı) görev başına en fazla 1 yorum tutar.
 * Aktivite akışına (`db.activity`) kayıt düşülmez; yalnızca üyeye bildirim gider.
 * (Danışman ve yönetim, kaptanın yorumunu salt okunur olarak görüntüleyebilir.)
 */
export function saveTaskReviewIn(
  db: Database,
  input: { taskId: string; comment: string; actor: AuthorityActor; teamId?: string },
): { created: boolean } {
  const task = db.tasks.find((x) => x.id === input.taskId && (!input.teamId || x.teamId === input.teamId));
  if (!task) throw new UserError("Görev bulunamadı.");
  if (!task.done) throw new UserError("Yalnızca tamamlanmış görevlere değerlendirme yorumu yazılabilir.");
  const comment = String(input.comment ?? "").trim();
  if (!comment) throw new UserError("Değerlendirme yorumu boş olamaz.");

  const viewer = viewerOf(input.actor);
  const existing = reviewForViewer(task, viewer);
  const t = now();

  if (existing) {
    const changed = existing.comment !== comment;
    existing.comment = comment;
    existing.authorName = input.actor.name;
    existing.updatedAt = t;
    if (changed) {
      notifyMember(db, {
        memberId: task.memberId,
        teamId: task.teamId,
        taskId: task.id,
        kind: "review_updated",
        actor: input.actor,
        title: `Değerlendirme yorumu güncellendi: “${task.title}”`,
        detail: comment,
      });
    }
    return { created: false };
  }

  task.reviews ??= [];
  task.reviews.push({
    id: newId(),
    authorRole: input.actor.role,
    authorId: input.actor.role === "advisor" ? input.actor.id : undefined,
    authorName: input.actor.name,
    comment,
    createdAt: t,
    updatedAt: t,
  });
  notifyMember(db, {
    memberId: task.memberId,
    teamId: task.teamId,
    taskId: task.id,
    kind: "review_added",
    actor: input.actor,
    title: `Tamamlanan görev değerlendirildi: “${task.title}”`,
    detail: comment,
  });
  return { created: true };
}

/** Yetkilinin kendi yazdığı değerlendirme yorumunu siler. Aktivite akışına kayıt düşülmez. */
export function deleteTaskReviewIn(
  db: Database,
  input: { taskId: string; actor: AuthorityActor; teamId?: string },
): boolean {
  const task = db.tasks.find((x) => x.id === input.taskId && (!input.teamId || x.teamId === input.teamId));
  if (!task || !task.reviews?.length) return false;
  const viewer = viewerOf(input.actor);
  const existing = reviewForViewer(task, viewer);
  if (!existing) return false;
  task.reviews = task.reviews.filter((r) => r.id !== existing.id);
  notifyMember(db, {
    memberId: task.memberId,
    teamId: task.teamId,
    taskId: task.id,
    kind: "review_deleted",
    actor: input.actor,
    title: `Değerlendirme yorumu kaldırıldı: “${task.title}”`,
  });
  return true;
}

/** Üyenin kendi görevine ilişkin bildirimi: yüzde, tamamlandı bilgisi ve not. */
export function reportTaskIn(
  db: Database,
  memberId: string,
  input: { taskId: string; progress: number; done: boolean; note?: string },
): Task {
  const task = db.tasks.find((x) => x.id === input.taskId && x.memberId === memberId);
  if (!task) throw new UserError("Görev bulunamadı.");
  const raw = Math.round(Number(input.progress));
  if (!Number.isFinite(raw)) throw new UserError("Geçerli bir yüzde girin.");
  const note = String(input.note ?? "").trim();
  let progress = Math.min(100, Math.max(0, raw));
  const done = input.done === true || progress === 100;
  if (done) progress = 100;
  const t = now();
  task.progress = progress;
  if (done && !task.done) task.completedAt = t;
  if (!done) task.completedAt = undefined;
  task.done = done;
  task.completionNote = note || undefined;
  task.updatedAt = t;
  return task;
}

/* ------------------------------------------------------------------ */
/* Danışmanlar                                                         */
/* ------------------------------------------------------------------ */

export interface AdvisorInput {
  fullName: string;
  title?: string;
  email?: string;
  phone?: string;
}

export function validateAdvisor(input: AdvisorInput): AdvisorInput {
  const fullName = (input.fullName ?? "").trim().replace(/\s+/g, " ");
  if (!fullName) throw new UserError("Danışman adı zorunludur.");
  const email = clean(input.email);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new UserError(`Geçersiz e-posta: ${email}`);
  return { fullName, title: clean(input.title), email, phone: clean(input.phone) };
}

/** Danışman formundaki alanları okuyup doğrular. */
export function advisorFromForm(fd: FormData): AdvisorInput {
  return validateAdvisor({
    fullName: str(fd, "fullName"),
    title: str(fd, "advisorTitle"),
    email: str(fd, "email"),
    phone: str(fd, "phone"),
  });
}

/** Girişte danışmanlar adla seçildiğinden aynı adlı iki danışman olmasın. */
function assertUniqueAdvisor(db: Database, fullName: string, exceptId?: string) {
  const n = normalizeName(fullName);
  if (db.advisors.some((a) => a.id !== exceptId && normalizeName(a.fullName) === n)) {
    throw new UserError("Bu adla kayıtlı bir danışman zaten var.");
  }
}

export function createAdvisorIn(db: Database, data: AdvisorInput, passwordHash: string): Advisor {
  assertUniqueAdvisor(db, data.fullName);
  const advisor: Advisor = { id: newId(), ...data, passwordHash, passwordVersion: 1, createdAt: now() };
  db.advisors.push(advisor);
  return advisor;
}

export function updateAdvisorIn(db: Database, advisorId: string, data: AdvisorInput) {
  const a = db.advisors.find((x) => x.id === advisorId);
  if (!a) throw new UserError("Danışman bulunamadı.");
  assertUniqueAdvisor(db, data.fullName, advisorId);
  Object.assign(a, { title: undefined, email: undefined, phone: undefined }, data);
}

/** Danışmanın sorumlu olduğu takımları `teamIds` olarak belirler (diğer takımlardan çıkarır). */
export function setAdvisorTeams(db: Database, advisorId: string, teamIds: string[]) {
  if (!db.advisors.some((a) => a.id === advisorId)) throw new UserError("Danışman bulunamadı.");
  const wanted = new Set(teamIds);
  for (const t of db.teams) {
    if (wanted.has(t.id)) t.advisorId = advisorId;
    else if (t.advisorId === advisorId) t.advisorId = undefined;
  }
}

/** Takımın danışmanını belirler; boş id danışmanı kaldırır. */
export function setTeamAdvisor(db: Database, teamId: string, advisorId: string | undefined) {
  const t = db.teams.find((x) => x.id === teamId);
  if (!t) throw new UserError("Takım bulunamadı.");
  if (advisorId && !db.advisors.some((a) => a.id === advisorId)) throw new UserError("Danışman bulunamadı.");
  t.advisorId = advisorId || undefined;
}

export function setAdvisorPassword(db: Database, advisorId: string, passwordHash: string) {
  const a = db.advisors.find((x) => x.id === advisorId);
  if (!a) throw new UserError("Danışman bulunamadı.");
  a.passwordHash = passwordHash;
  a.passwordVersion++;
}

/** Danışmanı siler; takımları danışmansız kalır (takım verisi silinmez). */
export function removeAdvisor(db: Database, advisorId: string) {
  db.advisors = db.advisors.filter((a) => a.id !== advisorId);
  for (const t of db.teams) if (t.advisorId === advisorId) t.advisorId = undefined;
}

/* ------------------------------------------------------------------ */
/* Aktivite kaydı                                                      */
/* ------------------------------------------------------------------ */

const MAX_ACTIVITY = 1000;

/**
 * Değişikliği aktivite kaydına ekler. Aynı `mutateDb` çağrısı içinde
 * kullanılır; yeniden denemede taze veriye eklendiği için tekrar çalışması güvenlidir.
 */
export function logActivity(db: Database, entry: Omit<Activity, "id" | "at">) {
  const at = now();
  db.activity.push({ id: newId(), at, ...entry, text: entry.text });
  if (db.activity.length > MAX_ACTIVITY) db.activity.splice(0, db.activity.length - MAX_ACTIVITY);
  if (entry.actor === "advisor" && entry.actorId) {
    const a = db.advisors.find((x) => x.id === entry.actorId);
    if (a) a.lastActiveAt = at;
  }
}

/* ------------------------------------------------------------------ */
/* Üye bildirimleri / denetim kayıtları                                */
/* ------------------------------------------------------------------ */

const MAX_NOTIFICATIONS_PER_MEMBER = 100;

/**
 * Üyenin kişisel bildirim/denetim paneline kayıt ekler.
 * Yalnızca ilgili üyeye görünür; başka rollerin gizli yorumları buradan diğer yetkililere sızmaz.
 */
export function notifyMember(
  db: Database,
  entry: {
    memberId: string;
    teamId: string;
    taskId?: string;
    announcementId?: string;
    kind: MemberNotificationKind;
    actor: AuthorityActor;
    title: string;
    detail?: string;
  },
) {
  const item: MemberNotification = {
    id: newId(),
    memberId: entry.memberId,
    teamId: entry.teamId,
    taskId: entry.taskId,
    announcementId: entry.announcementId,
    kind: entry.kind,
    actorRole: entry.actor.role,
    actorId: entry.actor.role === "advisor" ? entry.actor.id : undefined,
    actorName: entry.actor.name,
    title: entry.title,
    detail: entry.detail || undefined,
    at: now(),
  };
  db.notifications.push(item);

  // Üye başına en yeni 100 bildirimi tut; eski kayıtları kırp.
  const memberIds = db.notifications
    .map((n, idx) => ({ n, idx }))
    .filter(({ n }) => n.memberId === entry.memberId);
  if (memberIds.length > MAX_NOTIFICATIONS_PER_MEMBER) {
    const dropCount = memberIds.length - MAX_NOTIFICATIONS_PER_MEMBER;
    const dropSet = new Set(memberIds.slice(0, dropCount).map(({ n }) => n.id));
    db.notifications = db.notifications.filter((n) => !dropSet.has(n.id));
  }
}

/** Bildirim okunduğunda üyenin bildirim listesinden silinir. */
export function markNotificationReadIn(db: Database, memberId: string, notificationId: string) {
  db.notifications = db.notifications.filter((x) => !(x.id === notificationId && x.memberId === memberId));
}

/** Üyenin tüm bildirimlerini okundu sayarak siler. */
export function markAllNotificationsReadIn(db: Database, memberId: string) {
  db.notifications = db.notifications.filter((x) => x.memberId !== memberId);
}

/* ------------------------------------------------------------------ */
/* Takım genel duyuruları                                              */
/* ------------------------------------------------------------------ */

export interface AnnouncementInput {
  title: string;
  body: string;
  pinned?: boolean;
}

function validateAnnouncement(input: AnnouncementInput): { title: string; body: string; pinned: boolean } {
  const title = String(input.title ?? "").trim();
  const body = String(input.body ?? "").trim();
  if (!title) throw new UserError("Duyuru başlığı gerekli.");
  if (title.length > 200) throw new UserError("Duyuru başlığı en fazla 200 karakter olabilir.");
  if (!body) throw new UserError("Duyuru içeriği gerekli.");
  if (body.length > 5000) throw new UserError("Duyuru içeriği en fazla 5000 karakter olabilir.");
  return { title, body, pinned: Boolean(input.pinned) };
}

/** Takıma yeni bir genel duyuru ekler ve takımın aktif üyelerine bildirim gönderir. */
export function createAnnouncementIn(
  db: Database,
  teamId: string,
  input: AnnouncementInput,
  actor: AuthorityActor,
): Announcement {
  const team = db.teams.find((t) => t.id === teamId);
  if (!team) throw new UserError("Takım bulunamadı.");
  const v = validateAnnouncement(input);
  const t = now();
  const item: Announcement = {
    id: newId(),
    teamId: team.id,
    title: v.title,
    body: v.body,
    authorRole: actor.role,
    authorId: actor.role === "advisor" ? actor.id : undefined,
    authorName: actor.name,
    pinned: v.pinned || undefined,
    createdAt: t,
    updatedAt: t,
  };
  db.announcements.push(item);

  if (!team.archived) {
    const preview = v.body.length > 240 ? `${v.body.slice(0, 240)}…` : v.body;
    for (const m of db.members) {
      if (m.teamId !== team.id) continue;
      notifyMember(db, {
        memberId: m.id,
        teamId: team.id,
        announcementId: item.id,
        kind: "announcement_added",
        actor,
        title: `Yeni duyuru: “${v.title}”`,
        detail: preview,
      });
    }
  }
  return item;
}

/** Mevcut duyuruyu günceller; yetki hiyerarşisini ve (verilirse) takım eşleşmesini doğrular. */
export function updateAnnouncementIn(
  db: Database,
  announcementId: string,
  input: AnnouncementInput,
  actor: AuthorityActor,
  teamId?: string,
): Announcement {
  const item = db.announcements.find((a) => a.id === announcementId && (!teamId || a.teamId === teamId));
  if (!item) throw new UserError("Duyuru bulunamadı.");
  if (!canManageAnnouncement(item, viewerOf(actor))) {
    throw new UserError("Bu duyuruyu düzenleme yetkiniz yok.");
  }
  const v = validateAnnouncement(input);
  item.title = v.title;
  item.body = v.body;
  item.pinned = v.pinned || undefined;
  item.updatedAt = now();
  return item;
}

/** Mevcut duyuruyu ve ilgili okunmamış duyuru bildirimlerini siler. */
export function removeAnnouncementIn(
  db: Database,
  announcementId: string,
  actor: AuthorityActor,
  teamId?: string,
): Announcement | undefined {
  const item = db.announcements.find((a) => a.id === announcementId && (!teamId || a.teamId === teamId));
  if (!item) return undefined;
  if (!canManageAnnouncement(item, viewerOf(actor))) {
    throw new UserError("Bu duyuruyu silme yetkiniz yok.");
  }
  db.announcements = db.announcements.filter((a) => a.id !== item.id);
  db.notifications = db.notifications.filter((n) => n.announcementId !== item.id);
  return item;
}
