import { TeamHeader } from "@/components/team/TeamHeader";
import { advisorLabel } from "@/lib/types";
import { loadAdminTeam } from "./scope";

export default async function AdminTeamLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db, team, scope } = await loadAdminTeam(id);
  const advisor = db.advisors.find((a) => a.id === team.advisorId);
  const crumbs = advisor
    ? [
        { href: "/admin/danismanlar", label: "Danışmanlar" },
        { href: `/admin/danismanlar/${advisor.id}`, label: advisorLabel(advisor) },
      ]
    : [{ href: "/admin/takimlar", label: "Takımlar" }];
  return (
    <>
      <TeamHeader db={db} team={team} scope={scope} crumbs={crumbs} />
      {children}
    </>
  );
}
