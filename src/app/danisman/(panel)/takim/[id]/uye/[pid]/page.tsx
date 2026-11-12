import { notFound } from "next/navigation";
import { MemberDetail } from "@/components/team/MemberDetail";
import { loadAdvisorTeam } from "../../scope";

export default async function AdvisorMemberPage({ params }: { params: Promise<{ id: string; pid: string }> }) {
  const { id, pid } = await params;
  const { db, team, scope } = await loadAdvisorTeam(id);
  const member = db.members.find((m) => m.id === pid && m.teamId === team.id);
  if (!member) notFound();
  return <MemberDetail db={db} team={team} member={member} scope={scope} />;
}
