import { groupTasks, membersOf, pct, taskSummary, tasksOfTeam } from "@/lib/stats";
import type { TeamScope } from "@/lib/team-scope";
import type { Database, Team } from "@/lib/types";
import { AdminTaskGroupList, TaskAssignForm } from "../AdminTasks";
import { Empty, StatCard } from "../ui";

/** Görevler sekmesi: atama formu, bekleyen ve tamamlanan görevler (aynı ad/açıklamadakiler tek kartta). */
export function TeamTasks({ db, team, scope }: { db: Database; team: Team; scope: TeamScope }) {
  const members = membersOf(db, team.id);
  const tasks = tasksOfTeam(db, team.id);
  const ts = taskSummary(tasks);
  const groups = groupTasks(tasks);
  const openGroups = groups.filter((g) => !g.allDone);
  const completedGroups = groups.filter((g) => g.allDone);
  const name = new Map(members.map((m) => [m.id, m.fullName]));
  const { updateTask, deleteTask, saveTaskReview, deleteTaskReview } = scope.actions;
  const memberNameOf = (memberId: string) => name.get(memberId) ?? "?";
  const captainNameOf = () => team.captainName;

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
          <h2 className="mb-3 font-bold">Bekleyen ({openGroups.length})</h2>
          {openGroups.length === 0 ? (
            <Empty>Bekleyen görev yok.</Empty>
          ) : (
            <AdminTaskGroupList
              groups={openGroups}
              viewer={scope.viewer}
              memberNameOf={memberNameOf}
              captainNameOf={captainNameOf}
              updateTask={updateTask}
              deleteTask={deleteTask}
              saveReview={saveTaskReview}
              deleteReview={deleteTaskReview}
            />
          )}
        </section>
        <section className="card p-5">
          <h2 className="mb-3 font-bold">Tamamlanan ({completedGroups.length})</h2>
          {completedGroups.length === 0 ? (
            <Empty>Henüz tamamlanan görev yok.</Empty>
          ) : (
            <AdminTaskGroupList
              groups={completedGroups}
              viewer={scope.viewer}
              memberNameOf={memberNameOf}
              captainNameOf={captainNameOf}
              updateTask={updateTask}
              deleteTask={deleteTask}
              saveReview={saveTaskReview}
              deleteReview={deleteTaskReview}
            />
          )}
        </section>
      </div>
    </div>
  );
}
