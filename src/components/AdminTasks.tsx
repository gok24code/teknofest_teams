import type { FormAction, VoidAction } from "@/lib/team-scope";
import { formatDate, formatDateTime, type TaskGroup } from "@/lib/stats";
import { captainReviewForViewer, reviewForViewer, type ReviewViewer } from "@/lib/types";
import { ActionForm, SubmitButton } from "./forms";
import { TaskGroupCard, type TaskAssigneeItem } from "./TaskGroupCard";

/**
 * Görev atama formu. `targets` verilirse hedef seçici gösterilir; yoksa
 * `fixedTarget` ("member:<id>" gibi) gizli alan olarak gönderilir.
 */
export function TaskAssignForm({
  targets,
  fixedTarget,
  action,
}: {
  targets?: { value: string; label: string }[];
  fixedTarget?: string;
  action: FormAction;
}) {
  return (
    <ActionForm action={action} resetOnSuccess className="grid gap-4 sm:grid-cols-2">
      {fixedTarget ? (
        <input type="hidden" name="target" value={fixedTarget} />
      ) : (
        <div className="sm:col-span-2">
          <label className="label" htmlFor="target">Kime atansın? *</label>
          <select id="target" name="target" className="input" required defaultValue="">
            <option value="" disabled>Seçin</option>
            {targets?.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>
      )}
      <div className="sm:col-span-2">
        <label className="label" htmlFor="title">Başlık *</label>
        <input id="title" name="title" required className="input" />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="description">Açıklama</label>
        <textarea id="description" name="description" rows={3} className="input" />
      </div>
      <div className="sm:col-span-2"><SubmitButton>Görevi ata</SubmitButton></div>
    </ActionForm>
  );
}

/**
 * Gruplanmış görev kartları listesi (yönetim, danışman ve kaptan panellerinde ortak).
 * Değerlendirme yorumları sunucuda oturumdaki yetkiliye göre filtrelenir:
 * - Her yetkili kendi yorumunu görür ve düzenler.
 * - Danışman ve yönetim, kaptanın değerlendirme yorumunu da salt okunur olarak görür.
 */
export function AdminTaskGroupList({
  groups,
  viewer,
  memberNameOf,
  teamTitleOf,
  captainNameOf,
  showAssignee = true,
  updateTask,
  deleteTask,
  saveReview,
  deleteReview,
  className = "space-y-2",
}: {
  groups: TaskGroup[];
  viewer: ReviewViewer;
  memberNameOf: (memberId: string) => string;
  teamTitleOf?: (teamId: string) => string | undefined;
  captainNameOf?: (teamId: string) => string | undefined;
  showAssignee?: boolean;
  updateTask: FormAction;
  deleteTask: VoidAction;
  saveReview?: FormAction;
  deleteReview?: VoidAction;
  className?: string;
}) {
  return (
    <ul className={className}>
      {groups.map((g) => {
        const items: TaskAssigneeItem[] = g.tasks
          .map((t) => {
            const myReview = reviewForViewer(t, viewer);
            const captainReview = captainReviewForViewer(t, viewer);
            // Diğer yetkililerin gizli yorumları istemci yüküne asla serileştirilmesin.
            const { reviews: _reviews, ...safeTask } = t;
            void _reviews;
            return {
              task: safeTask,
              memberName: memberNameOf(t.memberId),
              teamTitle: teamTitleOf?.(t.teamId),
              captainName: captainNameOf?.(t.teamId),
              myReview,
              captainReview,
              assignedLabel: formatDate(t.assignedAt),
              completedLabel: t.completedAt ? formatDate(t.completedAt) : undefined,
              myReviewUpdatedLabel: myReview ? formatDateTime(myReview.updatedAt) : undefined,
              captainReviewUpdatedLabel: captainReview ? formatDateTime(captainReview.updatedAt) : undefined,
            };
          })
          .sort(
            (a, b) =>
              a.memberName.localeCompare(b.memberName, "tr") ||
              (a.teamTitle ?? "").localeCompare(b.teamTitle ?? "", "tr"),
          );

        return (
          <TaskGroupCard
            key={g.key}
            title={g.title}
            description={g.description}
            assignedLabel={formatDate(g.assignedAt)}
            completedLabel={g.completedAt ? formatDate(g.completedAt) : undefined}
            allDone={g.allDone}
            doneCount={g.doneCount}
            avgProgress={g.avgProgress}
            items={items}
            viewerRole={viewer.role}
            showAssignee={showAssignee}
            updateTask={updateTask}
            deleteTask={deleteTask}
            saveReview={saveReview}
            deleteReview={deleteReview}
          />
        );
      })}
    </ul>
  );
}
