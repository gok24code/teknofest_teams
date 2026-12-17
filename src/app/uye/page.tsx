import Link from "next/link";
import { memberReportTask } from "@/app/actions/member";
import { announcementAuthorLabel } from "@/components/Announcements";
import { TaskReporter } from "@/components/TaskReporter";
import { AbsenceBadge, Empty, RateBar, StatCard } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import {
  announcementsOfTeam,
  formatDate,
  formatDateTime,
  memberStats,
  notificationsOfMember,
  pct,
  sessionsOf,
  taskSummary,
  tasksOfMember,
  timeAgo,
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
  const announcements = announcementsOfTeam(db, team.id);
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

      {announcements.length > 0 && (
        <section className="card p-4">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-navy-900">Son duyurular ({announcements.length})</h2>
            <Link href="/uye/duyurular" className="text-xs font-semibold text-accent-700 hover:underline">
              Tüm duyurular →
            </Link>
          </div>
          <ul className="divide-y divide-navy-100">
            {announcements.slice(0, 2).map((a) => (
              <li key={a.id} className="py-2.5 first:pt-0 last:pb-0">
                <Link href={`/uye/duyurular#duyuru-${a.id}`} className="group block">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {a.pinned && (
                        <span className="rounded bg-accent-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                          Sabitli
                        </span>
                      )}
                      <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${ROLE_BADGE[a.authorRole]}`}>
                        {announcementAuthorLabel(a, team, advisorById)}
                      </span>
                    </div>
                    <span className="text-navy-700/60">{timeAgo(a.createdAt)}</span>
                  </div>
                  <div className="mt-1 font-semibold text-navy-900 group-hover:text-accent-700">{a.title}</div>
                  <p className="mt-0.5 line-clamp-2 text-xs text-navy-700/75">{a.body}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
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
          <div className="card divide-y divide-navy-100 overflow-hidden">
            {open.map((t) => (
              <div key={t.id} id={`gorev-${t.id}`} className="scroll-mt-24">
                <TaskReporter
                  task={t}
                  assignedLabel={formatDate(t.assignedAt)}
                  report={memberReportTask}
                  defaultOpen={unreadTaskIds.has(t.id)}
                />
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
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold break-words">{t.title}</div>
                      <div className="text-xs text-navy-700/60">
                        Atanma: {formatDate(t.assignedAt)}{t.completedAt ? ` · Tamamlanma: ${formatDate(t.completedAt)}` : ""}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {reviews.length > 0 && (
                        <span className="rounded-full bg-accent-300/40 px-2.5 py-0.5 text-xs font-semibold text-navy-900">
                          {reviews.length} değerlendirme
                        </span>
                      )}
                      <svg
                        viewBox="0 0 20 20"
                        fill="currentColor"
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0 text-navy-700/60 transition-transform duration-150 group-open:rotate-180"
                      >
                        <path
                          fillRule="evenodd"
                          d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </div>
                  </summary>
                  <div className="mt-3 space-y-2.5 text-sm text-navy-700/80">
                    {t.description && (
                      <details className="overflow-hidden rounded-xl border border-navy-100 bg-navy-50/40" open>
                        <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-navy-800 hover:bg-navy-50">
                          Açıklama
                        </summary>
                        <p className="border-t border-navy-100 bg-white px-3 py-2.5 whitespace-pre-line break-words text-navy-800">
                          {t.description}
                        </p>
                      </details>
                    )}

                    <details className="overflow-hidden rounded-xl border border-navy-100 bg-navy-50/40" open>
                      <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-navy-800 hover:bg-navy-50">
                        Görev notu ve değerlendirmeler ({reviews.length})
                      </summary>
                      <div className="space-y-3 border-t border-navy-100 bg-white px-3 py-2.5">
                        <div>
                          <div className="mb-1 text-[11px] font-semibold tracking-wide text-navy-700/60 uppercase">
                            Tamamlama açıklamam
                          </div>
                          <p className="whitespace-pre-line break-words italic text-navy-700/70">
                            {t.completionNote || "Tamamlama notu girilmedi."}
                          </p>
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
                                    <p className="mt-1.5 whitespace-pre-line break-words text-navy-900">{r.comment}</p>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </div>
                      </div>
                    </details>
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
