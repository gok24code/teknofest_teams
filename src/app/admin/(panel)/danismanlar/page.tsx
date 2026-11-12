import Link from "next/link";
import { createAdvisor } from "@/app/actions/admin";
import { AdvisorFields, TeamCheckboxes } from "@/components/AdvisorForms";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Empty, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { timeAgo } from "@/lib/stats";
import { advisorLabel } from "@/lib/types";

export const metadata = { title: "Danışmanlar" };

export default async function AdvisorsPage() {
  await requireAdmin();
  const db = await readDb();
  const advisors = [...db.advisors].sort((a, b) => a.fullName.localeCompare(b.fullName, "tr"));
  const teams = [...db.teams].sort((a, b) => Number(a.archived) - Number(b.archived) || a.title.localeCompare(b.title, "tr"));
  const unassigned = teams.filter((t) => !t.archived && !t.advisorId);

  return (
    <>
      <PageHeader title="Danışmanlar" subtitle="Her danışman kendi şifresiyle giriş yapar ve yalnızca atandığı takımları yönetir." />

      {advisors.length === 0 ? (
        <Empty>Henüz danışman yok. Aşağıdan ilk danışmanı ekleyin.</Empty>
      ) : (
        <div className="mb-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {advisors.map((a) => {
            const own = teams.filter((t) => t.advisorId === a.id && !t.archived);
            return (
              <Link key={a.id} href={`/admin/danismanlar/${a.id}`} className="card block p-5 transition hover:border-accent-500 hover:shadow-md">
                <div className="font-bold text-navy-900">{advisorLabel(a)}</div>
                <div className="mt-1 text-xs text-navy-700/60">
                  Son giriş: {timeAgo(a.lastLoginAt)} · Son işlem: {timeAgo(a.lastActiveAt)}
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {own.length === 0 ? (
                    <span className="text-xs text-navy-700/50">Takım atanmamış</span>
                  ) : (
                    own.map((t) => (
                      <span key={t.id} className="rounded-full border border-navy-100 px-2.5 py-0.5 text-xs">{t.title}</span>
                    ))
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {unassigned.length > 0 && (
        <p className="mb-8 rounded-lg border border-accent-400 bg-accent-300/20 px-4 py-3 text-sm">
          <strong>{unassigned.length} aktif takımın danışmanı yok:</strong> {unassigned.map((t) => t.title).join(", ")}
        </p>
      )}

      <div className="card p-5">
        <h2 className="mb-4 text-lg font-bold">Yeni danışman</h2>
        <ActionForm action={createAdvisor} resetOnSuccess className="space-y-5">
          <AdvisorFields />
          <div>
            <label className="label" htmlFor="password">Şifre</label>
            <input id="password" name="password" type="text" className="input max-w-sm" placeholder="Boş bırakın → güçlü şifre üretilir" autoComplete="off" maxLength={200} />
          </div>
          <div>
            <div className="label">Sorumlu olduğu takımlar</div>
            <TeamCheckboxes teams={teams.filter((t) => !t.archived)} advisors={db.advisors} />
          </div>
          <SubmitButton>Danışmanı ekle</SubmitButton>
        </ActionForm>
      </div>
    </>
  );
}
