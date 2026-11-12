import { TeamMembers } from "@/components/team/TeamMembers";
import { loadAdvisorTeam } from "../scope";

export default async function AdvisorTeamMembersPage({ params }: { params: Promise<{ id: string }> }) {
  const { db, team, scope } = await loadAdvisorTeam((await params).id);
  return <TeamMembers db={db} team={team} scope={scope} />;
}
