import { advisorLogout } from "@/app/actions/auth";
import { PanelShell } from "@/components/PanelShell";
import { requireAdvisor } from "@/lib/auth";
import { advisorLabel } from "@/lib/types";

export default async function AdvisorLayout({ children }: { children: React.ReactNode }) {
  const { advisor, teams } = await requireAdvisor();
  const teamLinks = teams.map((t) => ({ href: `/danisman/takim/${t.id}`, label: t.title }));
  return (
    <PanelShell
      title="Danışman Paneli"
      user={advisorLabel(advisor)}
      logout={advisorLogout}
      links={teams.length > 1 ? [{ href: "/danisman", label: "Takımlarım", exact: true }, ...teamLinks] : teamLinks}
    >
      {children}
    </PanelShell>
  );
}
