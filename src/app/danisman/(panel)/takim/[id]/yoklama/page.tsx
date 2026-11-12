import { TeamAttendance } from "@/components/team/TeamAttendance";
import { loadAdvisorTeam } from "../scope";

export default async function AdvisorTeamAttendancePage({ params }: { params: Promise<{ id: string }> }) {
  const { db, team, scope } = await loadAdvisorTeam((await params).id);
  return <TeamAttendance db={db} team={team} scope={scope} />;
}
