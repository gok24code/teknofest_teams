import Link from "next/link";
import { attendanceStudent, formatDate, membersOf, nextWeek, sessionsOf, today } from "@/lib/stats";
import type { TeamScope } from "@/lib/team-scope";
import { REPORT_AUTHOR_LABELS, UNIT_LABELS, type Database, type Session, type Team } from "@/lib/types";
import { AttendanceMatrix } from "../AttendanceMatrix";
import { AttendanceTaker } from "../AttendanceTaker";
import { ConfirmForm } from "../forms";
import { Empty, StatusDot } from "../ui";
import { SubHeader } from "./TeamHeader";

/** Yoklama sekmesi: yeni rapor, üye × hafta tablosu ve haftalık notlar. */
export function TeamAttendance({ db, team, scope }: { db: Database; team: Team; scope: TeamScope }) {
  const members = membersOf(db, team.id);
  const sessions = sessionsOf(db, team.id);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-navy-700/60">Düzenlemek için hafta başlığına tıklayın. Yeşil: geldi · Kırmızı: gelmedi · Sarı: izinli</p>
        <Link href={`${scope.base}/hafta/yeni`} className="btn-accent">+ {nextWeek(sessions)}. hafta raporu</Link>
      </div>

      <AttendanceMatrix
        team={team}
        members={members}
        sessions={sessions}
        sessionHref={(s) => `${scope.base}/hafta/${s.id}`}
        memberHref={(p) => `${scope.base}/uye/${p.id}`}
      />

      <section>
        <h2 className="mb-3 text-lg font-bold">Haftalık notlar</h2>
        {sessions.length === 0 ? (
          <Empty>Henüz haftalık rapor girilmedi.</Empty>
        ) : (
          <div className="space-y-3">
            {[...sessions].reverse().map((s, i) => (
              <details key={s.id} className="card p-4" open={i === 0}>
                <summary className="cursor-pointer font-semibold">
                  {s.week}. hafta · {formatDate(s.date)}
                  <span className="font-normal text-navy-700/70"> · {REPORT_AUTHOR_LABELS[s.takenBy]}{s.topic ? ` · ${s.topic}` : ""}</span>
                </summary>
                <ul className="mt-3 divide-y divide-navy-100">
                  {members.map((m) => (
                    <li key={m.id} className="flex items-start gap-3 py-2 text-sm">
                      <StatusDot status={s.attendance[m.id]} />
                      <div className="min-w-0">
                        <span className="font-semibold">{m.fullName}</span>{" "}
                        <span className="text-xs text-navy-700/60">({UNIT_LABELS[m.unit]})</span>
                        <div className="text-navy-700/80">{s.notes?.[m.id] || <span className="italic text-navy-700/40">Not girilmemiş</span>}</div>
                      </div>
                    </li>
                  ))}
                </ul>
                <Link href={`${scope.base}/hafta/${s.id}`} className="mt-2 inline-block text-sm font-semibold text-accent-700 hover:underline">Düzenle →</Link>
              </details>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/** Haftalık rapor girme/düzenleme ekranı (session verilmezse yeni rapor). */
export function WeekEditor({ db, team, session, scope }: { db: Database; team: Team; session?: Session; scope: TeamScope }) {
  const sessions = sessionsOf(db, team.id);
  const members = membersOf(db, team.id);
  const others = session ? sessions.filter((s) => s.id !== session.id) : sessions;
  const back = { href: `${scope.base}/yoklama`, label: "Yoklama" };

  if (!session && members.length === 0) {
    return (
      <>
        <SubHeader back={back} title="Haftalık rapor ekle" />
        <Empty>Rapor girmek için önce takıma <Link className="font-semibold text-accent-700" href={`${scope.base}/uyeler`}>üye ekleyin</Link>.</Empty>
      </>
    );
  }

  return (
    <>
      <SubHeader
        back={back}
        title={session ? `${session.week}. hafta raporu` : "Haftalık rapor ekle"}
        subtitle={session ? `${formatDate(session.date)}${session.topic ? ` · ${session.topic}` : ""} · Son düzenleyen: ${REPORT_AUTHOR_LABELS[session.takenBy]}` : undefined}
        actions={
          session && (
            <ConfirmForm action={scope.actions.deleteSession} hidden={{ id: session.id, teamId: team.id }} message="Bu haftanın raporu silinsin mi?">
              Raporu sil
            </ConfirmForm>
          )
        }
      />
      <AttendanceTaker
        teamId={team.id}
        sessionId={session?.id}
        initialWeek={session?.week ?? nextWeek(sessions)}
        initialDate={session?.date ?? today()}
        initialTopic={session?.topic}
        initialAttendance={session?.attendance}
        initialNotes={session?.notes}
        absenceLimit={team.absenceLimit}
        allowExcused
        sidebar
        students={members.map((s) => attendanceStudent(s, others))}
        save={scope.actions.saveSession}
        doneHref={`${scope.base}/yoklama`}
      />
    </>
  );
}
