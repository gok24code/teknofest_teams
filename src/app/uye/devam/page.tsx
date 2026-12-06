import { AbsenceBadge, Empty, RateBar, StatCard, StatusDot } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { formatDate, memberStats, pct, sessionsOf } from "@/lib/stats";
import type { AttendanceStatus } from "@/lib/types";

export const metadata = { title: "Devam Hakkım" };

const STATUS_LABELS: Record<AttendanceStatus, { text: string; cls: string }> = {
  present: { text: "Geldi", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  absent: { text: "Gelmedi", cls: "bg-red-50 text-red-700 ring-red-200" },
  excused: { text: "İzinli", cls: "bg-accent-300/30 text-accent-700 ring-accent-400/50" },
};

export default async function MemberAttendancePage() {
  const { member, team, db } = await requireMember();
  const sessions = sessionsOf(db, team.id);
  const stats = memberStats(sessions, member.id);
  const limit = team.absenceLimit;
  const remaining = Math.max(0, limit - stats.absent);
  const over = stats.absent > limit;
  const atLimit = !over && stats.absent === limit && limit > 0;
  const history = [...sessions].reverse().filter((s) => s.attendance[member.id] || s.notes?.[member.id]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-navy-900">Devam hakkım</h1>
        <p className="text-sm text-navy-700/70">
          {team.title} takımı için haftalık katılım özetiniz ve kalan devamsızlık hakkınız.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          label="Kalan hak"
          value={<span className={over ? "text-red-600" : atLimit ? "text-accent-700" : "text-emerald-700"}>{remaining}</span>}
          hint={`toplam sınır: ${limit} hafta`}
        />
        <StatCard label="Geldi" value={stats.present} hint="hafta" />
        <StatCard
          label="Gelmedi"
          value={<span className={over ? "text-red-600" : ""}>{stats.absent}</span>}
          hint={`sınır: ${limit}`}
        />
        <StatCard accent label="Katılım" value={pct(stats.rate)} hint={`${stats.excused} izinli`} />
      </div>

      {over ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <div className="font-bold">Devamsızlık sınırını aştınız ({stats.absent}/{limit})</div>
          <p className="mt-1">
            Takımınızın devamsızlık sınırı {limit} haftadır. Durumunuzla ilgili takım kaptanınız veya danışmanınızla iletişime geçin.
          </p>
        </div>
      ) : atLimit ? (
        <div className="rounded-xl border border-accent-400 bg-accent-300/20 p-4 text-sm text-navy-900">
          <div className="font-bold text-accent-700">Devamsızlık hakkınız doldu ({stats.absent}/{limit})</div>
          <p className="mt-1">Bir sonraki devamsızlıkta takım sınırı aşılacaktır. Katılamayacağınız durumlarda danışmanınızdan izinli kaydı isteyebilirsiniz.</p>
        </div>
      ) : (
        <div className="card flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
          <div>
            <div className="font-semibold text-navy-900">
              Toplam {limit} hafta devamsızlık hakkınızdan <span className="text-emerald-700">{remaining} hafta</span> kaldı.
            </div>
            <div className="mt-0.5 text-xs text-navy-700/60">İzinli haftalar devamsızlık hakkınızdan düşülmez.</div>
          </div>
          <div className="flex items-center gap-3">
            <AbsenceBadge count={stats.absent} limit={limit} />
            <RateBar rate={stats.rate} />
          </div>
        </div>
      )}

      <section>
        <h2 className="mb-3 text-base font-bold text-navy-900">Hafta hafta yoklama ve notlar</h2>
        {history.length === 0 ? (
          <Empty>Henüz yoklama veya haftalık not kaydınız yok.</Empty>
        ) : (
          <div className="card divide-y divide-navy-100">
            {history.map((s) => {
              const st = s.attendance[member.id];
              const badge = st ? STATUS_LABELS[st] : undefined;
              return (
                <div key={s.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="mt-1 shrink-0">
                      <StatusDot status={st} />
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-navy-900">
                        {s.week}. hafta{" "}
                        <span className="text-xs font-normal text-navy-700/60">
                          {formatDate(s.date)}{s.topic ? ` · ${s.topic}` : ""}
                        </span>
                      </div>
                      <div className="mt-0.5 text-navy-700/80">
                        {s.notes?.[member.id] || <span className="italic text-navy-700/40">Not girilmemiş</span>}
                      </div>
                    </div>
                  </div>
                  {badge && (
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${badge.cls}`}>
                      {badge.text}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
