import Link from "next/link";
import { formatDate, timeAgo } from "@/lib/stats";
import type { Activity, Database } from "@/lib/types";
import { Empty } from "./ui";

const ACTOR_STYLE: Record<Activity["actor"], string> = {
  admin: "bg-navy-100 text-navy-800",
  advisor: "bg-accent-300/40 text-navy-900",
  captain: "bg-emerald-50 text-emerald-800",
  member: "bg-sky-50 text-sky-800",
};

/** Aktivite kaydı listesi: kim, hangi takımda, ne yaptı, ne zaman. En yeniler üstte. */
export function ActivityFeed({
  db,
  entries,
  showTeam = true,
  empty = "Henüz kayıt yok.",
}: {
  db: Database;
  entries: Activity[];
  showTeam?: boolean;
  empty?: string;
}) {
  if (entries.length === 0) return <Empty>{empty}</Empty>;
  const teamTitle = new Map(db.teams.map((t) => [t.id, t.title]));
  const advisorName = new Map(db.advisors.map((a) => [a.id, a.fullName]));
  const memberName = new Map(db.members.map((m) => [m.id, m.fullName]));
  const who = (a: Activity) =>
    a.actor === "advisor"
      ? advisorName.get(a.actorId ?? "") ?? "Silinmiş danışman"
      : a.actor === "member"
        ? memberName.get(a.actorId ?? "") ?? "Üye"
        : a.actor === "captain"
          ? "Kaptan"
          : "Yönetim";

  return (
    <ul className="card divide-y divide-navy-100">
      {[...entries].reverse().map((a) => (
        <li key={a.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
          <div className="min-w-0">
            <span className={`mr-2 inline-block rounded px-1.5 py-0.5 text-[11px] font-semibold ${ACTOR_STYLE[a.actor]}`}>{who(a)}</span>
            {showTeam && a.teamId && (
              teamTitle.has(a.teamId) ? (
                <Link href={`/admin/takimlar/${a.teamId}`} className="font-semibold hover:text-accent-600">{teamTitle.get(a.teamId)}</Link>
              ) : (
                <span className="font-semibold text-navy-700/50">Silinmiş takım</span>
              )
            )}
            {showTeam && a.teamId && " · "}
            <span className="text-navy-700/90">{a.text}</span>
          </div>
          <span className="shrink-0 text-xs text-navy-700/60" title={formatDate(a.at)}>{timeAgo(a.at)}</span>
        </li>
      ))}
    </ul>
  );
}
