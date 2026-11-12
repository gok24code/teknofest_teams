import { WeekEditor } from "@/components/team/TeamAttendance";
import { loadAdminTeam } from "../../scope";

export default async function AdminNewWeekPage({ params }: { params: Promise<{ id: string }> }) {
  const { db, team, scope } = await loadAdminTeam((await params).id);
  return <WeekEditor db={db} team={team} scope={scope} />;
}
