import { TeamAnnouncements } from "@/components/team/TeamAnnouncements";
import { loadAdvisorTeam } from "../scope";

export default async function AdvisorTeamAnnouncementsPage({ params }: { params: Promise<{ id: string }> }) {
  const { db, team, scope } = await loadAdvisorTeam((await params).id);
  return <TeamAnnouncements db={db} team={team} scope={scope} />;
}
