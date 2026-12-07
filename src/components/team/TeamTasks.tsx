import { membersOf, pct, taskSummary, tasksOfTeam } from "@/lib/stats";
import type { TeamScope } from "@/lib/team-scope";
import { reviewForViewer, type Database, type Team } from "@/lib/types";
import { AdminTaskItem, TaskAssignForm } from "../AdminTasks";
import { Empty, StatCard } from "../ui";

/** Görevler sekmesi: atama formu, bekleyen ve tamamlanan görevler. */
export function TeamTasks({ db, team, scope }: { db: Database; team: Team; scope: TeamScope }) {
  const members = membersOf(db, team.id);
  const tasks = tasksOfTeam(db, team.id);
  const ts = taskSummary(tasks);
  const open = tasks.filter((t) => !t.done);
  const completed = tasks.filter((t) => t.done);
  const name = new Map(members.map((m) => [m.id, m.fullName]));
  const { updateTask, deleteTask, saveTaskReview, deleteTaskReview } = scope.actions;
  const owner = (memberId: string) => <span className="font-semibold text-navy-800">{name.get(memberId) ?? "?"}</span>;

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Bekleyen" value={ts.pending} />
        <StatCard label="Devam eden" value={ts.inProgress} />
        <StatCard label="Tamamlanan" value={ts.done} />
        <StatCard accent label="Ortalama ilerleme" value={pct(ts.progress)} hint={`${ts.total} görev`} />
      </div>

      <details className="card p-5" open={tasks.length === 0 && members.length > 0}>
        <summary className="cursor-pointer text-lg font-bold">+ Görev ata</summary>
        <div className="mt-4">
          {members.length === 0 ? (
            <p className="text-sm text-navy-700/60">Görev atamak için önce takıma üye ekleyin.</p>
          ) : (
            <TaskAssignForm
              action={scope.actions.assignTasks}
              targets={[
                { value: `team:${team.id}`, label: "Takımın tüm üyeleri" },
                ...members.map((m) => ({ value: `member:${m.id}`, label: m.fullName })),
              ]}
            />
          )}
        </div>
      </details>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-2 font-bold">Bekleyen ({open.length})</h2>
          {open.length === 0 ? (
            <Empty>Bekleyen görev yok.</Empty>
          ) : (
            <ul className="divide-y divide-navy-100">
              {open.map((t) => (
                <AdminTaskItem key={t.id} task={t} owner={owner(t.memberId)} updateTask={updateTask} deleteTask={deleteTask} />
              ))}
            </ul>
          )}
        </section>
        <section className="card p-5">
          <h2 className="mb-2 font-bold">Tamamlanan ({completed.length})</h2>
          {completed.length === 0 ? (
            <Empty>Henüz tamamlanan görev yok.</Empty>
          ) : (
            <ul className="divide-y divide-navy-100">
              {completed.map((t) => (
                <AdminTaskItem
                  key={t.id}
                  task={t}
                  owner={owner(t.memberId)}
                  updateTask={updateTask}
                  deleteTask={deleteTask}
                  myReview={reviewForViewer(t, scope.viewer)}
                  saveReview={saveTaskReview}
                  deleteReview={deleteTaskReview}
                />
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
