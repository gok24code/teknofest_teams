import { formatDate, memberStats, pct, sessionsOf, taskSummary, tasksOfMember, type TaskGroup } from "@/lib/stats";
import type { TeamScope } from "@/lib/team-scope";
import { UNIT_LABELS, type Database, type Member, type Team } from "@/lib/types";
import { AdminTaskGroupList, TaskAssignForm } from "../AdminTasks";
import { ActionForm, ConfirmForm, SubmitButton } from "../forms";
import { MemberEditForm } from "../MemberEditForm";
import { AbsenceBadge, RateBar, StatCard, StatusDot } from "../ui";
import { SubHeader } from "./TeamHeader";

/** Üye detayı: katılım, görevler, haftalık notlar, bilgileri düzenleme ve silme. */
export function MemberDetail({ db, team, member: p, scope }: { db: Database; team: Team; member: Member; scope: TeamScope }) {
  const sessions = sessionsOf(db, team.id);
  const stats = memberStats(sessions, p.id);
  const tasks = tasksOfMember(db, p.id);
  const ts = taskSummary(tasks);
  const { actions } = scope;

  return (
    <>
      <SubHeader
        back={{ href: `${scope.base}/uyeler`, label: "Üyeler" }}
        title={p.fullName}
        subtitle={[UNIT_LABELS[p.unit], p.studentNo, p.department, p.email, p.phone].filter(Boolean).join(" · ") || "Ek bilgi girilmemiş"}
      />

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Geldi" value={stats.present} hint="hafta" />
        <StatCard label="Gelmedi" value={<span className={stats.absent > team.absenceLimit ? "text-red-600" : ""}>{stats.absent}</span>} hint={`sınır: ${team.absenceLimit}`} />
        <StatCard label="İzinli" value={stats.excused} />
        <StatCard accent label="Katılım" value={pct(stats.rate)} />
      </div>

      <div className="card mb-8 p-5">
        <h2 className="mb-1 text-lg font-bold">Uygulama planındaki görevi</h2>
        <p className="text-sm text-navy-700/80">{p.duty || <span className="italic text-navy-700/40">Görev girilmemiş</span>}</p>
      </div>

      <div className="card mb-8 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Görevler</h2>
          <span className="text-sm text-navy-700/70">
            {ts.pending} bekleyen · {ts.inProgress} devam eden · {ts.done} tamamlanan · ortalama {pct(ts.progress)}
          </span>
        </div>
        {tasks.length === 0 ? (
          <p className="mb-4 text-sm text-navy-700/60">Bu üyeye henüz görev atanmadı.</p>
        ) : (
          <AdminTaskGroupList
            groups={tasks.map(
              (t): TaskGroup => ({
                key: t.id,
                title: t.title.trim(),
                description: t.description?.trim() || undefined,
                assignedAt: t.assignedAt,
                completedAt: t.done ? t.completedAt : undefined,
                tasks: [t],
                allDone: t.done,
                doneCount: t.done ? 1 : 0,
                avgProgress: t.progress,
              }),
            )}
            viewer={scope.viewer}
            memberNameOf={() => p.fullName}
            captainNameOf={() => team.captainName}
            showAssignee={false}
            updateTask={actions.updateTask}
            deleteTask={actions.deleteTask}
            saveReview={actions.saveTaskReview}
            deleteReview={actions.deleteTaskReview}
            className="mb-4 space-y-2"
          />
        )}
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-accent-700">Yeni görev ata</summary>
          <div className="mt-4"><TaskAssignForm fixedTarget={`member:${p.id}`} action={actions.assignTasks} /></div>
        </details>
        {!p.studentNo && (
          <p className="mt-4 rounded-lg border border-accent-400 bg-accent-300/20 px-3 py-2 text-sm">
            Öğrenci numarası girilmemiş; üye panele giriş yapabilmek için numara gereklidir.
          </p>
        )}
      </div>

      <div className="card mb-8 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Hafta hafta katılım ve notlar</h2>
          <div className="flex items-center gap-4">
            <RateBar rate={stats.rate} />
            <AbsenceBadge count={stats.absent} limit={team.absenceLimit} />
          </div>
        </div>
        {sessions.length === 0 ? (
          <p className="text-sm text-navy-700/60">Henüz rapor girilmedi.</p>
        ) : (
          <ul className="divide-y divide-navy-100">
            {[...sessions].reverse().map((s) => (
              <li key={s.id} className="flex items-start gap-3 py-2 text-sm">
                <StatusDot status={s.attendance[p.id]} />
                <div className="min-w-0">
                  <span className="font-semibold">{s.week}. hafta</span>{" "}
                  <span className="text-xs text-navy-700/60">{formatDate(s.date)}{s.topic ? ` · ${s.topic}` : ""}</span>
                  <div className="text-navy-700/80">{s.notes?.[p.id] || <span className="italic text-navy-700/40">Not girilmemiş</span>}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="card p-5">
          <h2 className="mb-4 text-lg font-bold">Bilgileri düzenle</h2>
          <MemberEditForm member={p} action={actions.updateMember} />
        </div>
        <div className="space-y-6">
          <div className="card p-5">
            <div className="mb-1 flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold">Üye şifresi</h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  p.passwordHash ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-navy-100 text-navy-700"
                }`}
              >
                {p.passwordHash ? "Kişisel şifre" : "Ortak şifre"}
              </span>
            </div>
            <p className="mb-4 text-sm text-navy-700/60">
              {p.passwordHash
                ? "Üye kendi kişisel şifresini belirledi. Şifresini unuttuysa takımın ortak geçici üye şifresine sıfırlayabilirsiniz; üyenin açık oturumları kapanır."
                : team.memberPasswordHash
                  ? "Üye henüz kendi şifresini özelleştirmedi; takımın ortak üye şifresiyle giriş yapıyor."
                  : "Takım için henüz ortak üye şifresi belirlenmemiş; belirlenene kadar üye giriş yapamaz."}
            </p>
            <ActionForm
              action={actions.resetSingleMemberPassword}
              confirmMessage={`${p.fullName} için kişisel şifre sıfırlanıp takımın ortak üye şifresine döndürülsün mü?`}
            >
              <input type="hidden" name="id" value={p.id} />
              {p.passwordHash && (
                team.memberPasswordHash ? (
                  <SubmitButton className="btn-navy w-full" pendingText="Sıfırlanıyor…">
                    Ortak şifreye sıfırla
                  </SubmitButton>
                ) : (
                  <p className="rounded-lg border border-accent-400 bg-accent-300/20 px-3 py-2 text-xs text-navy-900">
                    Takım için henüz ortak üye şifresi belirlenmemiş. Önce takım şifrelerinden ortak üye şifresi belirleyin.
                  </p>
                )
              )}
            </ActionForm>
          </div>
          <div className="card p-5">
            <h2 className="mb-1 text-lg font-bold text-red-700">Üyeyi sil</h2>
            <p className="mb-4 text-sm text-navy-700/60">Kişi bu takımdan silinir; görevleri ve bu takımdaki rapor kayıtları da silinir.</p>
            <ConfirmForm action={actions.deleteMember} hidden={{ id: p.id, redirect: "1" }} message={`${p.fullName} silinsin mi?`}>
              Üyeyi sil
            </ConfirmForm>
          </div>
        </div>
      </div>
    </>
  );
}
