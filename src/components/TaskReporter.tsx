"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { FormState } from "@/lib/forms";
import { TASK_STATUS_LABELS, taskStatus } from "@/lib/types";
import { FormMessage } from "./forms";

export interface ReportableTask {
  id: string;
  title: string;
  description?: string;
  progress: number;
  done: boolean;
  completionNote?: string;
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

/** Üyenin kendisine atanmış görev için yüzde / tamamlandı / not bildirdiği aç-kapa kart. */
export function TaskReporter({
  task,
  assignedLabel,
  report,
  defaultOpen = false,
}: {
  task: ReportableTask;
  assignedLabel: string;
  report: (input: { taskId: string; progress: number; done: boolean; note?: string }) => Promise<FormState>;
  defaultOpen?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);
  const [descOpen, setDescOpen] = useState(true);
  const [noteOpen, setNoteOpen] = useState(true);
  const [progress, setProgress] = useState(task.progress);
  const [note, setNote] = useState(task.completionNote ?? "");
  const [state, setState] = useState<FormState>(null);
  const [pending, start] = useTransition();
  const status = taskStatus(task);

  const submit = (done: boolean) =>
    start(async () => {
      const res = await report({ taskId: task.id, progress: done ? 100 : progress, done, note });
      setState(res);
      if (res?.ok) {
        if (done) setProgress(100);
        router.refresh();
      }
    });

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-navy-50/50"
      >
        <div className="min-w-0 flex-1">
          <div className="font-semibold break-words text-navy-900">{task.title}</div>
          <div className="mt-0.5 text-xs text-navy-700/60">
            Atanma: {assignedLabel} · {TASK_STATUS_LABELS[status]}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
              progress > 0 ? "bg-accent-300/25 text-accent-700 ring-1 ring-accent-300" : "bg-navy-100 text-navy-700"
            }`}
          >
            %{progress}
          </span>
          <Chevron open={open} />
        </div>
      </button>

      {open && (
        <div className="space-y-2.5 border-t border-navy-100 bg-navy-50/20 px-4 py-3.5">
          {task.description && (
            <div className="overflow-hidden rounded-xl border border-navy-100 bg-navy-50/40">
              <button
                type="button"
                onClick={() => setDescOpen((v) => !v)}
                aria-expanded={descOpen}
                className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-xs font-semibold text-navy-800 hover:bg-navy-50"
              >
                <span>Açıklama</span>
                <Chevron open={descOpen} />
              </button>
              {descOpen && (
                <div className="border-t border-navy-100 bg-white px-3 py-2.5">
                  <p className="text-sm whitespace-pre-line break-words text-navy-800">{task.description}</p>
                </div>
              )}
            </div>
          )}

          <div className="overflow-hidden rounded-xl border border-navy-100 bg-navy-50/40">
            <button
              type="button"
              onClick={() => setNoteOpen((v) => !v)}
              aria-expanded={noteOpen}
              className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-xs font-semibold text-navy-800 hover:bg-navy-50"
            >
              <span>İlerleme ve görev notu</span>
              <Chevron open={noteOpen} />
            </button>
            {noteOpen && (
              <div className="space-y-3 border-t border-navy-100 bg-white px-3 py-3">
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs font-semibold text-navy-700">
                    <label htmlFor={`p-${task.id}`}>Tamamlanma</label>
                    <span className="tabular-nums">%{progress}</span>
                  </div>
                  <input
                    id={`p-${task.id}`}
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={progress}
                    onChange={(e) => setProgress(Number(e.target.value))}
                    className="w-full"
                  />
                </div>

                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={2}
                  placeholder="Tamamlama notu (ne yaptınız?)"
                  className="input"
                  aria-label="Tamamlama notu"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" disabled={pending} onClick={() => submit(false)} className="btn-ghost">
                    {pending ? "Kaydediliyor…" : "İlerlemeyi kaydet"}
                  </button>
                  {!task.done && (
                    <button type="button" disabled={pending} onClick={() => submit(true)} className="btn-accent">
                      Tamamladım
                    </button>
                  )}
                </div>
                <FormMessage state={state} />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
