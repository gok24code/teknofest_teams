import Link from "next/link";
import { redirect } from "next/navigation";
import { Empty, PageHeader, RateBar } from "@/components/ui";
import { requireAdvisor } from "@/lib/auth";
import { REPORT_STALE_DAYS, daysSince, sessionsOf, taskSummary, teamStats, timeAgo } from "@/lib/stats";

export const metadata = { title: "Takımlarım" };

export default async function AdvisorHome() {
  const { advisor, teams, db } = await requireAdvisor();
  // Tek takım varsa ara katmanı atla.
  if (teams.length === 1) redirect(`/danisman/takim/${teams[0].id}`);

  return (
    <>
      <PageHeader title="Takımlarım" subtitle={`Hoş geldiniz, ${advisor.fullName}. Bir takımı açarak üyelerini, görevlerini ve yoklamasını yönetin.`} />
      {teams.length === 0 ? (
        <Empty>Size henüz bir takım atanmadı. Yönetimle iletişime geçin.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {teams.map((t) => {
            const s = teamStats(db, t);
            const ts = taskSummary(db.tasks.filter((x) => x.teamId === t.id));
            const last = sessionsOf(db, t.id).at(-1);
            const stale = !last || daysSince(last.updatedAt) > REPORT_STALE_DAYS;
            return (
              <Link key={t.id} href={`/danisman/takim/${t.id}`} className="card block p-5 transition hover:border-accent-500 hover:shadow-md">
                <div className="font-bold">{t.title}</div>
                <div className="mt-1 text-xs text-navy-700/60">
                  {s.memberCount} üye · {ts.pending + ts.inProgress} açık görev ·{" "}
                  <span className={stale ? "font-semibold text-accent-700" : undefined}>son rapor {last ? timeAgo(last.updatedAt) : "yok"}</span>
                  {s.overLimit > 0 && <span className="font-semibold text-red-600"> · {s.overLimit} sınır aşan</span>}
                </div>
                <div className="mt-3"><RateBar rate={s.rate} /></div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
