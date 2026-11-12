import { notFound } from "next/navigation";
import { WeekEditor } from "@/components/team/TeamAttendance";
import { loadAdvisorTeam } from "../../scope";

export default async function AdvisorEditWeekPage({ params }: { params: Promise<{ id: string; sessionId: string }> }) {
  const { id, sessionId } = await params;
  const { db, team, scope } = await loadAdvisorTeam(id);
  const session = db.sessions.find((s) => s.id === sessionId && s.teamId === team.id);
  if (!session) notFound();
  return <WeekEditor db={db} team={team} session={session} scope={scope} />;
}
