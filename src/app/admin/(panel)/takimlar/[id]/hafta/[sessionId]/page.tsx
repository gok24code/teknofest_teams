import { notFound } from "next/navigation";
import { WeekEditor } from "@/components/team/TeamAttendance";
import { loadAdminTeam } from "../../scope";

export default async function AdminEditWeekPage({ params }: { params: Promise<{ id: string; sessionId: string }> }) {
  const { id, sessionId } = await params;
  const { db, team, scope } = await loadAdminTeam(id);
  const session = db.sessions.find((s) => s.id === sessionId && s.teamId === team.id);
  if (!session) notFound();
  return <WeekEditor db={db} team={team} session={session} scope={scope} />;
}
