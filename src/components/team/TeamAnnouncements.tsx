import { announcementsOfTeam } from "@/lib/stats";
import type { TeamScope } from "@/lib/team-scope";
import type { Database, Team } from "@/lib/types";
import { AnnouncementForm, AnnouncementList } from "../Announcements";
import { StatCard } from "../ui";

/** Takım genel duyuruları sekmesi (admin ve danışman panellerinde ortak). */
export function TeamAnnouncements({ db, team, scope }: { db: Database; team: Team; scope: TeamScope }) {
  const announcements = announcementsOfTeam(db, team.id);
  const pinnedCount = announcements.filter((a) => a.pinned).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 sm:max-w-md">
        <StatCard label="Toplam duyuru" value={announcements.length} />
        <StatCard accent label="Sabitli" value={pinnedCount} />
      </div>

      <details className="card p-5" open={announcements.length === 0}>
        <summary className="cursor-pointer text-lg font-bold">+ Yeni duyuru yayınla</summary>
        <p className="mt-1 text-sm text-navy-700/70">
          Yayınlanan duyurular <strong>{team.title}</strong> takımındaki tüm üyelerin üye panellerinde ve bildirimlerinde görünür.
        </p>
        <div className="mt-4">
          <AnnouncementForm action={scope.actions.createAnnouncement} teamId={team.id} />
        </div>
      </details>

      <section>
        <h2 className="mb-3 font-bold text-navy-900">Takım duyuruları ({announcements.length})</h2>
        <AnnouncementList
          db={db}
          team={team}
          viewer={scope.viewer}
          updateAction={scope.actions.updateAnnouncement}
          deleteAction={scope.actions.deleteAnnouncement}
        />
      </section>
    </div>
  );
}
