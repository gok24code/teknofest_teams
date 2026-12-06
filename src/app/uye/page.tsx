import Link from "next/link";
import { memberReportTask } from "@/app/actions/member";
import { TaskReporter } from "@/components/TaskReporter";
import { AbsenceBadge, Empty, RateBar, StatCard } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { formatDate, memberStats, pct, sessionsOf, taskSummary, tasksOfMember } from "@/lib/stats";
import { UNIT_LABELS } from "@/lib/types";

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
              <TaskReporter key={`${t.id}:${t.updatedAt}`} task={t} assignedLabel={formatDate(t.assignedAt)} report={memberReportTask} />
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
            {completed.map((t) => (
              <details key={t.id} className="group px-4 py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{t.title}</div>
                    <div className="text-xs text-navy-700/60">
                      Atanma: {formatDate(t.assignedAt)}{t.completedAt ? ` · Tamamlanma: ${formatDate(t.completedAt)}` : ""}
                    </div>
                  </div>
                </summary>
                <div className="mt-3 space-y-1 text-sm text-navy-700/80">
                  {t.description && <p className="whitespace-pre-line">{t.description}</p>}
                  <p className="italic text-navy-700/60">{t.completionNote || "Tamamlama notu girilmedi."}</p>
                </div>
              </details>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
