import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteAdvisor, resetAdvisorPassword, updateAdvisor, updateAdvisorTeams } from "@/app/actions/admin";
import { ActivityFeed } from "@/components/ActivityFeed";
import { AdvisorFields, TeamCheckboxes } from "@/components/AdvisorForms";
import { ActionForm, ConfirmForm, SubmitButton } from "@/components/forms";
import { Empty, PageHeader, RateBar } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { taskSummary, teamStats, timeAgo } from "@/lib/stats";
import { advisorLabel } from "@/lib/types";

export default async function AdvisorPage({ params }: { params: Promise<{ aid: string }> }) {
  await requireAdmin();
  const { aid } = await params;
  const db = await readDb();
  const advisor = db.advisors.find((a) => a.id === aid);
  if (!advisor) notFound();

  const teams = [...db.teams].sort((a, b) => Number(a.archived) - Number(b.archived) || a.title.localeCompare(b.title, "tr"));
  const own = teams.filter((t) => t.advisorId === advisor.id);
  const activity = db.activity.filter((x) => x.actor === "advisor" && x.actorId === advisor.id).slice(-30);

  return (
    <>
      <PageHeader
        back={{ href: "/admin/danismanlar", label: "Danışmanlar" }}
        title={advisorLabel(advisor)}
        subtitle={[advisor.email, advisor.phone, `Son giriş: ${timeAgo(advisor.lastLoginAt)}`, `Son işlem: ${timeAgo(advisor.lastActiveAt)}`].filter(Boolean).join(" · ")}
      />

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-bold">Takımları</h2>
        {own.length === 0 ? (
          <Empty>Bu danışmana henüz takım atanmadı. Aşağıdaki “Takım ataması” bölümünden atayın.</Empty>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {own.map((t) => {
              const s = teamStats(db, t);
              const ts = taskSummary(db.tasks.filter((x) => x.teamId === t.id));
              return (
                <Link key={t.id} href={`/admin/takimlar/${t.id}`} className={`card block p-5 transition hover:border-accent-500 hover:shadow-md ${t.archived ? "opacity-60" : ""}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">{t.title}</span>
                    {t.archived && <span className="rounded bg-navy-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase">Arşiv</span>}
                  </div>
                  <div className="mt-1 text-xs text-navy-700/60">
                    {s.memberCount} üye · {s.sessionCount} hafta · {ts.pending + ts.inProgress} açık görev
                    {s.overLimit > 0 && <span className="font-semibold text-red-600"> · {s.overLimit} sınır aşan</span>}
                  </div>
                  <div className="mt-3"><RateBar rate={s.rate} /></div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-bold">Son işlemleri</h2>
        <ActivityFeed db={db} entries={activity} empty="Danışman henüz bir kayıt yapmadı." />
      </section>

      <div className="grid items-start gap-8 lg:grid-cols-2">
        <div className="card p-5 lg:col-span-2">
          <h2 className="mb-1 text-lg font-bold">Takım ataması</h2>
          <p className="mb-4 text-sm text-navy-700/60">İşaretli takımlar bu danışmana bağlanır; işareti kaldırılan takım danışmansız kalır.</p>
          <ActionForm action={updateAdvisorTeams} className="space-y-4">
            <input type="hidden" name="id" value={advisor.id} />
            <TeamCheckboxes teams={teams} advisors={db.advisors} selfId={advisor.id} />
            <SubmitButton>Atamayı kaydet</SubmitButton>
          </ActionForm>
        </div>

        <div className="card p-5">
          <h2 className="mb-4 text-lg font-bold">Bilgiler</h2>
          <ActionForm action={updateAdvisor} className="space-y-4">
            <input type="hidden" name="id" value={advisor.id} />
            <AdvisorFields advisor={advisor} />
            <SubmitButton>Kaydet</SubmitButton>
          </ActionForm>
        </div>

        <div className="space-y-8">
          <div className="card p-5">
            <h2 className="mb-1 text-lg font-bold">Danışman şifresi</h2>
            <p className="mb-4 text-sm text-navy-700/60">Yeni şifre belirlendiğinde danışmanın açık oturumları kapanır.</p>
            <ActionForm action={resetAdvisorPassword} resetOnSuccess className="flex flex-wrap gap-2">
              <input type="hidden" name="id" value={advisor.id} />
              <input name="password" type="text" className="input min-w-0 flex-1" placeholder="Boş → otomatik üret" autoComplete="off" maxLength={200} />
              <SubmitButton className="btn-navy">Yeni şifre</SubmitButton>
            </ActionForm>
          </div>

          <div className="card border-red-100 p-5">
            <h2 className="mb-1 text-lg font-bold text-red-700">Danışmanı sil</h2>
            <p className="mb-4 text-sm text-navy-700/60">Hesap silinir; takımları ve verileri silinmez, danışmansız kalır.</p>
            <ConfirmForm action={deleteAdvisor} hidden={{ id: advisor.id }} message={`${advisor.fullName} silinsin mi?`}>
              Danışmanı sil
            </ConfirmForm>
          </div>
        </div>
      </div>
    </>
  );
}
