import type { Advisor, Team } from "@/lib/types";

/** Danışman bilgileri (ad, unvan, iletişim). Oluşturma ve düzenleme formlarında ortak. */
export function AdvisorFields({ advisor }: { advisor?: Advisor }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label className="label" htmlFor="advisorTitle">Unvan</label>
        <input id="advisorTitle" name="advisorTitle" defaultValue={advisor?.title} className="input" placeholder="ör. Dr. Öğr. Üyesi" maxLength={60} />
      </div>
      <div>
        <label className="label" htmlFor="fullName">Ad soyad *</label>
        <input id="fullName" name="fullName" defaultValue={advisor?.fullName} className="input" required maxLength={100} />
      </div>
      <div>
        <label className="label" htmlFor="email">E-posta</label>
        <input id="email" name="email" type="email" defaultValue={advisor?.email} className="input" maxLength={120} />
      </div>
      <div>
        <label className="label" htmlFor="phone">Telefon</label>
        <input id="phone" name="phone" type="tel" defaultValue={advisor?.phone} className="input" maxLength={30} />
      </div>
    </div>
  );
}

/**
 * Danışmanın sorumlu olacağı takımları seçtiren checkbox listesi. Başka bir
 * danışmana atanmış takım seçilirse o takım bu danışmana geçer.
 */
export function TeamCheckboxes({
  teams,
  advisors,
  selfId,
}: {
  teams: Team[];
  advisors: Advisor[];
  selfId?: string;
}) {
  const nameOf = new Map(advisors.map((a) => [a.id, a.fullName]));
  if (teams.length === 0) return <p className="text-sm text-navy-700/60">Henüz takım yok.</p>;
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {teams.map((t) => {
        const other = t.advisorId && t.advisorId !== selfId ? nameOf.get(t.advisorId) : undefined;
        return (
          <label key={t.id} className="flex items-start gap-2 rounded-lg border border-navy-100 px-3 py-2 text-sm hover:border-accent-500">
            <input type="checkbox" name="teams" value={t.id} defaultChecked={!!selfId && t.advisorId === selfId} className="mt-0.5 accent-accent-600" />
            <span className="min-w-0">
              <span className="font-semibold">{t.title}</span>
              {t.archived && <span className="ml-1 text-xs text-navy-700/50">(arşiv)</span>}
              <span className="block text-xs text-navy-700/60">
                {other
                  ? `Şu an: ${other} (seçilirse buraya geçer)`
                  : !t.advisorId && t.advisorName
                    ? `Eski kayıttaki danışman adı: ${t.advisorName}`
                    : !t.advisorId
                      ? "Danışman atanmamış"
                      : "Bu danışmanda"}
              </span>
            </span>
          </label>
        );
      })}
    </div>
  );
}
