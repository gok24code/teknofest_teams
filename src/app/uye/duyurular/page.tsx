import { AnnouncementList } from "@/components/Announcements";
import { requireMember } from "@/lib/auth";
import { announcementsOfTeam } from "@/lib/stats";

export const metadata = { title: "Genel Duyurular" };

export default async function MemberAnnouncementsPage() {
  const { team, db } = await requireMember();
  const announcements = announcementsOfTeam(db, team.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-navy-900">
          Genel Duyurular{announcements.length > 0 ? ` (${announcements.length})` : ""}
        </h1>
        <p className="mt-1 text-sm text-navy-700/70">
          <strong>{team.title}</strong> takımı için yönetim, danışman ve kaptan tarafından paylaşılan genel duyurular.
        </p>
      </div>

      <AnnouncementList
        db={db}
        team={team}
        emptyMessage="Takımınız için henüz genel duyuru paylaşılmadı."
      />
    </div>
  );
}
