import Link from "next/link";
import { memberMarkAllNotificationsRead, memberMarkNotificationRead } from "@/app/actions/member";
import { SubmitButton } from "@/components/forms";
import { Empty } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { formatDateTime, notificationsOfMember, timeAgo } from "@/lib/stats";
import {
  advisorLabel,
  NOTIFICATION_KIND_LABELS,
  REPORT_AUTHOR_LABELS,
  type MemberNotification,
  type MemberNotificationKind,
  type ReportAuthor,
} from "@/lib/types";

export const metadata = { title: "Bildirimler" };

const KIND_BADGE: Record<MemberNotificationKind, string> = {
  task_assigned: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200",
  task_updated: "bg-accent-300/40 text-navy-900",
  task_deleted: "bg-red-50 text-red-700 ring-1 ring-red-200",
  review_added: "bg-sky-50 text-sky-800 ring-1 ring-sky-200",
  review_updated: "bg-sky-50 text-sky-800 ring-1 ring-sky-200",
  review_deleted: "bg-red-50 text-red-700 ring-1 ring-red-200",
  duty_updated: "bg-accent-300/40 text-navy-900",
};

const ROLE_BADGE: Record<ReportAuthor, string> = {
  admin: "bg-navy-100 text-navy-800",
  advisor: "bg-accent-300/40 text-navy-900",
  captain: "bg-emerald-50 text-emerald-800",
};

const TASK_KINDS = new Set<MemberNotificationKind>(["task_assigned", "task_updated", "task_deleted", "duty_updated"]);
const REVIEW_KINDS = new Set<MemberNotificationKind>(["review_added", "review_updated", "review_deleted"]);

export default async function MemberNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ filtre?: string }>;
}) {
  const { member, team, db } = await requireMember();
  const { filtre = "" } = await searchParams;
  const all = notificationsOfMember(db, member.id);
  const unreadCount = all.filter((n) => !n.readAt).length;
  const taskCount = all.filter((n) => TASK_KINDS.has(n.kind)).length;
  const reviewCount = all.filter((n) => REVIEW_KINDS.has(n.kind)).length;

  const shown = all.filter((n) => {
    if (filtre === "okunmamis") return !n.readAt;
    if (filtre === "gorev") return TASK_KINDS.has(n.kind);
    if (filtre === "degerlendirme") return REVIEW_KINDS.has(n.kind);
    return true;
  });

  const existingTaskIds = new Set(db.tasks.filter((t) => t.memberId === member.id).map((t) => t.id));
  const advisorById = new Map(db.advisors.map((a) => [a.id, advisorLabel(a)]));

  const actorDisplay = (n: MemberNotification) => {
    const roleLabel = REPORT_AUTHOR_LABELS[n.actorRole];
    const name =
      n.actorRole === "advisor"
        ? (n.actorId ? advisorById.get(n.actorId) : undefined) ?? n.actorName
        : n.actorRole === "captain"
          ? n.actorName ?? team.captainName
          : undefined;
    return name ? `${roleLabel} · ${name}` : roleLabel;
  };

  const chip = (key: string, label: string, count: number) => {
    const active = filtre === key;
    const href = key ? `/uye/bildirimler?filtre=${key}` : "/uye/bildirimler";
    return (
      <Link key={key || "all"} href={href} className={active ? "btn-accent text-xs" : "btn-ghost text-xs"}>
        {label} ({count})
      </Link>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900">Bildirim ve Denetim Paneli</h1>
          <p className="mt-1 text-sm text-navy-700/70">
            Görevlerinizde yapılan tüm atamalar, başlık/açıklama güncellemeleri, silme işlemleri ve tamamlanan görev değerlendirmeleri burada listelenir.
          </p>
        </div>
        {unreadCount > 0 && (
          <form action={memberMarkAllNotificationsRead}>
            <SubmitButton className="btn-ghost text-xs" pendingText="İşaretleniyor…">
              Tümünü okundu işaretle ({unreadCount})
            </SubmitButton>
          </form>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {chip("", "Tümü", all.length)}
        {chip("okunmamis", "Okunmamış", unreadCount)}
        {chip("gorev", "Görev değişiklikleri", taskCount)}
        {chip("degerlendirme", "Değerlendirmeler", reviewCount)}
      </div>

      {shown.length === 0 ? (
        <Empty>
          {all.length === 0
            ? "Henüz bildiriminiz yok. Görevlerinizde veya değerlendirmelerinizde bir değişiklik olduğunda burada görünecektir."
            : "Bu filtrede bildirim bulunamadı."}
        </Empty>
      ) : (
        <ul className="card divide-y divide-navy-100">
          {shown.map((n) => {
            const unread = !n.readAt;
            const hasTask = Boolean(n.taskId && existingTaskIds.has(n.taskId));
            return (
              <li
                key={n.id}
                className={`space-y-2 px-4 py-4 ${unread ? "bg-sky-50/60" : ""}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {unread && (
                      <span className="inline-block h-2 w-2 rounded-full bg-accent-500" aria-label="Okunmamış" />
                    )}
                    <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${KIND_BADGE[n.kind]}`}>
                      {NOTIFICATION_KIND_LABELS[n.kind]}
                    </span>
                    <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${ROLE_BADGE[n.actorRole]}`}>
                      {actorDisplay(n)}
                    </span>
                  </div>
                  <span className="text-navy-700/60" title={formatDateTime(n.at)}>
                    {timeAgo(n.at)} · {formatDateTime(n.at)}
                  </span>
                </div>

                <div className="text-sm font-semibold text-navy-900">{n.title}</div>

                {n.detail && (
                  <p className="rounded-lg border border-navy-100 bg-white/80 px-3 py-2 text-sm whitespace-pre-line text-navy-800">
                    {n.detail}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                  <div>
                    {hasTask && (
                      <Link href={`/uye#gorev-${n.taskId}`} className="font-semibold text-accent-700 hover:underline">
                        Göreve git →
                      </Link>
                    )}
                  </div>
                  {unread ? (
                    <form action={memberMarkNotificationRead}>
                      <input type="hidden" name="id" value={n.id} />
                      <SubmitButton className="btn-ghost py-1 text-xs" pendingText="İşaretleniyor…">
                        Okundu işaretle
                      </SubmitButton>
                    </form>
                  ) : (
                    <span className="text-navy-700/50" title={`Okunma: ${formatDateTime(n.readAt!)}`}>
                      Okundu
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
