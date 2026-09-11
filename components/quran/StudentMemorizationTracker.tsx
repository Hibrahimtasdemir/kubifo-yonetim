"use client";

import { useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import { saveStudentMemorizationProgress } from "@/app/ogrenciler/[id]/ezber-kuran/actions";

type MemorizationCategory =
  | "general_dua"
  | "prayer_dua"
  | "quran_memorization";

type MemorizationStatus = "learning" | "memorized";

type ProgressSnapshot = {
  status: MemorizationStatus | "";
  teacherNote: string;
  startedAtLabel: string | null;
  memorizedAtLabel: string | null;
  lastReviewedAtLabel: string | null;
  assessedByName: string | null;
  assessedAtLabel: string | null;
};

export type MemorizationTrackerItem = {
  id: string;
  category: MemorizationCategory;
  title: string;
  sourceReference: string | null;
  difficultyLevel: number;
  progress: ProgressSnapshot;
};

type StudentMemorizationTrackerProps = {
  studentId: string;
  items: MemorizationTrackerItem[];
  canManage: boolean;
  labels: {
    categories: Record<MemorizationCategory, string>;
    categoryProgress: string;
    openCategory: string;
    closeCategory: string;
    statuses: {
      notStarted: string;
      learning: string;
      memorized: string;
    };
    summary: {
      total: string;
      memorized: string;
      learning: string;
      notStarted: string;
    };
    recommendation: {
      eyebrow: string;
      title: string;
      completed: string;
      continueLearning: string;
      nextItem: string;
    };
    item: {
      source: string;
      difficulty: string;
      details: string;
      teacherNote: string;
      teacherNotePlaceholder: string;
      startedAt: string;
      memorizedAt: string;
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

type EditableProgress = {
  status: MemorizationStatus | "";
  teacherNote: string;
};

const CATEGORY_ORDER: MemorizationCategory[] = [
  "general_dua",
  "prayer_dua",
  "quran_memorization",
];

function CategoryIcon({ category }: { category: MemorizationCategory }) {
  const props = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: "h-5 w-5",
    "aria-hidden": true,
  };

  if (category === "quran_memorization") {
    return (
      <svg {...props}>
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v17H6.5A2.5 2.5 0 0 0 4 22Z" />
        <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13v17h4.5A2.5 2.5 0 0 1 20 22Z" />
      </svg>
    );
  }

  if (category === "prayer_dua") {
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 8v4l2.5 1.5" />
      </svg>
    );
  }

  return (
    <svg {...props}>
      <path d="m9 11 2 2 4-4" />
      <path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
    </svg>
  );
}

function statusLabel(
  status: MemorizationStatus | "",
  labels: StudentMemorizationTrackerProps["labels"]["statuses"],
) {
  if (status === "memorized") return labels.memorized;
  if (status === "learning") return labels.learning;
  return labels.notStarted;
}

function statusBadgeClass(status: MemorizationStatus | "") {
  if (status === "memorized") {
    return "border-emerald-300 bg-emerald-50 text-emerald-800";
  }
  if (status === "learning") {
    return "border-sky-300 bg-sky-50 text-sky-800";
  }
  return "border-slate-300 bg-slate-50 text-slate-600";
}

function rowClass(status: MemorizationStatus | "", recommended: boolean) {
  if (recommended) {
    return "border-[#264253]/30 bg-[#edf4f7]/75 shadow-sm";
  }
  if (status === "memorized") {
    return "border-emerald-200 bg-emerald-50/50";
  }
  return "border-slate-300 bg-white";
}

function SubmitButton({
  disabled,
  labels,
}: {
  disabled: boolean;
  labels: StudentMemorizationTrackerProps["labels"]["actions"];
}) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-5 py-3 text-sm font-black text-white shadow-sm transition hover:from-[#1d3542] hover:to-[#264253] hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/20 disabled:cursor-not-allowed disabled:from-slate-300 disabled:to-slate-300 disabled:shadow-none sm:w-auto"
    >
      {pending ? labels.saving : disabled ? labels.noChanges : labels.save}
    </button>
  );
}

export default function StudentMemorizationTracker({
  studentId,
  items,
  canManage,
  labels,
}: StudentMemorizationTrackerProps) {
  const initialProgress = useMemo(
    () =>
      Object.fromEntries(
        items.map((item) => [
          item.id,
          {
            status: item.progress.status,
            teacherNote: item.progress.teacherNote,
          } satisfies EditableProgress,
        ]),
      ) as Record<string, EditableProgress>,
    [items],
  );

  const [progressByItemId, setProgressByItemId] =
    useState<Record<string, EditableProgress>>(initialProgress);
  const [openCategory, setOpenCategory] =
    useState<MemorizationCategory | null>("general_dua");
  const [openItemId, setOpenItemId] = useState<string | null>(null);

  const payload = useMemo(
    () =>
      items.map((item) => ({
        itemId: item.id,
        status: progressByItemId[item.id]?.status ?? "",
        teacherNote: progressByItemId[item.id]?.teacherNote ?? "",
      })),
    [items, progressByItemId],
  );

  const hasChanges = useMemo(
    () => JSON.stringify(progressByItemId) !== JSON.stringify(initialProgress),
    [initialProgress, progressByItemId],
  );

  const summary = useMemo(() => {
    const values = Object.values(progressByItemId);
    return {
      total: values.length,
      memorized: values.filter((progress) => progress.status === "memorized")
        .length,
      learning: values.filter((progress) => progress.status === "learning")
        .length,
      notStarted: values.filter((progress) => !progress.status).length,
    };
  }, [progressByItemId]);

  const recommendation = useMemo(() => {
    const learningItem = items.find(
      (item) => progressByItemId[item.id]?.status === "learning",
    );
    if (learningItem) {
      return {
        item: learningItem,
        reason: labels.recommendation.continueLearning,
      };
    }

    const nextItem = items.find((item) => !progressByItemId[item.id]?.status);
    if (nextItem) {
      return { item: nextItem, reason: labels.recommendation.nextItem };
    }

    return null;
  }, [items, labels.recommendation, progressByItemId]);

  function updateProgress(itemId: string, updates: Partial<EditableProgress>) {
    setProgressByItemId((current) => ({
      ...current,
      [itemId]: { ...current[itemId], ...updates },
    }));
  }

  function toggleCategory(category: MemorizationCategory) {
    setOpenCategory((current) => (current === category ? null : category));
    setOpenItemId(null);
  }

  return (
    <form action={saveStudentMemorizationProgress} className="space-y-4">
      <input type="hidden" name="studentId" value={studentId} />
      <input
        type="hidden"
        name="memorizationPayload"
        value={JSON.stringify(payload)}
      />

      <section className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm">
        <div className="grid grid-cols-2 divide-x divide-y divide-slate-200 sm:grid-cols-4 sm:divide-y-0">
          {[
            [labels.summary.total, summary.total, "text-[#264253]"],
            [labels.summary.memorized, summary.memorized, "text-emerald-700"],
            [labels.summary.learning, summary.learning, "text-sky-700"],
            [labels.summary.notStarted, summary.notStarted, "text-slate-600"],
          ].map(([label, value, valueClass]) => (
            <div key={String(label)} className="min-w-0 px-4 py-4 text-center">
              <p className={`text-2xl font-black ${valueClass}`}>{value}</p>
              <p className="mt-1 truncate text-[11px] font-black tracking-[0.08em] text-slate-500">
                {label}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="relative overflow-hidden rounded-2xl border border-[#264253]/25 bg-[#edf4f7] px-4 py-4 shadow-sm">
        <span
          aria-hidden="true"
          className="absolute left-0 top-0 h-full w-1 bg-[#264253]"
        />
        <p className="text-[11px] font-black tracking-[0.1em] text-[#264253]">
          {labels.recommendation.eyebrow}
        </p>
        {recommendation ? (
          <div className="mt-1 flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <p className="break-words font-black text-[#1d3542]">
              {labels.recommendation.title.replace(
                "{item}",
                recommendation.item.title,
              )}
            </p>
            <p className="text-xs font-semibold text-[#31596f]">
              {recommendation.reason}
            </p>
          </div>
        ) : (
          <p className="mt-1 font-bold text-emerald-800">
            {labels.recommendation.completed}
          </p>
        )}
      </section>

      <div className="space-y-3">
        {CATEGORY_ORDER.map((category) => {
          const categoryItems = items.filter((item) => item.category === category);
          if (categoryItems.length === 0) return null;

          const isOpen = openCategory === category;
          const memorizedCount = categoryItems.filter(
            (item) => progressByItemId[item.id]?.status === "memorized",
          ).length;

          return (
            <section
              key={category}
              className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm"
            >
              <button
                type="button"
                onClick={() => toggleCategory(category)}
                aria-expanded={isOpen}
                aria-controls={`memorization-category-${category}`}
                className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-[#edf4f7]/45 sm:px-5"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#264253]/20 bg-[#edf4f7] text-[#264253]">
                  <CategoryIcon category={category} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-black text-slate-950">
                    {labels.categories[category]}
                  </span>
                  <span className="mt-1 block text-xs font-semibold text-slate-500">
                    {labels.categoryProgress
                      .replace("{completed}", String(memorizedCount))
                      .replace("{total}", String(categoryItems.length))}
                  </span>
                </span>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-800">
                  {memorizedCount}/{categoryItems.length}
                </span>
                <span
                  aria-hidden="true"
                  className={`text-sm font-black text-slate-400 transition ${
                    isOpen ? "rotate-180" : ""
                  }`}
                >
                  ▼
                </span>
                <span className="sr-only">
                  {isOpen ? labels.closeCategory : labels.openCategory}
                </span>
              </button>

              {isOpen && (
                <div
                  id={`memorization-category-${category}`}
                  className="space-y-2 border-t border-slate-300 bg-slate-50/70 p-2 sm:p-3"
                >
                  {categoryItems.map((item, index) => {
                    const editableProgress = progressByItemId[item.id] ?? {
                      status: "",
                      teacherNote: "",
                    };
                    const itemOpen = openItemId === item.id;
                    const recommended = recommendation?.item.id === item.id;

                    return (
                      <article
                        key={item.id}
                        className={`overflow-hidden rounded-xl border ${rowClass(
                          editableProgress.status,
                          recommended,
                        )}`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setOpenItemId((current) =>
                              current === item.id ? null : item.id,
                            )
                          }
                          aria-expanded={itemOpen}
                          aria-controls={`memorization-item-${item.id}`}
                          className="flex min-h-14 w-full items-center gap-3 px-3 py-2.5 text-left transition hover:bg-white/75 sm:px-4"
                        >
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[#264253]/15 bg-[#edf4f7] text-xs font-black text-[#264253]">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="break-words font-black text-slate-950">
                                {item.title}
                              </span>
                              {recommended && (
                                <span className="rounded-full bg-[#264253] px-2 py-0.5 text-[10px] font-black text-white">
                                  {labels.item.recommended}
                                </span>
                              )}
                            </span>
                            {item.sourceReference && (
                              <span className="mt-0.5 block truncate text-xs font-semibold text-slate-500">
                                {item.sourceReference}
                              </span>
                            )}
                          </span>
                          <span
                            className={`hidden shrink-0 rounded-full border px-3 py-1 text-xs font-black sm:inline-flex ${statusBadgeClass(
                              editableProgress.status,
                            )}`}
                          >
                            {statusLabel(editableProgress.status, labels.statuses)}
                          </span>
                          <span
                            aria-hidden="true"
                            className={`shrink-0 text-xs font-black text-slate-400 transition ${
                              itemOpen ? "rotate-180" : ""
                            }`}
                          >
                            ▼
                          </span>
                          <span className="sr-only">{labels.item.details}</span>
                        </button>

                        {itemOpen && (
                          <div
                            id={`memorization-item-${item.id}`}
                            className="border-t border-slate-300 bg-white px-3 py-3 sm:px-4"
                          >
                            <div className="sm:hidden">
                              <span
                                className={`inline-flex rounded-full border px-3 py-1 text-xs font-black ${statusBadgeClass(
                                  editableProgress.status,
                                )}`}
                              >
                                {statusLabel(editableProgress.status, labels.statuses)}
                              </span>
                            </div>

                            <div className="mt-3 grid gap-2 sm:grid-cols-3">
                              {(
                                [
                                  ["", labels.statuses.notStarted],
                                  ["learning", labels.statuses.learning],
                                  ["memorized", labels.statuses.memorized],
                                ] as const
                              ).map(([value, label]) => {
                                const selected = editableProgress.status === value;
                                return (
                                  <button
                                    key={value || "not-started"}
                                    type="button"
                                    disabled={!canManage}
                                    onClick={() =>
                                      updateProgress(item.id, { status: value })
                                    }
                                    className={`min-h-10 rounded-xl border px-3 py-2 text-sm font-black transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/10 disabled:cursor-not-allowed disabled:opacity-70 ${
                                      selected
                                        ? value === "memorized"
                                          ? "border-emerald-600 bg-emerald-600 text-white"
                                          : value === "learning"
                                            ? "border-sky-600 bg-sky-600 text-white"
                                            : "border-[#264253] bg-[#264253] text-white"
                                        : "border-slate-300 bg-white text-slate-600 hover:border-slate-400 hover:bg-slate-50"
                                    }`}
                                  >
                                    {label}
                                  </button>
                                );
                              })}
                            </div>

                            <label className="mt-3 block">
                              <span className="text-xs font-black tracking-[0.08em] text-slate-500">
                                {labels.item.teacherNote}
                              </span>
                              <textarea
                                value={editableProgress.teacherNote}
                                onChange={(event) =>
                                  updateProgress(item.id, {
                                    teacherNote: event.target.value,
                                  })
                                }
                                disabled={!canManage}
                                maxLength={1000}
                                rows={2}
                                placeholder={labels.item.teacherNotePlaceholder}
                                className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10 disabled:bg-slate-100 disabled:text-slate-500"
                              />
                            </label>

                            <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-3">
                              {[
                                [labels.item.source, item.sourceReference],
                                [labels.item.difficulty, String(item.difficultyLevel)],
                                [labels.item.startedAt, item.progress.startedAtLabel],
                                [labels.item.memorizedAt, item.progress.memorizedAtLabel],
                                [labels.item.lastReviewedAt, item.progress.lastReviewedAtLabel],
                                [labels.item.assessedBy, item.progress.assessedByName],
                                [labels.item.assessedAt, item.progress.assessedAtLabel],
                              ].map(([label, value]) => (
                                <div
                                  key={String(label)}
                                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                                >
                                  <dt className="font-black text-slate-500">{label}</dt>
                                  <dd className="mt-0.5 break-words font-semibold text-slate-700">
                                    {value || labels.item.noValue}
                                  </dd>
                                </div>
                              ))}
                            </dl>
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
        <p className="text-sm font-bold text-slate-600">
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
