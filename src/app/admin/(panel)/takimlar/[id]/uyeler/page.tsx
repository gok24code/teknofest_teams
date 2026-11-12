import { TeamMembers } from "@/components/team/TeamMembers";
import { loadAdminTeam } from "../scope";

export default async function AdminTeamMembersPage({ params }: { params: Promise<{ id: string }> }) {
  const { db, team, scope } = await loadAdminTeam((await params).id);
  return <TeamMembers db={db} team={team} scope={scope} />;
}
