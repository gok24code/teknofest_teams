import { TeamTasks } from "@/components/team/TeamTasks";
import { loadAdvisorTeam } from "../scope";

export default async function AdvisorTeamTasksPage({ params }: { params: Promise<{ id: string }> }) {
  const { db, team, scope } = await loadAdvisorTeam((await params).id);
  return <TeamTasks db={db} team={team} scope={scope} />;
}
