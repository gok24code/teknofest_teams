import { TeamTasks } from "@/components/team/TeamTasks";
import { loadAdminTeam } from "../scope";

export default async function AdminTeamTasksPage({ params }: { params: Promise<{ id: string }> }) {
  const { db, team, scope } = await loadAdminTeam((await params).id);
  return <TeamTasks db={db} team={team} scope={scope} />;
}
