import Link from "next/link";
import { ActivityFeed } from "@/components/ActivityFeed";
import { Empty, PageHeader, RateBar, StatCard } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { advisorStatus, pct, teamHealth, timeAgo, type TeamHealth } from "@/lib/stats";
import { advisorLabel } from "@/lib/types";

/** Takım satırı: ad, kısa durum ve uyarılar; takıma iner. */
function TeamLine({ h }: { h: TeamHealth }) {
  return (
    <Link href={`/admin/takimlar/${h.team.id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-navy-50">
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold">{h.team.title}</div>
        <div className="truncate text-xs text-navy-700/60">
          {h.stats.memberCount} üye · {h.tasks.pending + h.tasks.inProgress} açık görev · son rapor {h.lastReportAt ? timeAgo(h.lastReportAt) : "yok"}
        </div>
        {h.alerts.length > 0 && <div className="truncate text-xs font-semibold text-accent-700">{h.alerts.join(" · ")}</div>}
      </div>
      <div className="w-28 shrink-0">{h.stats.sessionCount ? <RateBar rate={h.stats.rate} /> : <span className="text-xs text-navy-700/40">—</span>}</div>
    </Link>
  );
}

export default async function AdminHome() {
  await requireAdmin();
  const db = await readDb();
  const active = db.teams.filter((t) => !t.archived);
  const advisors = [...db.advisors]
    .map((a) => ({ a, st: advisorStatus(db, a.id) }))
    // Dikkat gerektirenler üstte, sonra ada göre.
    .sort((x, y) => Number(y.st.needsAttention) - Number(x.st.needsAttention) || x.a.fullName.localeCompare(y.a.fullName, "tr"));
  const unassigned = active
    .filter((t) => !t.advisorId || !db.advisors.some((a) => a.id === t.advisorId))
    .sort((a, b) => a.title.localeCompare(b.title, "tr"))
    .map((t) => teamHealth(db, t));
  const attention = advisors.filter((x) => x.st.needsAttention).length + (unassigned.some((h) => h.alerts.length) ? 1 : 0);

  let present = 0;
  let absent = 0;
  const activeIds = new Set(active.map((t) => t.id));
  for (const s of db.sessions) {
    if (!activeIds.has(s.teamId)) continue;
    for (const v of Object.values(s.attendance)) {
      if (v === "present") present++;
      else if (v === "absent") absent++;
    }
  }

  return (
    <>
      <PageHeader
        title="Genel Bakış"
        subtitle="Danışmanlar ve takımlarının durumu. Bir danışmana veya takıma tıklayarak ayrıntıya inin."
        actions={
          <>
            <Link href="/admin/danismanlar" className="btn-ghost">+ Danışman</Link>
            <Link href="/admin/takimlar/yeni" className="btn-accent">+ Yeni takım</Link>
          </>
        }
      />

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard accent label="Genel katılım" value={present + absent ? pct(present / (present + absent)) : "—"} hint="aktif takımlar" />
        <StatCard label="Danışman" value={db.advisors.length} hint={attention ? `${attention} grupta dikkat gereken durum` : "her şey yolunda"} />
        <StatCard label="Aktif takım" value={active.length} hint={`${db.teams.length - active.length} arşivde`} />
        <StatCard label="Üye" value={db.members.filter((m) => activeIds.has(m.teamId)).length} />
      </div>

      <section className="mb-10">
        <h2 className="mb-3 text-lg font-bold">Danışmanlar</h2>
        {advisors.length === 0 ? (
          <Empty>
            Henüz danışman yok. <Link className="font-semibold text-accent-700" href="/admin/danismanlar">Danışman ekleyin</Link>.
          </Empty>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {advisors.map(({ a, st }) => (
              <div key={a.id} className={`card overflow-hidden ${st.needsAttention ? "border-accent-400" : ""}`}>
                <Link href={`/admin/danismanlar/${a.id}`} className="block px-4 py-3 hover:bg-navy-50">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate font-bold text-navy-900">{advisorLabel(a)}</div>
                      <div className="text-xs text-navy-700/60">Son işlem: {timeAgo(a.lastActiveAt)} · Son giriş: {timeAgo(a.lastLoginAt)}</div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        st.teams.length === 0 ? "bg-navy-100 text-navy-700" : st.needsAttention ? "bg-accent-300/40 text-navy-900" : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {st.teams.length === 0 ? "Takımı yok" : st.needsAttention ? "Dikkat" : "Yolunda"}
                    </span>
                  </div>
                  {st.teams.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-navy-700/80">
                      <span>{st.teams.length} takım</span>
                      <span>{st.memberCount} üye</span>
                      <span>{st.openTasks} açık görev</span>
                      {st.rate !== undefined && <span>katılım {pct(st.rate)}</span>}
                      {st.staleTeams > 0 && <span className="font-semibold text-accent-700">{st.staleTeams} takımda rapor gecikti</span>}
                      {st.overLimit > 0 && <span className="font-semibold text-red-600">{st.overLimit} sınır aşan</span>}
                    </div>
                  )}
                </Link>
                {st.teams.length > 0 && (
                  <div className="divide-y divide-navy-100 border-t border-navy-100">
                    {st.teams.map((h) => <TeamLine key={h.team.id} h={h} />)}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {unassigned.length > 0 && (
        <section className="mb-10">
          <h2 className="mb-1 text-lg font-bold">Danışmanı atanmamış takımlar</h2>
          <p className="mb-3 text-sm text-navy-700/60">Bu takımları bir danışmana atamak için takımın Ayarlar sekmesini veya Danışmanlar sayfasını kullanın.</p>
          <div className="card divide-y divide-navy-100">
            {unassigned.map((h) => <TeamLine key={h.team.id} h={h} />)}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-lg font-bold">Son hareketler</h2>
        <ActivityFeed db={db} entries={db.activity.slice(-15)} empty="Danışman ve kaptanların yaptığı kayıtlar burada görünecek." />
      </section>
    </>
  );
}
