import { TeamOverview } from "@/components/team/TeamOverview";
import { loadAdvisorTeam } from "./scope";

export default async function AdvisorTeamOverviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { db, team, scope } = await loadAdvisorTeam((await params).id);
  return <TeamOverview db={db} team={team} scope={scope} />;
}
