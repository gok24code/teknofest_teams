import { TeamAnnouncements } from "@/components/team/TeamAnnouncements";
import { loadAdminTeam } from "../scope";

export default async function AdminTeamAnnouncementsPage({ params }: { params: Promise<{ id: string }> }) {
  const { db, team, scope } = await loadAdminTeam((await params).id);
  return <TeamAnnouncements db={db} team={team} scope={scope} />;
}
