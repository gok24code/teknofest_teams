import Link from "next/link";
import { REPORT_STALE_DAYS, daysSince, formatDate, memberStats, membersOf, nextWeek, pct, sessionsOf, taskSummary, tasksOfTeam, teamStats } from "@/lib/stats";
import type { TeamScope } from "@/lib/team-scope";
import { REPORT_AUTHOR_LABELS, type Database, type Team } from "@/lib/types";
import { AbsenceBadge, Empty, StatCard } from "../ui";

/** Özet sekmesi: tek bakışta durum, dikkat gerektirenler ve kısayollar. */
export function TeamOverview({ db, team, scope }: { db: Database; team: Team; scope: TeamScope }) {
  const members = membersOf(db, team.id);
  const sessions = sessionsOf(db, team.id);
  const stats = teamStats(db, team);
  const tasks = tasksOfTeam(db, team.id);
  const ts = taskSummary(tasks);
  const last = sessions[sessions.length - 1];
  const overLimit = members
    .map((m) => ({ m, st: memberStats(sessions, m.id) }))
    .filter((x) => x.st.absent > team.absenceLimit)
    .sort((a, b) => b.st.absent - a.st.absent);
  const name = new Map(members.map((m) => [m.id, m.fullName]));
  const recentlyDone = tasks.filter((t) => t.done && t.completedAt).sort((a, b) => b.completedAt!.localeCompare(a.completedAt!)).slice(0, 5);

  const alerts: React.ReactNode[] = [];
  if (members.length === 0) alerts.push(<>Takımda henüz üye yok. <Link className="font-semibold text-accent-700" href={`${scope.base}/uyeler`}>Üye ekleyin →</Link></>);
  if (!last) alerts.push(<>Henüz haftalık rapor girilmedi.</>);
  else if (daysSince(last.updatedAt) > REPORT_STALE_DAYS) alerts.push(<>Son rapor {daysSince(last.updatedAt)} gün önce girildi.</>);
  if (overLimit.length) alerts.push(<>{overLimit.length} üye devamsızlık sınırını ({team.absenceLimit} hafta) aştı.</>);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-2">
        <Link href={`${scope.base}/hafta/yeni`} className="btn-accent">+ {nextWeek(sessions)}. hafta raporu</Link>
        <Link href={`${scope.base}/gorevler`} className="btn-ghost">Görev ata</Link>
        <Link href={`${scope.base}/duyurular`} className="btn-ghost">Duyuru paylaş</Link>
        <Link href={`${scope.base}/uyeler`} className="btn-ghost">Üye ekle</Link>
      </div>

      {alerts.length > 0 && (
        <ul className="space-y-2">
          {alerts.map((a, i) => (
            <li key={i} className="rounded-lg border border-accent-400 bg-accent-300/20 px-4 py-2.5 text-sm">{a}</li>
          ))}
        </ul>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard accent label="Katılım oranı" value={pct(stats.rate)} hint={`${stats.totalAbsences} toplam devamsızlık`} />
        <StatCard label="Üye" value={stats.memberCount} />
        <StatCard label="Açık görev" value={ts.pending + ts.inProgress} hint={`${ts.done} tamamlandı`} />
        <StatCard label="Görev ilerlemesi" value={ts.total ? pct(ts.progress) : "—"} hint="ortalama" />
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 font-bold">Son rapor</h2>
          {!last ? (
            <Empty>Henüz rapor yok.</Empty>
          ) : (
            <Link href={`${scope.base}/hafta/${last.id}`} className="card block px-4 py-3 hover:border-accent-500">
              <div className="font-semibold">{last.week}. hafta · {formatDate(last.date)}</div>
              <div className="text-xs text-navy-700/60">
                {REPORT_AUTHOR_LABELS[last.takenBy]} girdi{last.topic ? ` · ${last.topic}` : ""}
              </div>
              <div className="mt-2 text-xs font-semibold">
                <span className="text-emerald-700">{Object.values(last.attendance).filter((v) => v === "present").length} geldi</span>
                <span className="mx-1 text-navy-700/30">·</span>
                <span className="text-red-700">{Object.values(last.attendance).filter((v) => v === "absent").length} gelmedi</span>
              </div>
            </Link>
          )}

          <h2 className="mt-6 mb-3 font-bold">Sınırı aşanlar</h2>
          {overLimit.length === 0 ? (
            <Empty>Sınırı aşan üye yok.</Empty>
          ) : (
            <div className="card divide-y divide-navy-100">
              {overLimit.map(({ m, st }) => (
                <Link key={m.id} href={`${scope.base}/uye/${m.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-navy-50">
                  <span className="truncate font-semibold">{m.fullName}</span>
                  <AbsenceBadge count={st.absent} limit={team.absenceLimit} />
                </Link>
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-3 font-bold">Son tamamlanan görevler</h2>
          {recentlyDone.length === 0 ? (
            <Empty>Henüz tamamlanan görev yok.</Empty>
          ) : (
            <div className="card divide-y divide-navy-100">
              {recentlyDone.map((t) => (
                <div key={t.id} className="px-4 py-3">
                  <div className="truncate font-semibold">{t.title}</div>
                  <div className="truncate text-xs text-navy-700/60">{name.get(t.memberId) ?? "?"} · {formatDate(t.completedAt!)}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
