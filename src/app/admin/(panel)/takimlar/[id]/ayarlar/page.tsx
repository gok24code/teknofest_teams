import Link from "next/link";
import { assignTeamAdvisor, deleteTeam, updateTeam } from "@/app/actions/admin";
import { AdvisorPicker } from "@/components/AdvisorPicker";
import { ActionForm, ConfirmForm, SubmitButton } from "@/components/forms";
import { TeamPasswords } from "@/components/team/TeamPasswords";
import { advisorLabel } from "@/lib/types";
import { loadAdminTeam } from "../scope";

/** Yalnızca admin: takım bilgileri, danışman ataması, arşiv, şifreler ve silme. */
export default async function AdminTeamSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { db, team, scope } = await loadAdminTeam((await params).id);
  const advisors = [...db.advisors].sort((a, b) => a.fullName.localeCompare(b.fullName, "tr"));
  const current = db.advisors.find((a) => a.id === team.advisorId);

  return (
    <div className="grid items-start gap-8 lg:grid-cols-2">
      <div className="card p-5 lg:row-span-4">
        <h2 className="mb-4 text-lg font-bold">Takım bilgileri</h2>
        <ActionForm action={updateTeam} className="space-y-4">
          <input type="hidden" name="id" value={team.id} />
          <div>
            <label className="label" htmlFor="title">Takım adı (kaptan girişinde kullanılır)</label>
            <input id="title" name="title" defaultValue={team.title} className="input" required maxLength={120} />
          </div>
          <div>
            <label className="label" htmlFor="captainName">Kaptan adı</label>
            <input id="captainName" name="captainName" defaultValue={team.captainName} className="input" maxLength={100} />
          </div>
          <div>
            <label className="label" htmlFor="category">Teknofest yarışma kategorisi</label>
            <input id="category" name="category" defaultValue={team.category} className="input" maxLength={120} />
          </div>
          <div>
            <label className="label" htmlFor="description">Açıklama</label>
            <textarea id="description" name="description" rows={2} defaultValue={team.description} className="input" maxLength={500} />
          </div>
          <div>
            <label className="label" htmlFor="absenceLimit">Devamsızlık sınırı (hafta)</label>
            <input id="absenceLimit" name="absenceLimit" type="number" min={0} max={52} defaultValue={team.absenceLimit} className="input" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="archived" defaultChecked={team.archived} className="accent-accent-600" />
            Arşivle (kaptan, üyeler ve danışman bu takıma erişemez)
          </label>
          <SubmitButton>Kaydet</SubmitButton>
        </ActionForm>
      </div>

      <div className="card p-5">
        <h2 className="mb-1 text-lg font-bold">Danışman hoca</h2>
        <p className="mb-4 text-sm text-navy-700/60">
          {current ? (
            <>Şu an: <Link href={`/admin/danismanlar/${current.id}`} className="font-semibold text-accent-700">{advisorLabel(current)}</Link>. </>
          ) : team.advisorName ? (
            <>Danışman hesabı yok; eski kayıttaki ad: <strong>{team.advisorName}</strong>. </>
          ) : (
            <>Bu takımın danışmanı yok. </>
          )}
          Danışman, takımı kendi panelinden yönetir; değişiklik anında geçerli olur.
        </p>
        <ActionForm action={assignTeamAdvisor} className="space-y-4">
          <input type="hidden" name="id" value={team.id} />
          {/* Danışman değişince seçici sıfırlanır ve yeni danışman seçili gelir. */}
          <AdvisorPicker
            key={team.advisorId ?? "none"}
            advisors={advisors.map((a) => ({ id: a.id, label: advisorLabel(a) }))}
            defaultAdvisorId={team.advisorId}
            defaultNewName={!current && team.advisorName ? team.advisorName : undefined}
            noneLabel="Danışman yok"
            noneHint="Kaydederseniz takımın danışmanı kaldırılır; danışman bu takıma erişemez."
          />
          <SubmitButton>Danışmanı kaydet</SubmitButton>
        </ActionForm>
      </div>

      <TeamPasswords team={team} scope={scope} />

      <div className="card border-red-100 p-5">
        <h2 className="mb-1 text-lg font-bold text-red-700">Takımı sil</h2>
        <p className="mb-4 text-sm text-navy-700/60">Takım, üye listesi, görevler ve tüm haftalık raporları kalıcı olarak silinir.</p>
        <ConfirmForm action={deleteTeam} hidden={{ id: team.id }} message={`“${team.title}” ve tüm raporları kalıcı olarak silinsin mi?`}>
          Takımı sil
        </ConfirmForm>
      </div>
    </div>
  );
}
