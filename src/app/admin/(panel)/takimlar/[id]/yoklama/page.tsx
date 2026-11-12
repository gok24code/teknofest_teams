import { TeamAttendance } from "@/components/team/TeamAttendance";
import { loadAdminTeam } from "../scope";

export default async function AdminTeamAttendancePage({ params }: { params: Promise<{ id: string }> }) {
  const { db, team, scope } = await loadAdminTeam((await params).id);
  return <TeamAttendance db={db} team={team} scope={scope} />;
}
