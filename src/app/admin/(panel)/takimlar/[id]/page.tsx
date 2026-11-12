import { TeamOverview } from "@/components/team/TeamOverview";
import { loadAdminTeam } from "./scope";

export default async function AdminTeamOverviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { db, team, scope } = await loadAdminTeam((await params).id);
  return <TeamOverview db={db} team={team} scope={scope} />;
}
