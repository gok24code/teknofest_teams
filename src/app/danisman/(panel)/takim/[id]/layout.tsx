import { TeamHeader } from "@/components/team/TeamHeader";
import { loadAdvisorTeam } from "./scope";

export default async function AdvisorTeamLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { db, team, teams, scope } = await loadAdvisorTeam((await params).id);
  // Tek takımı olan danışman için "Takımlarım" katmanı atlanır.
  const crumbs = teams.length > 1 ? [{ href: "/danisman", label: "Takımlarım" }] : [];
  return (
    <>
      <TeamHeader db={db} team={team} scope={scope} crumbs={crumbs} />
      {children}
    </>
  );
}
