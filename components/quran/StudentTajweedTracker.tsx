"use client";

import { useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import { saveStudentTajweedProgress } from "@/app/ogrenciler/[id]/ezber-kuran/actions";
import TajweedLearningContent, {
  type TajweedLearningContentData,
} from "@/components/quran/TajweedLearningContent";

type TajweedStatus = "learning" | "completed";

type ProgressSnapshot = {
  status: TajweedStatus | "";
  teacherNote: string;
  startedAtLabel: string | null;
  completedAtLabel: string | null;
  lastReviewedAtLabel: string | null;
  assessedByName: string | null;
  assessedAtLabel: string | null;
};

export type TajweedTrackerTopic = {
  id: string;
  title: string;
  sourcePageStart: number;
  sourcePageEnd: number;
  difficultyLevel: number;
  sortOrder: number;
  content: TajweedLearningContentData | null;
  progress: ProgressSnapshot;
};

export type TajweedTrackerSection = {
  id: string;
  title: string;
  sortOrder: number;
  topics: TajweedTrackerTopic[];
};

type EditableProgress = {
  status: TajweedStatus | "";
  teacherNote: string;
};

type Props = {
  studentId: string;
  sections: TajweedTrackerSection[];
  canManage: boolean;
  labels: {
    statuses: {
      notStarted: string;
      learning: string;
      completed: string;
    };
    summary: {
      total: string;
      completed: string;
      learning: string;
      notStarted: string;
    };
    section: {
      progress: string;
      open: string;
      close: string;
    };
    recommendation: {
      eyebrow: string;
      title: string;
      completed: string;
      continueLearning: string;
      nextTopic: string;
    };
    learningContent: {
      ruleTitle: string;
      explanationTitle: string;
      ruleLetters: string;
      exampleTitle: string;
      pronunciation: string;
      exampleExplanation: string;
      teacherTip: string;
      comingSoon: string;
    };
    item: {
      sourcePage: string;
      difficulty: string;
      details: string;
      teacherNote: string;
      teacherNotePlaceholder: string;
      startedAt: string;
      completedAt: string;
      lastReviewedAt: string;
      assessedBy: string;
      assessedAt: string;
      noValue: string;
      recommended: string;
    };
    actions: {
      save: string;
      saving: string;
      noChanges: string;
      changesPending: string;
      readOnly: string;
    };
  };
};

function statusLabel(
  status: TajweedStatus | "",
  labels: Props["labels"]["statuses"],
) {
  if (status === "completed") return labels.completed;
  if (status === "learning") return labels.learning;
  return labels.notStarted;
}

function statusBadgeClass(status: TajweedStatus | "") {
  if (status === "completed") {
    return "border-emerald-200 bg-emerald-50 text-emerald-800";
  }
  if (status === "learning") {
    return "border-amber-200 bg-amber-50 text-amber-800";
  }
  return "border-slate-200 bg-slate-100 text-slate-600";
}

function rowClass(status: TajweedStatus | "", recommended: boolean) {
  if (recommended) return "border-amber-300 bg-amber-50/70";
  if (status === "completed") return "border-emerald-200 bg-emerald-50/50";
  return "border-slate-300 bg-white";
}

function TajweedIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v17H6.5A2.5 2.5 0 0 0 4 22Z" />
      <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13v17h4.5A2.5 2.5 0 0 1 20 22Z" />
      <path d="m7.5 9 1 1 2-2" />
      <path d="m15 9 1 1 1.5-1.5" />
    </svg>
  );
}

function TargetIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3" />
      <path d="M18 6 21 3" />
      <path d="M17 3h4v4" />
    </svg>
  );
}

function SubmitButton({
  disabled,
  labels,
}: {
  disabled: boolean;
  labels: Props["labels"]["actions"];
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-5 py-3 text-sm font-black text-white shadow-sm shadow-[#264253]/20 transition hover:from-[#1d3542] hover:to-[#264253] hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/20 disabled:cursor-not-allowed disabled:from-slate-300 disabled:to-slate-300 disabled:shadow-none sm:w-auto"
    >
      {pending ? labels.saving : disabled ? labels.noChanges : labels.save}
    </button>
  );
}

export default function StudentTajweedTracker({
  studentId,
  sections,
  canManage,
  labels,
}: Props) {
  const topics = useMemo(
    () => sections.flatMap((section) => section.topics),
    [sections],
  );

  const initialProgress = useMemo(
    () =>
      Object.fromEntries(
        topics.map((topic) => [
          topic.id,
          {
            status: topic.progress.status,
            teacherNote: topic.progress.teacherNote,
          } satisfies EditableProgress,
        ]),
      ) as Record<string, EditableProgress>,
    [topics],
  );

  const [progressByTopicId, setProgressByTopicId] =
    useState<Record<string, EditableProgress>>(initialProgress);
  const [openSectionId, setOpenSectionId] = useState<string | null>(
    sections[0]?.id ?? null,
  );
  const [openTopicId, setOpenTopicId] = useState<string | null>(null);

  const payload = useMemo(
    () =>
      topics.map((topic) => ({
        topicId: topic.id,
        status: progressByTopicId[topic.id]?.status ?? "",
        teacherNote: progressByTopicId[topic.id]?.teacherNote ?? "",
      })),
    [progressByTopicId, topics],
  );

  const hasChanges = useMemo(
    () => JSON.stringify(progressByTopicId) !== JSON.stringify(initialProgress),
    [initialProgress, progressByTopicId],
  );

  const summary = useMemo(() => {
    const values = Object.values(progressByTopicId);
    return {
      total: values.length,
      completed: values.filter((item) => item.status === "completed").length,
      learning: values.filter((item) => item.status === "learning").length,
      notStarted: values.filter((item) => !item.status).length,
    };
  }, [progressByTopicId]);

  const completionPercent =
    summary.total > 0 ? Math.round((summary.completed / summary.total) * 100) : 0;

  const recommendation = useMemo(() => {
    const learningTopic = topics.find(
      (topic) => progressByTopicId[topic.id]?.status === "learning",
    );
    if (learningTopic) {
      return {
        topic: learningTopic,
        reason: labels.recommendation.continueLearning,
      };
    }

    const nextTopic = topics.find(
      (topic) => !progressByTopicId[topic.id]?.status,
    );
    if (nextTopic) {
      return {
        topic: nextTopic,
        reason: labels.recommendation.nextTopic,
      };
    }

    return null;
  }, [labels.recommendation, progressByTopicId, topics]);

  function updateProgress(
    topicId: string,
    updates: Partial<EditableProgress>,
  ) {
    setProgressByTopicId((current) => ({
      ...current,
      [topicId]: {
        ...current[topicId],
        ...updates,
      },
    }));
  }

  return (
    <form action={saveStudentTajweedProgress} className="space-y-4">
      <input type="hidden" name="studentId" value={studentId} />
      <input
        type="hidden"
        name="tajweedPayload"
        value={JSON.stringify(payload)}
      />

      <section className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm">
        <div className="grid grid-cols-2 divide-x divide-y divide-slate-200 sm:grid-cols-4 sm:divide-y-0">
          {[
            [labels.summary.total, summary.total, "text-slate-950"],
            [labels.summary.completed, summary.completed, "text-emerald-700"],
            [labels.summary.learning, summary.learning, "text-amber-700"],
            [labels.summary.notStarted, summary.notStarted, "text-slate-600"],
          ].map(([label, value, valueClass]) => (
            <div
              key={String(label)}
              className="min-w-0 bg-gradient-to-br from-white to-slate-50/60 px-4 py-4 text-center"
            >
              <p className={`text-2xl font-black tabular-nums ${valueClass}`}>
                {value}
              </p>
              <p className="mt-1 truncate text-[11px] font-black tracking-[0.08em] text-slate-500">
                {label}
              </p>
            </div>
          ))}
        </div>
        <div className="h-1.5 bg-slate-100">
          <div
            className="h-full bg-emerald-500 transition-[width]"
            style={{ width: `${completionPercent}%` }}
          />
        </div>
      </section>

      <section className="rounded-2xl border border-amber-300 bg-gradient-to-br from-amber-50 to-white px-4 py-4 shadow-sm">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-amber-200 bg-white text-amber-700 shadow-sm">
            <TargetIcon />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-black tracking-[0.1em] text-amber-700">
              {labels.recommendation.eyebrow}
            </p>
            {recommendation ? (
              <div className="mt-1 flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <p className="break-words font-black text-amber-950">
                  {labels.recommendation.title.replace(
                    "{item}",
                    recommendation.topic.title,
                  )}
                </p>
                <p className="text-xs font-semibold text-amber-800">
                  {recommendation.reason}
                </p>
              </div>
            ) : (
              <p className="mt-1 font-bold text-emerald-800">
                {labels.recommendation.completed}
              </p>
            )}
          </div>
        </div>
      </section>

      <div className="space-y-3">
        {sections.map((section, sectionIndex) => {
          const isOpen = openSectionId === section.id;
          const completedCount = section.topics.filter(
            (topic) => progressByTopicId[topic.id]?.status === "completed",
          ).length;
          const sectionPercent =
            section.topics.length > 0
              ? Math.round((completedCount / section.topics.length) * 100)
              : 0;

          return (
            <section
              key={section.id}
              className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm"
            >
              <button
                type="button"
                onClick={() => {
                  setOpenSectionId((current) =>
                    current === section.id ? null : section.id,
                  );
                  setOpenTopicId(null);
                }}
                aria-expanded={isOpen}
                aria-controls={`tajweed-section-${section.id}`}
                className={`flex min-h-20 w-full items-center gap-3 px-4 py-3 text-left transition sm:px-5 ${
                  isOpen ? "bg-amber-50/60" : "hover:bg-slate-50"
                }`}
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-amber-200 bg-amber-50 text-amber-700 shadow-sm">
                  <span className="text-xs font-black tabular-nums">
                    {String(sectionIndex + 1).padStart(2, "0")}
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-black text-slate-950">
                    {section.title}
                  </span>
                  <span className="mt-1 block text-xs font-semibold text-slate-500">
                    {labels.section.progress
                      .replace("{completed}", String(completedCount))
                      .replace("{total}", String(section.topics.length))}
                  </span>
                  <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <span
                      className="block h-full rounded-full bg-amber-500 transition-[width]"
                      style={{ width: `${sectionPercent}%` }}
                    />
                  </span>
                </span>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-800">
                  {completedCount}/{section.topics.length}
                </span>
                <span
                  aria-hidden="true"
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-xs font-black text-slate-500 transition ${
                    isOpen ? "rotate-180" : ""
                  }`}
                >
                  ▼
                </span>
                <span className="sr-only">
                  {isOpen ? labels.section.close : labels.section.open}
                </span>
              </button>

              {isOpen && (
                <div
                  id={`tajweed-section-${section.id}`}
                  className="space-y-2 border-t border-slate-300 bg-slate-50/70 p-2 sm:p-3"
                >
                  {section.topics.map((topic, index) => {
                    const editableProgress = progressByTopicId[topic.id] ?? {
                      status: "",
                      teacherNote: "",
                    };
                    const itemOpen = openTopicId === topic.id;
                    const recommended = recommendation?.topic.id === topic.id;
                    const sourcePages =
                      topic.sourcePageStart === topic.sourcePageEnd
                        ? String(topic.sourcePageStart)
                        : `${topic.sourcePageStart}–${topic.sourcePageEnd}`;

                    return (
                      <article
                        key={topic.id}
                        className={`overflow-hidden rounded-xl border shadow-sm ${rowClass(
                          editableProgress.status,
                          recommended,
                        )}`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setOpenTopicId((current) =>
                              current === topic.id ? null : topic.id,
                            )
                          }
                          aria-expanded={itemOpen}
                          aria-controls={`tajweed-topic-${topic.id}`}
                          className="flex min-h-16 w-full items-center gap-3 px-3 py-3 text-left transition hover:bg-white/70 sm:px-4"
                        >
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-slate-200 bg-slate-100 text-xs font-black text-slate-500">
                            {String(index + 1).padStart(2, "0")}
                          </span>

                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="break-words font-black text-slate-950">
                                {topic.title}
                              </span>
                              {recommended && (
                                <span className="rounded-full border border-amber-300 bg-amber-600 px-2 py-0.5 text-[10px] font-black text-white">
                                  {labels.item.recommended}
                                </span>
                              )}
                            </span>
                            <span className="mt-1 block truncate text-xs font-semibold text-slate-500">
                              {labels.item.sourcePage.replace(
                                "{pages}",
                                sourcePages,
                              )}
                              {" · "}
                              {labels.item.difficulty}: {topic.difficultyLevel}/5
                            </span>
                          </span>

                          <span
                            className={`hidden shrink-0 rounded-full border px-3 py-1 text-xs font-black sm:inline-flex ${statusBadgeClass(
                              editableProgress.status,
                            )}`}
                          >
                            {statusLabel(
                              editableProgress.status,
                              labels.statuses,
                            )}
                          </span>

                          <span
                            aria-hidden="true"
                            className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-xs font-black text-slate-500 transition ${
                              itemOpen ? "rotate-180" : ""
                            }`}
                          >
                            ▼
                          </span>
                          <span className="sr-only">{labels.item.details}</span>
                        </button>

                        {itemOpen && (
                          <div
                            id={`tajweed-topic-${topic.id}`}
                            className="border-t border-slate-300 bg-white px-3 py-4 sm:px-4"
                          >
                            <div className="flex flex-wrap items-center gap-2 sm:hidden">
                              <span
                                className={`inline-flex rounded-full border px-3 py-1 text-xs font-black ${statusBadgeClass(
                                  editableProgress.status,
                                )}`}
                              >
                                {statusLabel(
                                  editableProgress.status,
                                  labels.statuses,
                                )}
                              </span>
                            </div>

                            <TajweedLearningContent
                              content={topic.content}
                              labels={labels.learningContent}
                            />

                            <div className="mt-4 grid gap-2 sm:grid-cols-3">
                              {(
                                [
                                  ["", labels.statuses.notStarted],
                                  ["learning", labels.statuses.learning],
                                  ["completed", labels.statuses.completed],
                                ] as const
                              ).map(([value, label]) => {
                                const selected = editableProgress.status === value;

                                return (
                                  <button
                                    key={value || "not-started"}
                                    type="button"
                                    disabled={!canManage}
                                    onClick={() =>
                                      updateProgress(topic.id, { status: value })
                                    }
                                    className={`min-h-11 rounded-xl border px-3 py-2 text-sm font-black shadow-sm transition focus-visible:outline-none focus-visible:ring-4 disabled:cursor-not-allowed disabled:opacity-70 ${
                                      selected
                                        ? value === "completed"
                                          ? "border-emerald-600 bg-emerald-600 text-white focus-visible:ring-emerald-100"
                                          : value === "learning"
                                            ? "border-amber-600 bg-amber-600 text-white focus-visible:ring-amber-100"
                                            : "border-slate-700 bg-slate-700 text-white focus-visible:ring-slate-200"
                                        : "border-slate-300 bg-white text-slate-600 hover:border-slate-400 hover:bg-slate-50 focus-visible:ring-[#264253]/10"
                                    }`}
                                  >
                                    {label}
                                  </button>
                                );
                              })}
                            </div>

                            <div className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2 lg:grid-cols-3">
                              <div>
                                <p className="text-[10px] font-black tracking-[0.08em] text-slate-400">
                                  {labels.item.sourcePage.replace(
                                    "{pages}",
                                    sourcePages,
                                  )}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] font-black tracking-[0.08em] text-slate-400">
                                  {labels.item.difficulty}
                                </p>
                                <p className="mt-1 text-sm font-bold text-slate-700">
                                  {topic.difficultyLevel}/5
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] font-black tracking-[0.08em] text-slate-400">
                                  {labels.item.startedAt}
                                </p>
                                <p className="mt-1 text-sm font-bold text-slate-700">
                                  {topic.progress.startedAtLabel ?? labels.item.noValue}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] font-black tracking-[0.08em] text-slate-400">
                                  {labels.item.completedAt}
                                </p>
                                <p className="mt-1 text-sm font-bold text-slate-700">
                                  {topic.progress.completedAtLabel ?? labels.item.noValue}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] font-black tracking-[0.08em] text-slate-400">
                                  {labels.item.lastReviewedAt}
                                </p>
                                <p className="mt-1 text-sm font-bold text-slate-700">
                                  {topic.progress.lastReviewedAtLabel ?? labels.item.noValue}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] font-black tracking-[0.08em] text-slate-400">
                                  {labels.item.assessedBy}
                                </p>
                                <p className="mt-1 text-sm font-bold text-slate-700">
                                  {topic.progress.assessedByName ?? labels.item.noValue}
                                </p>
                                {topic.progress.assessedAtLabel && (
                                  <p className="mt-0.5 text-xs font-semibold text-slate-500">
                                    {labels.item.assessedAt}: {topic.progress.assessedAtLabel}
                                  </p>
                                )}
                              </div>
                            </div>

                            <label className="mt-4 block">
                              <span className="text-xs font-black tracking-[0.08em] text-slate-500">
                                {labels.item.teacherNote}
                              </span>
                              <textarea
                                value={editableProgress.teacherNote}
                                disabled={!canManage}
                                maxLength={1000}
                                rows={3}
                                onChange={(event) =>
                                  updateProgress(topic.id, {
                                    teacherNote: event.target.value,
                                  })
                                }
                                placeholder={labels.item.teacherNotePlaceholder}
                                className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition hover:border-slate-400 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                              />
                            </label>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>

      <div className="sticky bottom-3 z-10 flex flex-col gap-3 rounded-2xl border border-slate-300 bg-white/95 p-3 shadow-xl backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <p
          className={`text-sm font-bold ${
            canManage && hasChanges ? "text-[#264253]" : "text-slate-500"
          }`}
        >
          {canManage
            ? hasChanges
              ? labels.actions.changesPending
              : labels.actions.noChanges
            : labels.actions.readOnly}
        </p>
        {canManage && (
          <SubmitButton disabled={!hasChanges} labels={labels.actions} />
        )}
      </div>
    </form>
  );
}
