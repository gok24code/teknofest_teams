import type { FormAction, VoidAction } from "@/lib/team-scope";
import { announcementsOfTeam, formatDateTime, timeAgo } from "@/lib/stats";
import {
  advisorLabel,
  canManageAnnouncement,
  REPORT_AUTHOR_LABELS,
  type Announcement,
  type Database,
  type ReportAuthor,
  type ReviewViewer,
  type Team,
} from "@/lib/types";
import { ActionForm, ConfirmForm, SubmitButton } from "./forms";
import { Empty } from "./ui";

const ROLE_BADGE: Record<ReportAuthor, string> = {
  admin: "bg-navy-100 text-navy-800",
  advisor: "bg-accent-300/40 text-navy-900",
  captain: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200",
};

/** Duyuru yazarının rol ve (varsa) adını biçimlendirir. */
export function announcementAuthorLabel(
  a: Pick<Announcement, "authorRole" | "authorId" | "authorName">,
  team: Pick<Team, "captainName">,
  advisorById: Map<string, string>,
): string {
  const roleLabel = REPORT_AUTHOR_LABELS[a.authorRole];
  const name =
    a.authorRole === "advisor"
      ? (a.authorId ? advisorById.get(a.authorId) : undefined) ?? a.authorName
      : a.authorRole === "captain"
        ? a.authorName ?? team.captainName
        : undefined;
  return name ? `${roleLabel} · ${name}` : roleLabel;
}

/** Yeni genel duyuru oluşturma formu (admin, danışman ve kaptan panellerinde ortak). */
export function AnnouncementForm({
  action,
  teamId,
}: {
  action: FormAction;
  /** Admin ve danışman formlarında gönderilir; kaptan oturumdan alındığı için gerekmez. */
  teamId?: string;
}) {
  return (
    <ActionForm action={action} resetOnSuccess className="space-y-4">
      {teamId && <input type="hidden" name="teamId" value={teamId} />}
      <div>
        <label className="label" htmlFor="announcement-title">Başlık *</label>
        <input
          id="announcement-title"
          name="title"
          required
          maxLength={200}
          placeholder="Örn. Haftalık toplantı saati değişikliği"
          className="input"
        />
      </div>
      <div>
        <label className="label" htmlFor="announcement-body">Duyuru metni *</label>
        <textarea
          id="announcement-body"
          name="body"
          required
          maxLength={5000}
          rows={4}
          placeholder="Takım üyelerine iletilecek duyuru detaylarını yazın…"
          className="input"
        />
      </div>
      <label className="flex cursor-pointer items-center gap-2 text-sm text-navy-800">
        <input type="checkbox" name="pinned" className="h-4 w-4 rounded accent-accent-600" />
        <span>Üste sabitle</span>
      </label>
      <div>
        <SubmitButton pendingText="Yayınlanıyor…">Duyuru yayınla</SubmitButton>
      </div>
    </ActionForm>
  );
}

/**
 * Takıma özel duyuru listesi.
 * `viewer`, `updateAction` ve `deleteAction` verilirse yetkilinin hiyerarşisine
 * göre yönetebileceği duyurularda düzenleme ve silme kontrolleri gösterilir.
 */
export function AnnouncementList({
  db,
  team,
  viewer,
  updateAction,
  deleteAction,
  emptyMessage = "Bu takım için henüz genel duyuru paylaşılmadı.",
}: {
  db: Database;
  team: Team;
  viewer?: ReviewViewer;
  updateAction?: FormAction;
  deleteAction?: VoidAction;
  emptyMessage?: string;
}) {
  const announcements = announcementsOfTeam(db, team.id);
  if (announcements.length === 0) return <Empty>{emptyMessage}</Empty>;

  const advisorById = new Map(db.advisors.map((a) => [a.id, advisorLabel(a)]));

  return (
    <ul className="space-y-3">
      {announcements.map((a) => {
        const edited = a.updatedAt !== a.createdAt;
        const canManage = Boolean(viewer && updateAction && deleteAction && canManageAnnouncement(a, viewer));
        const authorText = announcementAuthorLabel(a, team, advisorById);

        return (
          <li
            key={a.id}
            id={`duyuru-${a.id}`}
            className={`card scroll-mt-24 p-4 sm:p-5 ${a.pinned ? "border-accent-400/70 bg-accent-300/5" : ""}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                {a.pinned && (
                  <span className="rounded bg-accent-500 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                    Sabitli
                  </span>
                )}
                <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${ROLE_BADGE[a.authorRole]}`}>
                  {authorText}
                </span>
              </div>
              <span className="text-navy-700/60" title={formatDateTime(a.createdAt)}>
                {timeAgo(a.createdAt)} · {formatDateTime(a.createdAt)}
                {edited ? " (düzenlendi)" : ""}
              </span>
            </div>

            <h3 className="mt-2.5 text-base font-bold break-words text-navy-900">{a.title}</h3>
            <p className="mt-1.5 text-sm whitespace-pre-line break-words text-navy-800">{a.body}</p>

            {canManage && updateAction && deleteAction && (
              <div className="mt-4 border-t border-navy-100 pt-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <details className="min-w-0 flex-1">
                    <summary className="inline-block cursor-pointer text-xs font-semibold text-accent-700 hover:underline">
                      Düzenle
                    </summary>
                    <ActionForm
                      key={`${a.id}-${a.updatedAt}`}
                      action={updateAction}
                      className="mt-3 space-y-3 rounded-xl border border-navy-100 bg-navy-50/50 p-3"
                    >
                      <input type="hidden" name="id" value={a.id} />
                      <div>
                        <label className="label" htmlFor={`edit-title-${a.id}`}>Başlık *</label>
                        <input
                          id={`edit-title-${a.id}`}
                          name="title"
                          required
                          maxLength={200}
                          defaultValue={a.title}
                          className="input"
                        />
                      </div>
                      <div>
                        <label className="label" htmlFor={`edit-body-${a.id}`}>Duyuru metni *</label>
                        <textarea
                          id={`edit-body-${a.id}`}
                          name="body"
                          required
                          maxLength={5000}
                          rows={4}
                          defaultValue={a.body}
                          className="input"
                        />
                      </div>
                      <label className="flex cursor-pointer items-center gap-2 text-sm text-navy-800">
                        <input
                          type="checkbox"
                          name="pinned"
                          defaultChecked={Boolean(a.pinned)}
                          className="h-4 w-4 rounded accent-accent-600"
                        />
                        <span>Üste sabitle</span>
                      </label>
                      <div>
                        <SubmitButton className="btn-navy text-xs" pendingText="Kaydediliyor…">
                          Değişiklikleri kaydet
                        </SubmitButton>
                      </div>
                    </ActionForm>
                  </details>

                  <ConfirmForm
                    action={deleteAction}
                    hidden={{ id: a.id }}
                    message="Bu duyuru silinsin mi? Takım üyeleri artık bu duyuruyu göremeyecek."
                    className="btn-danger py-1 text-xs"
                  >
                    Sil
                  </ConfirmForm>
                </div>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
