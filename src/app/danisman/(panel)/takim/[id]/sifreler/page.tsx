import { TeamPasswords } from "@/components/team/TeamPasswords";
import { loadAdvisorTeam } from "../scope";

export default async function AdvisorTeamPasswordsPage({ params }: { params: Promise<{ id: string }> }) {
  const { team, scope } = await loadAdvisorTeam((await params).id);
  return (
    <div className="grid items-start gap-8 lg:grid-cols-2">
      <TeamPasswords team={team} scope={scope} />
      <p className="text-sm text-navy-700/60 lg:col-span-2">
        Takım adı, kategori, arşivleme ve silme gibi takım ayarları yönetim tarafından yapılır.
      </p>
    </div>
  );
}
