import { WeekEditor } from "@/components/team/TeamAttendance";
import { loadAdvisorTeam } from "../../scope";

export default async function AdvisorNewWeekPage({ params }: { params: Promise<{ id: string }> }) {
  const { db, team, scope } = await loadAdvisorTeam((await params).id);
  return <WeekEditor db={db} team={team} scope={scope} />;
}
