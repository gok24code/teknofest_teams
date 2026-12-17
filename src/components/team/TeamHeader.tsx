import Link from "next/link";
import { announcementsOfTeam, membersOf, tasksOfTeam } from "@/lib/stats";
import type { TeamScope } from "@/lib/team-scope";
import { advisorLabel, type Database, type Team } from "@/lib/types";
import { TeamTabs, type TeamTab } from "./TeamTabs";

/**
 * Takım kabuğunun üst kısmı: hiyerarşi yolu (ör. Danışmanlar › Ayşe Kaya),
 * takım adı, kısa bilgiler ve sekmeler. Sekmenin içeriği altına gelir.
 */
export function TeamHeader({
  db,
  team,
  scope,
  crumbs,
}: {
  db: Database;
  team: Team;
  scope: TeamScope;
  crumbs: { href: string; label: string }[];
}) {
  const advisor = db.advisors.find((a) => a.id === team.advisorId);
  const openTasks = tasksOfTeam(db, team.id).filter((t) => !t.done).length;
  const announcementCount = announcementsOfTeam(db, team.id).length;
  const advisorText = advisor ? advisorLabel(advisor) : team.advisorName ? `${team.advisorName} (hesabı yok)` : "atanmadı";
  const meta = [
    `Kaptan: ${team.captainName || "girilmedi"}`,
    scope.role === "admin" ? `Danışman: ${advisorText}` : null,
    team.category,
  ].filter(Boolean);

  const tabs: TeamTab[] = [
    { path: "", label: "Özet" },
    { path: "/uyeler", label: "Üyeler", count: membersOf(db, team.id).length, also: ["/uye"] },
    { path: "/gorevler", label: "Görevler", count: openTasks },
    { path: "/duyurular", label: "Duyurular", count: announcementCount || undefined },
    { path: "/yoklama", label: "Yoklama", also: ["/hafta"] },
    scope.role === "admin" ? { path: "/ayarlar", label: "Ayarlar" } : { path: "/sifreler", label: "Şifreler" },
  ];

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <nav className="mb-2 flex flex-wrap items-center gap-1 text-sm font-medium text-navy-600">
            {crumbs.map((c) => (
              <span key={c.href} className="flex items-center gap-1">
                <Link href={c.href} className="hover:text-accent-600">{c.label}</Link>
                <span className="text-navy-700/30">›</span>
              </span>
            ))}
          </nav>
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
            {team.title}
            {team.archived && <span className="rounded bg-navy-100 px-2 py-0.5 text-xs font-semibold tracking-normal uppercase">Arşivlenmiş</span>}
          </h1>
          <p className="mt-1 text-sm text-navy-700/70">{meta.join(" · ")}</p>
        </div>
        <a href={scope.csvHref} className="btn-ghost">CSV indir</a>
      </div>
      <TeamTabs base={scope.base} tabs={tabs} />
    </>
  );
}

/** Sekme içindeki detay sayfalarının (üye, hafta) başlığı: geri bağlantısı + başlık. */
export function SubHeader({
  back,
  title,
  subtitle,
  actions,
}: {
  back: { href: string; label: string };
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <Link href={back.href} className="mb-1 inline-block text-sm font-medium text-navy-600 hover:text-accent-600">← {back.label}</Link>
        <h2 className="text-xl font-bold text-navy-900">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-navy-700/70">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
