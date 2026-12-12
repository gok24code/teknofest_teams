"use client";

import { useState } from "react";
import type { FormAction, VoidAction } from "@/lib/team-scope";
import { TASK_STATUS_LABELS, taskStatus, type ReportAuthor, type Task, type TaskReview } from "@/lib/types";
import { ActionForm, ConfirmForm, SubmitButton } from "./forms";

export type SafeTask = Omit<Task, "reviews">;

export interface TaskAssigneeItem {
  task: SafeTask;
  memberName: string;
  teamTitle?: string;
  captainName?: string;
  myReview?: TaskReview;
  captainReview?: TaskReview;
  assignedLabel: string;
  completedLabel?: string;
  myReviewUpdatedLabel?: string;
  captainReviewUpdatedLabel?: string;
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden="true"
      className={`h-4 w-4 shrink-0 text-navy-700/60 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
    >
      <path
        fillRule="evenodd"
        d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

/** Tıklama ile açılıp kapanabilen kapsüllenmiş bölüm. */
function Capsule({
  title,
  meta,
  defaultOpen = false,
  open: controlledOpen,
  onToggle,
  children,
}: {
  title: string;
  meta?: React.ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onToggle?: () => void;
  children: React.ReactNode;
}) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = controlledOpen ?? internalOpen;
  const toggle = onToggle ?? (() => setInternalOpen((v) => !v));
  return (
    <div className="overflow-hidden rounded-xl border border-navy-100 bg-navy-50/40">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-xs font-semibold text-navy-800 transition hover:bg-navy-50"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="shrink-0">{title}</span>
          {meta}
        </div>
        <Chevron open={open} />
      </button>
      {open && <div className="border-t border-navy-100 bg-white px-3 py-2.5">{children}</div>}
    </div>
  );
}

/** Tamamlanmış görevde kaptan yorumu (danışman/admin için) + yetkilinin kendi değerlendirmesi. */
function TaskReviewSection({
  item,
  viewerRole,
  saveReview,
  deleteReview,
}: {
  item: TaskAssigneeItem;
  viewerRole: ReportAuthor;
  saveReview: FormAction;
  deleteReview: VoidAction;
}) {
  const { task, myReview, captainReview, captainName, myReviewUpdatedLabel, captainReviewUpdatedLabel } = item;
  const myEdited = myReview ? myReview.updatedAt !== myReview.createdAt : false;
  const captainEdited = captainReview ? captainReview.updatedAt !== captainReview.createdAt : false;
  const captainAuthor = captainReview?.authorName || captainName;
  const isCaptain = viewerRole === "captain";
  const visibilityBadge = isCaptain ? "Üye, danışman ve yönetime görünür" : "Yalnızca size ve üyeye görünür";
  const visibilityHint = isCaptain
    ? "Bu yorum görevin sahibi üye, danışman ve yönetim tarafından görülür."
    : "Bu yorum yalnızca sizin ve görevin sahibi üye tarafından görülür; diğer yetkililer göremez.";

  return (
    <div className="space-y-2.5">
      {captainReview && !isCaptain && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-900">
                Kaptan değerlendirmesi
              </span>
              {captainAuthor && <span className="font-semibold text-navy-800">{captainAuthor}</span>}
            </div>
            {captainReviewUpdatedLabel && (
              <span className="text-navy-700/60">
                {captainReviewUpdatedLabel}{captainEdited ? " (düzenlendi)" : ""}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-sm whitespace-pre-line break-words text-navy-900">{captainReview.comment}</p>
        </div>
      )}

      {myReview ? (
        <div className="rounded-xl border border-navy-100 bg-navy-50/50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-navy-900">Değerlendirme yorumum</span>
              <span className="rounded-full bg-navy-100 px-2 py-0.5 text-[11px] font-medium text-navy-700">
                {visibilityBadge}
              </span>
            </div>
            {myReviewUpdatedLabel && (
              <span className="text-navy-700/60">
                {myReviewUpdatedLabel}{myEdited ? " (düzenlendi)" : ""}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-sm whitespace-pre-line break-words text-navy-900">{myReview.comment}</p>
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
          <p className="mt-2 mb-2 text-xs text-navy-700/70">{visibilityHint}</p>
          <ActionForm action={saveReview} resetOnSuccess className="space-y-2">
            <input type="hidden" name="taskId" value={task.id} />
            <textarea
              name="comment"
              rows={3}
              required
              placeholder="Tamamlanan görev hakkında değerlendirme yorumunuzu yazın..."
              className="input"
              aria-label="Değerlendirme yorumu"
            />
            <div><SubmitButton>Değerlendirmeyi kaydet</SubmitButton></div>
          </ActionForm>
        </details>
      )}
    </div>
  );
}

/** Görevi düzenleme ve silme için açılır/kapanır alan. */
function TaskEditControls({
  task,
  updateTask,
  deleteTask,
  label = "Düzenle / sil",
}: {
  task: SafeTask;
  updateTask: FormAction;
  deleteTask: VoidAction;
  label?: string;
}) {
  return (
    <details>
      <summary className="cursor-pointer text-xs font-semibold text-navy-600 hover:text-accent-600">{label}</summary>
      <div className="mt-2.5 grid gap-4 lg:grid-cols-[1fr_auto]">
        <ActionForm action={updateTask} className="grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="id" value={task.id} />
          <input name="title" defaultValue={task.title} required placeholder="Başlık" className="input sm:col-span-2" aria-label="Başlık" />
          <textarea name="description" rows={2} defaultValue={task.description} placeholder="Açıklama" className="input sm:col-span-2" aria-label="Açıklama" />
          <div className="sm:col-span-2"><SubmitButton>Kaydet</SubmitButton></div>
        </ActionForm>
        <ConfirmForm action={deleteTask} hidden={{ id: task.id }} message="Görev silinsin mi?">Sil</ConfirmForm>
      </div>
    </details>
  );
}

/**
 * Aynı başlık ve açıklamadaki görevleri tek kartta toplar.
 * Görev kartı ve içindeki açıklama, üye(ler) ve görev notları kapsüllenmiş ve
 * tıklama ile aç-kapa sistemlidir. Ortak görevlerde kişinin adına tıklandığında
 * o kişinin tamamlama yüzdesi, tamamlama açıklaması ve (tamamlandıysa) değerlendirmeleri
 * görevin altında açılır.
 */
export function TaskGroupCard({
  title,
  description,
  assignedLabel,
  completedLabel,
  allDone,
  doneCount,
  avgProgress,
  items,
  viewerRole,
  showAssignee = true,
  updateTask,
  deleteTask,
  saveReview,
  deleteReview,
}: {
  title: string;
  description?: string;
  assignedLabel: string;
  completedLabel?: string;
  allDone: boolean;
  doneCount: number;
  avgProgress: number;
  items: TaskAssigneeItem[];
  viewerRole: ReportAuthor;
  showAssignee?: boolean;
  updateTask: FormAction;
  deleteTask: VoidAction;
  saveReview?: FormAction;
  deleteReview?: VoidAction;
}) {
  const [cardOpen, setCardOpen] = useState(false);
  const [assigneesOpen, setAssigneesOpen] = useState(true);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const isShared = items.length > 1;
  const single = items[0];
  const singleStatus = taskStatus(single.task);
  const selectedItem = isShared && selectedTaskId ? items.find((x) => x.task.id === selectedTaskId) : undefined;

  const captainReviewCount = items.filter((x) => Boolean(x.captainReview)).length;
  const noteItems = items.filter((x) => Boolean(x.task.completionNote));
  const reviewItems = items.filter((x) => Boolean(x.captainReview || x.myReview));
  const anyNotesOrReviews = items.filter((x) => Boolean(x.task.completionNote || x.captainReview || x.myReview));

  const progressPillClass = allDone
    ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
    : avgProgress > 0
      ? "bg-accent-300/25 text-accent-700 ring-1 ring-accent-300"
      : "bg-navy-100 text-navy-700";

  return (
    <li className="py-2 first:pt-0 last:pb-0">
      <div className="overflow-hidden rounded-xl border border-navy-100 bg-white transition hover:border-navy-600/30">
        <button
          type="button"
          onClick={() => setCardOpen((v) => !v)}
          aria-expanded={cardOpen}
          className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-navy-50/50"
        >
          <div className="min-w-0 flex-1">
            <div className="font-semibold break-words text-navy-900">{title}</div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-navy-700/60">
              {isShared ? (
                <>
                  <span className="font-semibold text-navy-800">{items.length} kişi</span>
                  <span>·</span>
                  <span>{doneCount}/{items.length} tamamlandı</span>
                  <span>·</span>
                  <span>Atanma: {assignedLabel}</span>
                  {completedLabel && <span>· Tamamlanma: {completedLabel}</span>}
                </>
              ) : (
                <>
                  {showAssignee && (
                    <>
                      <span className="font-semibold text-navy-800">{single.memberName}</span>
                      {single.teamTitle && <span>· {single.teamTitle}</span>}
                      <span>·</span>
                    </>
                  )}
                  <span>Atanma: {single.assignedLabel}</span>
                  <span>·</span>
                  <span>
                    {TASK_STATUS_LABELS[singleStatus]}
                    {single.completedLabel ? ` (${single.completedLabel})` : ""}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {captainReviewCount > 0 && viewerRole !== "captain" && (
              <span className="hidden rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200 sm:inline-block">
                {isShared ? `${captainReviewCount} kaptan yorumu` : "Kaptan yorumu"}
              </span>
            )}
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${progressPillClass}`}>
              {isShared ? `Ort. %${avgProgress}` : `%${single.task.progress}`}
            </span>
            <Chevron open={cardOpen} />
          </div>
        </button>

        {cardOpen && (
          <div className="space-y-2.5 border-t border-navy-100 bg-navy-50/20 p-3">
            {description && (
              <Capsule
                title="Açıklama"
                meta={
                  <span className="max-w-[220px] truncate font-normal text-navy-700/60 sm:max-w-md">
                    {description}
                  </span>
                }
              >
                <p className="text-sm whitespace-pre-line break-words text-navy-800">{description}</p>
              </Capsule>
            )}

            {isShared ? (
              <Capsule
                title={`Görevin tanımlandığı kişiler (${items.length})`}
                meta={
                  <span className="font-normal text-navy-700/60">
                    {doneCount}/{items.length} tamamlandı · Ort. %{avgProgress}
                  </span>
                }
                open={assigneesOpen}
                onToggle={() => setAssigneesOpen((v) => !v)}
              >
                <p className="mb-2 text-xs text-navy-700/60">
                  Tamamlama yüzdesini ve bıraktıysa tamamlama açıklamasını görmek için kişinin adına tıklayın.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {items.map((item) => {
                    const selected = selectedTaskId === item.task.id;
                    const dotClass = item.task.done
                      ? "bg-emerald-500"
                      : item.task.progress > 0
                        ? "bg-accent-500"
                        : "bg-navy-600/35";
                    return (
                      <button
                        key={item.task.id}
                        type="button"
                        onClick={() => setSelectedTaskId((prev) => (prev === item.task.id ? null : item.task.id))}
                        aria-pressed={selected}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? "border-accent-500 bg-accent-300/20 text-navy-950 ring-1 ring-accent-400"
                            : "border-navy-100 bg-navy-50/40 text-navy-800 hover:border-accent-400 hover:bg-white"
                        }`}
                      >
                        <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} aria-hidden="true" />
                        <span>{item.memberName}</span>
                        {item.teamTitle && <span className="font-normal text-navy-700/60">· {item.teamTitle}</span>}
                        <span className="rounded bg-white/80 px-1.5 py-0.5 text-[11px] tabular-nums text-navy-700 ring-1 ring-navy-100">
                          %{item.task.progress}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {selectedItem && (
                  <div className="mt-3 space-y-3 rounded-xl border border-accent-400/50 bg-navy-50/40 p-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-navy-900">
                          {selectedItem.memberName}
                          {selectedItem.teamTitle && (
                            <span className="ml-1.5 text-xs font-normal text-navy-700/60">· {selectedItem.teamTitle}</span>
                          )}
                        </div>
                        <div className="text-xs text-navy-700/60">
                          Atanma: {selectedItem.assignedLabel} · {TASK_STATUS_LABELS[taskStatus(selectedItem.task)]}
                          {selectedItem.completedLabel ? ` (${selectedItem.completedLabel})` : ""}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedTaskId(null)}
                        className="cursor-pointer rounded-md px-2 py-1 text-xs font-semibold text-navy-600 hover:bg-white hover:text-navy-900"
                      >
                        Kapat ×
                      </button>
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between text-xs font-semibold text-navy-700">
                        <span>Tamamlama yüzdesi</span>
                        <span className="tabular-nums">%{selectedItem.task.progress}</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-navy-100">
                        <div
                          className={`h-full ${selectedItem.task.done ? "bg-emerald-500" : "bg-accent-500"}`}
                          style={{ width: `${selectedItem.task.progress}%` }}
                        />
                      </div>
                    </div>

                    {selectedItem.task.completionNote ? (
                      <div className="rounded-lg border border-navy-100 bg-white p-2.5">
                        <div className="mb-1 text-[11px] font-semibold tracking-wide text-navy-700/60 uppercase">
                          Tamamlama açıklaması
                        </div>
                        <p className="text-sm whitespace-pre-line break-words text-navy-900">
                          {selectedItem.task.completionNote}
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs italic text-navy-700/50">Tamamlama açıklaması bırakılmadı.</p>
                    )}

                    {selectedItem.task.done && saveReview && deleteReview && (
                      <TaskReviewSection
                        item={selectedItem}
                        viewerRole={viewerRole}
                        saveReview={saveReview}
                        deleteReview={deleteReview}
                      />
                    )}

                    <TaskEditControls
                      task={selectedItem.task}
                      updateTask={updateTask}
                      deleteTask={deleteTask}
                      label={`${selectedItem.memberName} için görevi düzenle / sil`}
                    />
                  </div>
                )}
              </Capsule>
            ) : (
              <Capsule
                title={showAssignee ? "Üye ve ilerleme" : "İlerleme durumu"}
                meta={
                  <span className="font-normal text-navy-700/60">
                    {showAssignee ? `${single.memberName} · ` : ""}%{single.task.progress} · {TASK_STATUS_LABELS[singleStatus]}
                  </span>
                }
                defaultOpen
              >
                <div className="space-y-2">
                  {showAssignee && (
                    <div className="text-sm font-semibold text-navy-900">
                      {single.memberName}
                      {single.teamTitle && <span className="ml-1.5 text-xs font-normal text-navy-700/60">· {single.teamTitle}</span>}
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-44 max-w-full overflow-hidden rounded-full bg-navy-100">
                      <div
                        className={`h-full ${single.task.done ? "bg-emerald-500" : "bg-accent-500"}`}
                        style={{ width: `${single.task.progress}%` }}
                      />
                    </div>
                    <span className="text-xs font-semibold tabular-nums text-navy-700">%{single.task.progress}</span>
                    <span className="text-xs text-navy-700/60">
                      · {TASK_STATUS_LABELS[singleStatus]}
                      {single.completedLabel ? ` (${single.completedLabel})` : ""}
                    </span>
                  </div>
                </div>
              </Capsule>
            )}

            {isShared ? (
              <Capsule
                title="Görev notları"
                meta={
                  <span className="font-normal text-navy-700/60">
                    {noteItems.length} tamamlama notu
                    {reviewItems.length > 0 ? ` · ${reviewItems.length} değerlendirme` : ""}
                  </span>
                }
              >
                {anyNotesOrReviews.length === 0 ? (
                  <p className="text-xs italic text-navy-700/50">Henüz tamamlama açıklaması veya değerlendirme yorumu bırakılmadı.</p>
                ) : (
                  <ul className="divide-y divide-navy-100">
                    {anyNotesOrReviews.map((item) => {
                      const captainAuthor = item.captainReview?.authorName || item.captainName;
                      return (
                        <li key={item.task.id} className="space-y-1.5 py-2.5 first:pt-0 last:pb-0 text-sm">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setAssigneesOpen(true);
                                setSelectedTaskId(item.task.id);
                              }}
                              className="cursor-pointer font-semibold text-navy-900 hover:text-accent-700 hover:underline"
                            >
                              {item.memberName}
                              {item.teamTitle ? ` · ${item.teamTitle}` : ""}
                            </button>
                            <span className="text-xs font-semibold tabular-nums text-navy-700/70">%{item.task.progress}</span>
                          </div>
                          {item.task.completionNote && (
                            <p className="whitespace-pre-line break-words text-navy-800">
                              <span className="font-semibold text-navy-700/70">Üye notu: </span>
                              {item.task.completionNote}
                            </p>
                          )}
                          {item.captainReview && viewerRole !== "captain" && (
                            <p className="rounded-lg bg-emerald-50/70 px-2.5 py-1.5 text-xs whitespace-pre-line break-words text-navy-900">
                              <span className="font-semibold text-emerald-800">
                                Kaptan{captainAuthor ? ` (${captainAuthor})` : ""}:{" "}
                              </span>
                              {item.captainReview.comment}
                            </p>
                          )}
                          {item.myReview && (
                            <p className="rounded-lg bg-navy-50 px-2.5 py-1.5 text-xs whitespace-pre-line break-words text-navy-900">
                              <span className="font-semibold text-navy-800">Değerlendirme yorumum: </span>
                              {item.myReview.comment}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Capsule>
            ) : (
              <Capsule
                title="Görev notları"
                meta={
                  <span className="flex flex-wrap items-center gap-1.5 font-normal text-navy-700/60">
                    {single.task.completionNote && <span>Üye notu var</span>}
                    {single.captainReview && viewerRole !== "captain" && (
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                        Kaptan yorumu
                      </span>
                    )}
                    {single.myReview && (
                      <span className="rounded bg-navy-100 px-1.5 py-0.5 text-[11px] font-medium text-navy-700">
                        Değerlendirmen var
                      </span>
                    )}
                    {!single.task.completionNote && !single.captainReview && !single.myReview && (
                      <span>{single.task.done && saveReview && deleteReview ? "Değerlendirme yazılabilir" : "Not bırakılmadı"}</span>
                    )}
                  </span>
                }
              >
                <div className="space-y-3">
                  {single.task.completionNote ? (
                    <div>
                      <div className="mb-1 text-[11px] font-semibold tracking-wide text-navy-700/60 uppercase">
                        Üye notu / tamamlama açıklaması
                      </div>
                      <p className="text-sm whitespace-pre-line break-words text-navy-900">{single.task.completionNote}</p>
                    </div>
                  ) : (
                    <p className="text-xs italic text-navy-700/50">Üye tamamlama açıklaması bırakmadı.</p>
                  )}

                  {single.task.done && saveReview && deleteReview && (
                    <TaskReviewSection
                      item={single}
                      viewerRole={viewerRole}
                      saveReview={saveReview}
                      deleteReview={deleteReview}
                    />
                  )}
                </div>
              </Capsule>
            )}

            {!isShared && (
              <div className="px-1 pt-0.5">
                <TaskEditControls task={single.task} updateTask={updateTask} deleteTask={deleteTask} />
              </div>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
