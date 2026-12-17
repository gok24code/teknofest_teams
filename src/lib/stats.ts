import { UNIT_LABELS, type Announcement, type Database, type Member, type MemberNotification, type Session, type Task, type Team, type Unit } from "./types";

export interface MemberStats {
  present: number;
  absent: number;
  excused: number;
  /** Üyenin raporda işaretlendiği hafta sayısı. */
  total: number;
  rate: number; // 0-1 arası katılım oranı (mazeretli hariç)
}

export function sessionsOf(db: Database, teamId: string): Session[] {
  return db.sessions
    .filter((s) => s.teamId === teamId)
    .sort((a, b) => a.week - b.week);
}

export function memberStats(sessions: Session[], memberId: string): MemberStats {
  let present = 0;
  let absent = 0;
  let excused = 0;
  for (const s of sessions) {
    const status = s.attendance[memberId];
    if (status === "present") present++;
    else if (status === "absent") absent++;
    else if (status === "excused") excused++;
  }
  const counted = present + absent;
  return { present, absent, excused, total: present + absent + excused, rate: counted ? present / counted : 1 };
}

export interface TeamStats {
  sessionCount: number;
  memberCount: number;
  totalAbsences: number;
  rate: number;
  overLimit: number;
}

export function teamStats(db: Database, w: Team): TeamStats {
  const sessions = sessionsOf(db, w.id);
  let present = 0;
  let absent = 0;
  let overLimit = 0;
  const members = membersOf(db, w.id);
  for (const p of members) {
    const st = memberStats(sessions, p.id);
    present += st.present;
    absent += st.absent;
    if (st.absent > w.absenceLimit) overLimit++;
  }
  const counted = present + absent;
  return {
    sessionCount: sessions.length,
    memberCount: members.length,
    totalAbsences: absent,
    rate: counted ? present / counted : 1,
    overLimit,
  };
}

export const pct = (rate: number) => `%${Math.round(rate * 100)}`;

export function formatDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}.${m}.${y}`;
}

/** ISO zamanını İstanbul saatine göre "gg.aa.yyyy ss:dd" biçiminde gösterir. */
export function formatDateTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return formatDate(iso);
  return dt.toLocaleString("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** ISO zamanından bu yana geçen tam gün sayısı. */
export const daysSince = (iso: string) => Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 86_400_000));

/** "bugün", "dün", "5 gün önce", "3 hafta önce" gibi kısa göreli zaman; boşsa "hiç". */
export function timeAgo(iso: string | undefined): string {
  if (!iso) return "hiç";
  const d = daysSince(iso);
  if (d === 0) return "bugün";
  if (d === 1) return "dün";
  if (d < 14) return `${d} gün önce`;
  if (d < 60) return `${Math.floor(d / 7)} hafta önce`;
  return formatDate(iso);
}

/** İstanbul saatine göre bugünün tarihi (YYYY-MM-DD). */
export const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });

/** Takımda raporu girilmemiş ilk sonraki hafta. */
export const nextWeek = (sessions: Session[]) => sessions.reduce((m, s) => Math.max(m, s.week), 0) + 1;

/** Takımın üyelerini ada göre sıralı döner. */
export function membersOf(db: Database, teamId: string): Member[] {
  return db.members
    .filter((p) => p.teamId === teamId)
    .sort((a, b) => a.fullName.localeCompare(b.fullName, "tr"));
}

/** AttendanceTaker satırı: üyenin bilgileri ve verilen haftalar dışındaki devamsızlığı. */
export const attendanceStudent = (m: Member, sessions: Session[]) => ({
  id: m.id,
  studentNo: m.studentNo,
  fullName: m.fullName,
  absences: memberStats(sessions, m.id).absent,
  unit: UNIT_LABELS[m.unit],
  duty: m.duty,
});

export interface UnitGroup {
  unit: Unit;
  label: string;
  members: Member[];
}

/** Takımın üyelerini birimlere göre gruplar (boş birimler atlanır). */
export function unitGroups(members: Member[]): UnitGroup[] {
  const order = Object.keys(UNIT_LABELS) as Unit[];
  return order
    .map((unit) => ({ unit, label: UNIT_LABELS[unit], members: members.filter((m) => m.unit === unit) }))
    .filter((g) => g.members.length > 0);
}

export interface TaskSummary {
  total: number;
  pending: number;
  inProgress: number;
  done: number;
  /** Ortalama tamamlanma (0-1); görev yoksa 0. */
  progress: number;
}

export function taskSummary(tasks: Task[]): TaskSummary {
  let done = 0;
  let inProgress = 0;
  let sum = 0;
  for (const t of tasks) {
    sum += t.progress;
    if (t.done) done++;
    else if (t.progress > 0) inProgress++;
  }
  return {
    total: tasks.length,
    pending: tasks.length - done - inProgress,
    inProgress,
    done,
    progress: tasks.length ? sum / tasks.length / 100 : 0,
  };
}

/** Görevleri sıralar: önce tamamlanmayanlar (en yeni üstte), sonra tamamlananlar (en son tamamlanan üstte). */
export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) =>
    a.done !== b.done
      ? Number(a.done) - Number(b.done)
      : a.done
        ? (b.completedAt ?? "").localeCompare(a.completedAt ?? "")
        : b.assignedAt.localeCompare(a.assignedAt),
  );
}

export const tasksOfMember = (db: Database, memberId: string): Task[] =>
  sortTasks(db.tasks.filter((t) => t.memberId === memberId));

export const tasksOfTeam = (db: Database, teamId: string): Task[] =>
  sortTasks(db.tasks.filter((t) => t.teamId === teamId));

export interface TaskGroup {
  /** Aynı başlık ve açıklamadaki görevler için kararlı anahtar. */
  key: string;
  title: string;
  description?: string;
  /** Gruptaki en yeni atama tarihi. */
  assignedAt: string;
  /** Tüm üyeler tamamladıysa en son tamamlanma tarihi. */
  completedAt?: string;
  /** Gruptaki bireysel görev kayıtları. */
  tasks: Task[];
  /** Gruptaki tüm görevler tamamlandı mı? */
  allDone: boolean;
  /** Tamamlanan üye sayısı. */
  doneCount: number;
  /** Ortalama tamamlanma yüzdesi (0-100). */
  avgProgress: number;
}

/** Aynı başlık ve açıklamaya sahip görevleri eşlemek için anahtar üretir. */
export const taskGroupKey = (t: Pick<Task, "title" | "description">) =>
  `${t.title.trim()}\0${(t.description ?? "").trim()}`;

/** Aynı isim ve açıklamadaki görevleri tek grupta toplar (sıralamayı korur). */
export function groupTasks(tasks: Task[]): TaskGroup[] {
  const map = new Map<string, Task[]>();
  for (const t of tasks) {
    const key = taskGroupKey(t);
    const list = map.get(key);
    if (list) list.push(t);
    else map.set(key, [t]);
  }
  const groups: TaskGroup[] = [];
  for (const [key, list] of map) {
    const first = list[0];
    let doneCount = 0;
    let sum = 0;
    let assignedAt = first.assignedAt;
    let completedAt: string | undefined;
    for (const t of list) {
      sum += t.progress;
      if (t.done) {
        doneCount++;
        if (t.completedAt && (!completedAt || t.completedAt > completedAt)) completedAt = t.completedAt;
      }
      if (t.assignedAt > assignedAt) assignedAt = t.assignedAt;
    }
    const allDone = doneCount === list.length;
    groups.push({
      key,
      title: first.title.trim(),
      description: first.description?.trim() || undefined,
      assignedAt,
      completedAt: allDone ? completedAt : undefined,
      tasks: list,
      allDone,
      doneCount,
      avgProgress: Math.round(sum / list.length),
    });
  }
  return groups;
}

/** Üyenin bildirimlerini en yeniden en eskiye sıralı döner. */
export const notificationsOfMember = (db: Database, memberId: string): MemberNotification[] =>
  db.notifications
    .filter((n) => n.memberId === memberId)
    .sort((a, b) => b.at.localeCompare(a.at));

export const unreadNotificationCount = (db: Database, memberId: string): number =>
  db.notifications.filter((n) => n.memberId === memberId && !n.readAt).length;

/** Takımın genel duyurularını sıralar: önce sabitlenenler, sonra en yeniden en eskiye. */
export const announcementsOfTeam = (db: Database, teamId: string): Announcement[] =>
  db.announcements
    .filter((a) => a.teamId === teamId)
    .sort((a, b) =>
      Boolean(b.pinned) !== Boolean(a.pinned)
        ? Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))
        : b.createdAt.localeCompare(a.createdAt),
    );

/* ------------------------------------------------------------------ */
/* Takım sağlığı ve danışman durumu                                    */
/* ------------------------------------------------------------------ */

/** Bu kadar günden uzun süredir rapor girilmediyse takım "dikkat" durumuna geçer. */
export const REPORT_STALE_DAYS = 10;

export interface TeamHealth {
  team: Team;
  stats: TeamStats;
  tasks: TaskSummary;
  lastReportAt?: string;
  /** Hiç rapor yok veya son rapor eski. */
  stale: boolean;
  /** Kısa uyarı metinleri (boşsa takım yolunda). */
  alerts: string[];
}

export function teamHealth(db: Database, team: Team): TeamHealth {
  const stats = teamStats(db, team);
  const tasks = taskSummary(tasksOfTeam(db, team.id));
  const lastReportAt = sessionsOf(db, team.id).reduce<string | undefined>((m, s) => (!m || s.updatedAt > m ? s.updatedAt : m), undefined);
  const stale = !lastReportAt || daysSince(lastReportAt) > REPORT_STALE_DAYS;
  const alerts: string[] = [];
  if (stats.memberCount === 0) alerts.push("üye yok");
  if (!lastReportAt) alerts.push("rapor girilmedi");
  else if (stale) alerts.push(`${daysSince(lastReportAt)} gündür rapor yok`);
  if (stats.overLimit) alerts.push(`${stats.overLimit} üye sınırı aştı`);
  return { team, stats, tasks, lastReportAt, stale, alerts };
}

export interface AdvisorStatus {
  teams: TeamHealth[];
  memberCount: number;
  openTasks: number;
  overLimit: number;
  /** Raporu gecikmiş/hiç girilmemiş takım sayısı. */
  staleTeams: number;
  /** Rapor girilmiş takımların ortalama katılımı; hiç yoksa undefined. */
  rate?: number;
  /** Uyarısı olan takım var mı? */
  needsAttention: boolean;
}

/** Danışmanın aktif takımlarının özeti (admin genel bakışında). */
export function advisorStatus(db: Database, advisorId: string): AdvisorStatus {
  const teams = db.teams
    .filter((t) => t.advisorId === advisorId && !t.archived)
    .sort((a, b) => a.title.localeCompare(b.title, "tr"))
    .map((t) => teamHealth(db, t));
  const rated = teams.filter((h) => h.stats.sessionCount > 0);
  return {
    teams,
    memberCount: teams.reduce((n, h) => n + h.stats.memberCount, 0),
    openTasks: teams.reduce((n, h) => n + h.tasks.pending + h.tasks.inProgress, 0),
    overLimit: teams.reduce((n, h) => n + h.stats.overLimit, 0),
    staleTeams: teams.filter((h) => h.stale).length,
    rate: rated.length ? rated.reduce((n, h) => n + h.stats.rate, 0) / rated.length : undefined,
    needsAttention: teams.some((h) => h.alerts.length > 0),
  };
}
