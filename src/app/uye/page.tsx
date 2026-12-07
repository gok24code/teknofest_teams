import Link from "next/link";
import { memberReportTask } from "@/app/actions/member";
import { TaskReporter } from "@/components/TaskReporter";
import { AbsenceBadge, Empty, RateBar, StatCard } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import {
  formatDate,
  formatDateTime,
  memberStats,
  notificationsOfMember,
  pct,
  sessionsOf,
  taskSummary,
  tasksOfMember,
} from "@/lib/stats";
import { advisorLabel, REPORT_AUTHOR_LABELS, UNIT_LABELS, type ReportAuthor, type TaskReview } from "@/lib/types";

const ROLE_BADGE: Record<ReportAuthor, string> = {
  admin: "bg-navy-100 text-navy-800",
  advisor: "bg-accent-300/40 text-navy-900",
  captain: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200",
};

export default async function MemberHome() {
  const { member, team, db } = await requireMember();
  const tasks = tasksOfMember(db, member.id);
  const summary = taskSummary(tasks);
  const open = tasks.filter((t) => !t.done);
  const completed = tasks.filter((t) => t.done);
  const sessions = sessionsOf(db, team.id);
  const stats = memberStats(sessions, member.id);
  const remaining = Math.max(0, team.absenceLimit - stats.absent);
  const over = stats.absent > team.absenceLimit;

  const notifications = notificationsOfMember(db, member.id);
  const unread = notifications.filter((n) => !n.readAt);
  const unreadTaskIds = new Set(unread.map((n) => n.taskId).filter((id): id is string => Boolean(id)));
  const advisorById = new Map(db.advisors.map((a) => [a.id, advisorLabel(a)]));

  const reviewAuthorName = (r: TaskReview) => {
    if (r.authorRole === "advisor") return (r.authorId ? advisorById.get(r.authorId) : undefined) ?? r.authorName;
    if (r.authorRole === "captain") return r.authorName ?? team.captainName;
    return undefined;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900">Merhaba, {member.fullName}</h1>
          <p className="text-sm text-navy-700/70">
            <span className="font-semibold text-accent-700">{UNIT_LABELS[member.unit]}</span>
            {member.studentNo ? ` · ${member.studentNo}` : ""}
            {member.duty ? ` · ${member.duty}` : ""}
          </p>
        </div>
        <Link href="/uye/profil" className="btn-ghost text-xs">
          Profili düzenle
        </Link>
      </div>

      {!member.passwordHash && (
        <div className="rounded-xl border border-accent-400 bg-accent-300/20 px-4 py-3 text-sm text-navy-900">
          Şu an takımın ortak geçici şifresiyle giriş yapıyorsunuz. Hesabınızı kişiselleştirmek için{" "}
          <Link href="/uye/profil#sifre" className="font-semibold text-accent-700 underline">
            kendi şifrenizi belirleyin
          </Link>
          .
        </div>
      )}

      {unread.length > 0 && (
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-navy-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-bold text-navy-900">
              {unread.length} okunmamış bildirim var
            </div>
            <Link href="/uye/bildirimler" className="font-semibold text-accent-700 hover:underline">
              Bildirim panelini aç →
            </Link>
          </div>
          <ul className="mt-1.5 space-y-0.5 text-xs text-navy-700/80">
            {unread.slice(0, 3).map((n) => (
              <li key={n.id} className="truncate">• {n.title}</li>
            ))}
            {unread.length > 3 && (
              <li className="text-navy-700/60">…ve {unread.length - 3} bildirim daha</li>
            )}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Bekleyen" value={summary.pending} />
        <StatCard label="Devam eden" value={summary.inProgress} />
        <StatCard label="Tamamlanan" value={summary.done} />
        <StatCard accent label="İlerleme" value={pct(summary.progress)} hint={`${summary.total} görev`} />
      </div>

      <Link href="/uye/devam" className="card flex flex-wrap items-center justify-between gap-3 p-4 text-sm transition hover:border-accent-400">
        <div>
          <div className="font-bold text-navy-900">Devam hakkım</div>
          <div className={`text-xs ${over ? "font-semibold text-red-600" : "text-navy-700/70"}`}>
            {over
              ? `Devamsızlık sınırı aşıldı (${stats.absent}/${team.absenceLimit})`
              : `Kalan devamsızlık hakkı: ${remaining} / ${team.absenceLimit} hafta · ${stats.present} geldi · ${stats.excused} izinli`}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <AbsenceBadge count={stats.absent} limit={team.absenceLimit} />
          <RateBar rate={stats.rate} />
        </div>
      </Link>

      <section>
        <h2 className="mb-3 text-base font-bold text-navy-900">Bekleyen görevlerim</h2>
        {open.length === 0 ? (
          <Empty>{tasks.length ? "Bekleyen göreviniz yok. 🎉" : "Size henüz görev atanmadı."}</Empty>
        ) : (
          <div className="card divide-y divide-navy-100">
            {open.map((t) => (
              <div key={`${t.id}:${t.updatedAt}`} id={`gorev-${t.id}`} className="scroll-mt-24">
                <TaskReporter task={t} assignedLabel={formatDate(t.assignedAt)} report={memberReportTask} />
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-base font-bold text-navy-900">Tamamlanan görevlerim</h2>
        {completed.length === 0 ? (
          <Empty>Henüz tamamlanan görev yok.</Empty>
        ) : (
          <div className="card divide-y divide-navy-100">
            {completed.map((t) => {
              const reviews = [...(t.reviews ?? [])].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
              const hasUnread = unreadTaskIds.has(t.id);
              return (
                <details key={t.id} id={`gorev-${t.id}`} open={hasUnread || undefined} className="group scroll-mt-24 px-4 py-3">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{t.title}</div>
                      <div className="text-xs text-navy-700/60">
                        Atanma: {formatDate(t.assignedAt)}{t.completedAt ? ` · Tamamlanma: ${formatDate(t.completedAt)}` : ""}
                      </div>
                    </div>
                    {reviews.length > 0 && (
                      <span className="shrink-0 rounded-full bg-accent-300/40 px-2.5 py-0.5 text-xs font-semibold text-navy-900">
                        {reviews.length} değerlendirme
                      </span>
                    )}
                  </summary>
                  <div className="mt-3 space-y-3 text-sm text-navy-700/80">
                    <div className="space-y-1">
                      {t.description && <p className="whitespace-pre-line">{t.description}</p>}
                      <p className="italic text-navy-700/60">{t.completionNote || "Tamamlama notu girilmedi."}</p>
                    </div>

                    <div className="border-t border-navy-100 pt-3">
                      <div className="mb-2 text-xs font-bold tracking-wide text-navy-700/70 uppercase">
                        Değerlendirme yorumları ({reviews.length})
                      </div>
                      {reviews.length === 0 ? (
                        <p className="text-xs italic text-navy-700/50">Henüz değerlendirme yorumu yazılmadı.</p>
                      ) : (
                        <ul className="space-y-2">
                          {reviews.map((r) => {
                            const name = reviewAuthorName(r);
                            const edited = r.updatedAt !== r.createdAt;
                            return (
                              <li key={r.id} className="rounded-xl border border-navy-100 bg-navy-50/50 p-3">
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${ROLE_BADGE[r.authorRole]}`}>
                                      {REPORT_AUTHOR_LABELS[r.authorRole]}
                                    </span>
                                    {name && <span className="font-semibold text-navy-800">{name}</span>}
                                  </div>
                                  <span className="text-navy-700/60">
                                    {formatDateTime(r.updatedAt)}{edited ? " (düzenlendi)" : ""}
                                  </span>
                                </div>
                                <p className="mt-1.5 whitespace-pre-line text-navy-900">{r.comment}</p>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                </details>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
