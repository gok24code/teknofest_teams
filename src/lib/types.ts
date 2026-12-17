export type AttendanceStatus = "present" | "absent" | "excused";

/** Bir takıma ait üye. Her takımın üye listesi kendine özeldir. */
export const UNITS = ["yazilim", "donanim", "elektronik", "mekanik", "diger"] as const;
export type Unit = (typeof UNITS)[number];

export const UNIT_LABELS: Record<Unit, string> = {
  yazilim: "Yazılım",
  donanim: "Donanım",
  elektronik: "Elektronik",
  mekanik: "Mekanik",
  diger: "Diğer",
};

export const isUnit = (v: unknown): v is Unit => typeof v === "string" && (UNITS as readonly string[]).includes(v);

export interface Member {
  id: string;
  teamId: string;
  fullName: string;
  studentNo?: string;
  email?: string;
  phone?: string;
  department?: string;
  /** Üyenin ekibi (yazılım / donanım / elektronik / mekanik). */
  unit: Unit;
  /** Üyenin uygulama planındaki görevi (serbest metin). */
  duty?: string;
  /** Üyenin kendi belirlediği şifrenin bcrypt hash'i; tanımsızsa takımın ortak üye şifresi geçerlidir. */
  passwordHash?: string;
  /** Üyenin kişisel şifresi değiştiğinde veya sıfırlandığında artar; eski oturumları geçersiz kılar. */
  passwordVersion?: number;
  createdAt: string;
}

export interface Team {
  id: string;
  title: string;
  description?: string;
  /** Yalnızca gösterim amaçlı (ör. "Ahmet Yılmaz"). */
  captainName?: string;
  /** Takımın danışman hesabı (bkz. `Advisor`). */
  advisorId?: string;
  /** Eski sürümden kalan serbest metin danışman adı; yalnızca `advisorId` yoksa gösterilir. */
  advisorName?: string;
  /** Teknofest yarışma kategorisi (ör. "Havacılıkta Yapay Zeka"). */
  category?: string;
  /** Kaptan girişi için takıma özel şifrenin bcrypt hash'i. */
  passwordHash: string;
  /** Şifre her değiştiğinde artar; eski kaptan oturumları geçersiz olur. */
  passwordVersion: number;
  /** Üye girişi için takıma özel ortak şifrenin hash'i; tanımlı değilse üyeler giriş yapamaz. */
  memberPasswordHash?: string;
  /** Üye şifresi her değiştiğinde artar; eski üye oturumları geçersiz olur. */
  memberPasswordVersion?: number;
  /** Bu sayıdan fazla devamsızlık yapan üye uyarı alır. */
  absenceLimit: number;
  archived: boolean;
  createdAt: string;
}

export interface Session {
  id: string;
  teamId: string;
  week: number;
  date: string; // YYYY-MM-DD
  topic?: string;
  /** Üye id'si → durum */
  attendance: Record<string, AttendanceStatus>;
  /** Üye id'si → o hafta yaptığı işin kısa notu. */
  notes?: Record<string, string>;
  takenBy: ReportAuthor;
  updatedAt: string;
}

/** Tamamlanmış bir göreve yetkili (admin, danışman veya kaptan) tarafından yazılan değerlendirme yorumu. */
export interface TaskReview {
  id: string;
  /** Yorumu yazan yetkili rolü. */
  authorRole: ReportAuthor;
  /** Danışman için danışman id'si; admin ve kaptan için tanımsız. */
  authorId?: string;
  /** Yazarın o anki görünen adı (danışman sonradan silinse bile üyeye gösterilebilsin). */
  authorName?: string;
  comment: string;
  createdAt: string;
  updatedAt: string;
}

/** Yönetimin bir üyeye atadığı görev. Toplu atamada her üye için ayrı kayıt oluşur. */
export interface Task {
  id: string;
  teamId: string;
  memberId: string;
  title: string;
  description?: string;
  /** Atama tarihi (ISO). */
  assignedAt: string;
  /** Üyenin bildirdiği tamamlanma yüzdesi (0-100). */
  progress: number;
  done: boolean;
  completionNote?: string;
  completedAt?: string;
  /** Yalnızca tamamlanmış görevlerdeki değerlendirme yorumları (her yetkili rol başına en fazla 1; kaptanın yorumunu danışman ve yönetim de görebilir). */
  reviews?: TaskReview[];
  updatedAt: string;
}

export type TaskStatus = "pending" | "progress" | "done";

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = { pending: "Bekliyor", progress: "Devam ediyor", done: "Tamamlandı" };

export const taskStatus = (t: Pick<Task, "done" | "progress">): TaskStatus => (t.done ? "done" : t.progress > 0 ? "progress" : "pending");

/** Haftalık raporu girebilen roller. */
export type ReportAuthor = "admin" | "advisor" | "captain";

export const REPORT_AUTHOR_LABELS: Record<ReportAuthor, string> = { admin: "Yönetim", advisor: "Danışman", captain: "Kaptan" };

/**
 * Danışman hoca hesabı. Admin tarafından oluşturulur ve bir veya birden çok
 * takıma atanır (`Team.advisorId`); kendi takımlarında takım içi her şeyi yönetir.
 */
export interface Advisor {
  id: string;
  fullName: string;
  /** Unvan (ör. "Dr. Öğr. Üyesi"). */
  title?: string;
  email?: string;
  phone?: string;
  /** Danışman şifresinin bcrypt hash'i. */
  passwordHash: string;
  /** Şifre her değiştiğinde artar; eski danışman oturumları geçersiz olur. */
  passwordVersion: number;
  lastLoginAt?: string;
  /** Danışmanın son kayıt yaptığı an. */
  lastActiveAt?: string;
  createdAt: string;
}

export type ActivityActor = "admin" | "advisor" | "captain" | "member";

/** Sistemde yapılan değişikliklerin kısa kaydı (admin panelinde izlenir). */
export interface Activity {
  id: string;
  at: string;
  actor: ActivityActor;
  /** Danışman/üye id'si; admin ve kaptan için boş. */
  actorId?: string;
  teamId?: string;
  text: string;
}

export type MemberNotificationKind =
  | "task_assigned"
  | "task_updated"
  | "task_deleted"
  | "review_added"
  | "review_updated"
  | "review_deleted"
  | "duty_updated"
  | "announcement_added";

export const NOTIFICATION_KIND_LABELS: Record<MemberNotificationKind, string> = {
  task_assigned: "Yeni görev",
  task_updated: "Görev güncellendi",
  task_deleted: "Görev kaldırıldı",
  review_added: "Değerlendirme",
  review_updated: "Değerlendirme güncellendi",
  review_deleted: "Değerlendirme kaldırıldı",
  duty_updated: "Görev alanı değişti",
  announcement_added: "Yeni duyuru",
};

/** Üyenin kendi denetim ve bildirim panelinde gördüğü değişiklik kaydı (yalnızca ilgili üyeye görünür). */
export interface MemberNotification {
  id: string;
  memberId: string;
  teamId: string;
  taskId?: string;
  announcementId?: string;
  kind: MemberNotificationKind;
  actorRole: ReportAuthor;
  actorId?: string;
  actorName?: string;
  title: string;
  detail?: string;
  at: string;
  /** @deprecated Eski kayıtlardan kalma alan; okunan bildirimler artık silinir. */
  readAt?: string;
}

/** Bir takıma özel genel duyuru (admin, danışman veya kaptan tarafından yayınlanır; takımın tüm üyeleri görür). */
export interface Announcement {
  id: string;
  teamId: string;
  title: string;
  body: string;
  authorRole: ReportAuthor;
  /** Danışman için danışman id'si; admin ve kaptan için tanımsız. */
  authorId?: string;
  /** Yazarın o anki görünen adı (danışman sonradan silinse bile gösterilebilsin). */
  authorName?: string;
  /** Üste sabitlenmiş duyuru mu? */
  pinned?: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Değerlendirme yorumunu görüntüleyen veya yazan yetkili kimliği. */
export type ReviewViewer =
  | { role: "admin" }
  | { role: "captain" }
  | { role: "advisor"; advisorId: string };

/** Bir yetkiliye kendi yazdığı değerlendirme yorumunu döner. */
export function reviewForViewer(task: Pick<Task, "reviews">, viewer: ReviewViewer): TaskReview | undefined {
  if (!task.reviews?.length) return undefined;
  return task.reviews.find((r) =>
    viewer.role === "advisor"
      ? r.authorRole === "advisor" && r.authorId === viewer.advisorId
      : r.authorRole === viewer.role,
  );
}

/**
 * Danışman veya admin görünümünde kaptanın yazdığı değerlendirme yorumunu döner.
 * Kaptan kendi yorumunu `reviewForViewer` ile gördüğünden burada yalnızca danışman ve admin için döner.
 */
export function captainReviewForViewer(task: Pick<Task, "reviews">, viewer: ReviewViewer): TaskReview | undefined {
  if (viewer.role === "captain" || !task.reviews?.length) return undefined;
  return task.reviews.find((r) => r.authorRole === "captain");
}

/**
 * Yetkilinin verilen duyuruyu düzenleme/silme yetkisi var mı?
 * Hiyerarşi: admin tümünü, danışman danışman+kaptan duyurularını, kaptan yalnızca kaptan duyurularını yönetebilir.
 */
export function canManageAnnouncement(
  a: Pick<Announcement, "authorRole">,
  viewer: ReviewViewer,
): boolean {
  if (viewer.role === "admin") return true;
  if (viewer.role === "advisor") return a.authorRole !== "admin";
  return a.authorRole === "captain";
}

export interface Database {
  version: 1;
  members: Member[];
  teams: Team[];
  sessions: Session[];
  tasks: Task[];
  advisors: Advisor[];
  activity: Activity[];
  notifications: MemberNotification[];
  announcements: Announcement[];
}

export const emptyDatabase = (): Database => ({
  version: 1,
  members: [],
  teams: [],
  sessions: [],
  tasks: [],
  advisors: [],
  activity: [],
  notifications: [],
  announcements: [],
});

/** Danışmanın tam adı, varsa unvanıyla. */
export const advisorLabel = (a: Pick<Advisor, "fullName" | "title">) => (a.title ? `${a.title} ${a.fullName}` : a.fullName);

export interface AdminSession {
  id: string;
  /** Oturumun açıldığı tarayıcının User-Agent hash'i. */
  uaHash: string;
  userAgent: string;
  ip: string;
  createdAt: string;
  expiresAt: string;
}

export interface LoginFailure {
  key: string;
  count: number;
  firstAt: number;
  lockedUntil?: number;
}

export type PasswordResetRole = "member" | "advisor" | "captain";

export interface SaveSessionInput {
  teamId: string;
  sessionId?: string;
  week: number;
  date: string;
  topic?: string;
  attendance: Record<string, AttendanceStatus>;
  notes?: Record<string, string>;
}
