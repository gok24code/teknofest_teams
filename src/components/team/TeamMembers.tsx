import Link from "next/link";
import { memberStats, membersOf, pct, sessionsOf, taskSummary, tasksOfMember, unitGroups } from "@/lib/stats";
import type { TeamScope } from "@/lib/team-scope";
import type { Database, Team } from "@/lib/types";
import { ActionForm, SubmitButton } from "../forms";
import { MembersInput } from "../MembersInput";
import { AbsenceBadge, Empty } from "../ui";

/** Üyeler sekmesi: birimlere göre gruplu liste, satıra tıklayınca üye detayı; altta üye ekleme. */
export function TeamMembers({ db, team, scope }: { db: Database; team: Team; scope: TeamScope }) {
  const members = membersOf(db, team.id);
  const sessions = sessionsOf(db, team.id);

  return (
    <div className="space-y-8">
      {members.length === 0 ? (
        <Empty>Bu takımda henüz üye yok. Aşağıdan ekleyin.</Empty>
      ) : (
        unitGroups(members).map((g) => (
          <section key={g.unit}>
            <h2 className="mb-2 text-sm font-bold tracking-wide text-accent-700 uppercase">
              {g.label} <span className="text-navy-700/40">({g.members.length})</span>
            </h2>
            <div className="card divide-y divide-navy-100">
              {g.members.map((m) => {
                const st = memberStats(sessions, m.id);
                const ts = taskSummary(tasksOfMember(db, m.id));
                return (
                  <Link key={m.id} href={`${scope.base}/uye/${m.id}`} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-navy-50">
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{m.fullName}</div>
                      <div className="truncate text-xs text-navy-700/60">
                        {[m.studentNo, m.duty].filter(Boolean).join(" · ") || "—"}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-4 text-xs">
                      <span className="hidden text-navy-700/70 sm:inline" title="Görev: tamamlanan/toplam · ortalama ilerleme">
                        {ts.total ? `${ts.done}/${ts.total} görev · ${pct(ts.progress)}` : "görev yok"}
                      </span>
                      <AbsenceBadge count={st.absent} limit={team.absenceLimit} />
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ))
      )}

      <details className="card p-5" open={members.length === 0}>
        <summary className="cursor-pointer text-lg font-bold">+ Üye ekle</summary>
        <p className="mt-2 mb-4 text-sm text-navy-700/60">
          Listede zaten olan kişiler (aynı öğrenci no, numara yoksa aynı ad soyad) tekrar eklenmez. Excel’den kopyalayıp yapıştırabilirsiniz.
        </p>
        <ActionForm action={scope.actions.addMembers} resetOnSuccess className="space-y-4">
          <input type="hidden" name="teamId" value={team.id} />
          <MembersInput required initialRows={1} />
          <SubmitButton>Üyeleri kaydet</SubmitButton>
        </ActionForm>
      </details>
    </div>
  );
}
