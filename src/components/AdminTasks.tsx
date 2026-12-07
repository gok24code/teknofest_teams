import type { FormAction, VoidAction } from "@/lib/team-scope";
import { formatDate, formatDateTime } from "@/lib/stats";
import { TASK_STATUS_LABELS, taskStatus, type Task, type TaskReview } from "@/lib/types";
import { ActionForm, ConfirmForm, SubmitButton } from "./forms";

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
        <input id="title" name="title" required maxLength={150} className="input" />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="description">Açıklama</label>
        <textarea id="description" name="description" rows={3} maxLength={1000} className="input" />
      </div>
      <div className="sm:col-span-2"><SubmitButton>Görevi ata</SubmitButton></div>
    </ActionForm>
  );
}

/** Yönetim/danışman/kaptan görünümü: görev, üyenin bildirdiği ilerleme/not, gizli değerlendirme ve düzenle/sil. */
export function AdminTaskItem({
  task,
  owner,
  updateTask,
  deleteTask,
  myReview,
  saveReview,
  deleteReview,
}: {
  task: Task;
  owner?: React.ReactNode;
  updateTask: FormAction;
  deleteTask: VoidAction;
  /** Yalnızca oturumdaki yetkiliye ait değerlendirme yorumu (sunucuda filtrelenmiş). */
  myReview?: TaskReview;
  saveReview?: FormAction;
  deleteReview?: VoidAction;
}) {
  const status = taskStatus(task);
  const bar = task.done ? "bg-emerald-500" : "bg-accent-500";
  const edited = myReview ? myReview.updatedAt !== myReview.createdAt : false;
  return (
    <li className="space-y-2 py-4">
      <div className="min-w-0">
        <div className="font-semibold">{task.title}</div>
        <div className="text-xs text-navy-700/60">
          {owner}{owner ? " · " : ""}Atanma: {formatDate(task.assignedAt)} · {TASK_STATUS_LABELS[status]}
          {task.completedAt ? ` (${formatDate(task.completedAt)})` : ""}
        </div>
      </div>
      {task.description && <p className="text-sm whitespace-pre-line text-navy-700/80">{task.description}</p>}
      <div className="flex items-center gap-2">
        <div className="h-2 w-40 overflow-hidden rounded-full bg-navy-100">
          <div className={`h-full ${bar}`} style={{ width: `${task.progress}%` }} />
        </div>
        <span className="text-xs font-semibold tabular-nums text-navy-700">%{task.progress}</span>
      </div>
      {task.completionNote && <p className="text-sm italic text-navy-700/70">Üye notu: {task.completionNote}</p>}
      {task.done && saveReview && deleteReview && (
        myReview ? (
          <div className="rounded-xl border border-navy-100 bg-navy-50/50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-navy-900">Değerlendirme yorumum</span>
                <span className="rounded-full bg-navy-100 px-2 py-0.5 text-[11px] font-medium text-navy-700">
                  Yalnızca size ve üyeye görünür
                </span>
              </div>
              <span className="text-navy-700/60">
                {formatDateTime(myReview.updatedAt)}{edited ? " (düzenlendi)" : ""}
              </span>
            </div>
            <p className="mt-1.5 text-sm whitespace-pre-line text-navy-900">{myReview.comment}</p>
            <details className="mt-2">
              <summary className="cursor-pointer text-xs font-semibold text-navy-600 hover:text-accent-600">
                Yorumu düzenle / sil
              </summary>
              <div className="mt-2 grid gap-3 lg:grid-cols-[1fr_auto]">
                <ActionForm action={saveReview} className="space-y-2">
                  <input type="hidden" name="taskId" value={task.id} />
                  <textarea
                    name="comment"
                    rows={3}
                    defaultValue={myReview.comment}
                    required
                    maxLength={1000}
                    placeholder="Değerlendirme yorumunuz..."
                    className="input"
                    aria-label="Değerlendirme yorumu"
                  />
                  <div><SubmitButton>Yorumu güncelle</SubmitButton></div>
                </ActionForm>
                <ConfirmForm action={deleteReview} hidden={{ taskId: task.id }} message="Değerlendirme yorumu silinsin mi?">
                  Yorumu sil
                </ConfirmForm>
              </div>
            </details>
          </div>
        ) : (
          <details className="rounded-xl border border-dashed border-navy-100 bg-navy-50/30 px-3 py-2">
            <summary className="cursor-pointer text-sm font-semibold text-accent-700 hover:text-accent-600">
              + Değerlendirme yorumu yaz
            </summary>
            <p className="mt-2 mb-2 text-xs text-navy-700/70">
              Bu yorum yalnızca sizin ve görevin sahibi üye tarafından görülür; diğer yetkililer göremez.
            </p>
            <ActionForm action={saveReview} resetOnSuccess className="space-y-2">
              <input type="hidden" name="taskId" value={task.id} />
              <textarea
                name="comment"
                rows={3}
                required
                maxLength={1000}
                placeholder="Tamamlanan görev hakkında değerlendirme yorumunuzu yazın..."
                className="input"
                aria-label="Değerlendirme yorumu"
              />
              <div><SubmitButton>Değerlendirmeyi kaydet</SubmitButton></div>
            </ActionForm>
          </details>
        )
      )}
      <details>
        <summary className="cursor-pointer text-sm font-medium text-navy-600 hover:text-accent-600">Düzenle / sil</summary>
        <div className="mt-3 grid gap-4 lg:grid-cols-[1fr_auto]">
          <ActionForm action={updateTask} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="id" value={task.id} />
            <input name="title" defaultValue={task.title} required maxLength={150} placeholder="Başlık" className="input sm:col-span-2" aria-label="Başlık" />
            <textarea name="description" rows={2} defaultValue={task.description} maxLength={1000} placeholder="Açıklama" className="input sm:col-span-2" aria-label="Açıklama" />
            <div className="sm:col-span-2"><SubmitButton>Kaydet</SubmitButton></div>
          </ActionForm>
          <ConfirmForm action={deleteTask} hidden={{ id: task.id }} message="Görev silinsin mi?">Sil</ConfirmForm>
        </div>
      </details>
    </li>
  );
}
