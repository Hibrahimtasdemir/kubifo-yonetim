"use client";

import { useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import {
  saveStudentQuranReadingProfile,
  saveStudentQuranStageProgress,
} from "@/app/ogrenciler/[id]/ezber-kuran/actions";

type StageGroup =
  | "letters"
  | "vowels"
  | "reading_signs"
  | "advanced_elifba"
  | "quran_transition";

type StageStatus = "completed";

type ReadingLevel =
  | "letter_by_letter"
  | "syllabic"
  | "slow_accurate"
  | "fluent"
  | "basic_tajweed"
  | "fluent_tajweed";

export type QuranStageTrackerItem = {
  id: string;
  group: StageGroup;
  title: string;
  sortOrder: number;
  progress: {
    status: StageStatus | "";
    teacherNote: string;
    startedAtLabel: string | null;
    completedAtLabel: string | null;
    lastReviewedAtLabel: string | null;
    assessedByName: string | null;
    assessedAtLabel: string | null;
  };
};

export type QuranReadingProfile = {
  quranStartedAt: string;
  currentJuz: string;
  currentPage: string;
  currentSurah: string;
  lastReadingDate: string;
  readingLevel: ReadingLevel | "";
  teacherNote: string;
  assessedByName: string | null;
  assessedAtLabel: string | null;
};

export type QuranReadingLog = {
  id: string;
  lessonDateLabel: string;
  className: string | null;
  juzNumber: number | null;
  pageNumber: number | null;
  surahName: string | null;
  readingLevel: ReadingLevel;
  teacherNote: string | null;
  assessedByName: string;
};

type Props = {
  studentId: string;
  stages: QuranStageTrackerItem[];
  readingProfile: QuranReadingProfile;
  readingLogs: QuranReadingLog[];
  canManage: boolean;
  labels: {
    groups: Record<StageGroup, string>;
    statuses: {
      completed: string;
    };
    summary: {
      completed: string;
    };
    stage: {
      progress: string;
      details: string;
      quickComplete: string;
      completeGroup: string;
      completeAll: string;
      teacherNote: string;
      teacherNotePlaceholder: string;
      startedAt: string;
      completedAt: string;
      lastReviewedAt: string;
      assessedBy: string;
      assessedAt: string;
      noValue: string;
    };
    actions: {
      saveStages: string;
      saveProfile: string;
      saveAndLog: string;
      saving: string;
      noChanges: string;
      pendingChanges: string;
      readOnly: string;
    };
    reading: {
      eyebrow: string;
      title: string;
      description: string;
      quranStartedAt: string;
      currentJuz: string;
      currentPage: string;
      currentSurah: string;
      lastReadingDate: string;
      readingLevel: string;
      teacherNote: string;
      teacherNotePlaceholder: string;
      lastAssessment: string;
      assessedBy: string;
      levels: Record<ReadingLevel, string>;
      logTitle: string;
      logDescription: string;
      noLogs: string;
      position: string;
    };
  };
};

const GROUP_ORDER: StageGroup[] = [
  "letters",
  "vowels",
  "reading_signs",
  "advanced_elifba",
  "quran_transition",
];

type ReadingSection = "profile" | "logs";

type IconProps = {
  className?: string;
};

function StageGroupIcon({
  group,
  className = "h-5 w-5",
}: IconProps & { group: StageGroup }) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true,
  };

  if (group === "letters") {
    return (
      <svg {...common}>
        <path d="M6 19V7a3 3 0 0 1 6 0v12" />
        <path d="M6 13h6" />
        <path d="M16 8h2" />
        <path d="M17 7v8" />
      </svg>
    );
  }

  if (group === "vowels") {
    return (
      <svg {...common}>
        <path d="M6 18c2-6 4-10 6-12" />
        <path d="M12 18c2-5 4-8 6-10" />
        <path d="M7 6h.01" />
        <path d="M17 5h.01" />
      </svg>
    );
  }

  if (group === "reading_signs") {
    return (
      <svg {...common}>
        <path d="M5 7h14" />
        <path d="M5 12h10" />
        <path d="M5 17h14" />
        <path d="M18 10v4" />
      </svg>
    );
  }

  if (group === "advanced_elifba") {
    return (
      <svg {...common}>
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
        <path d="m10 8 1.5 1.5L15 6" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v17H6.5A2.5 2.5 0 0 0 4 22Z" />
      <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13v17h4.5A2.5 2.5 0 0 1 20 22Z" />
      <path d="M8 7h1" />
      <path d="M15 7h1" />
    </svg>
  );
}

function ReadingIcon({ className = "h-5 w-5" }: IconProps) {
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
      <path d="M8 7h1" />
      <path d="M15 7h1" />
    </svg>
  );
}

function HistoryIcon({ className = "h-5 w-5" }: IconProps) {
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
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function StageSubmitButton({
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
      {pending
        ? labels.saving
        : disabled
          ? labels.noChanges
          : labels.saveStages}
    </button>
  );
}

function ReadingSubmitButtons({
  canManage,
  labels,
}: {
  canManage: boolean;
  labels: Props["labels"]["actions"];
}) {
  const { pending } = useFormStatus();

  if (!canManage) return null;

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
      <button
        name="intent"
        value="profile"
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#264253]/30 bg-[#edf4f7] px-5 py-3 text-sm font-black text-[#264253] shadow-sm transition hover:border-[#264253]/45 hover:bg-[#dfecef] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15 disabled:opacity-60"
      >
        {pending ? labels.saving : labels.saveProfile}
      </button>
      <button
        name="intent"
        value="profile_and_log"
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200 disabled:opacity-60"
      >
        {pending ? labels.saving : labels.saveAndLog}
      </button>
    </div>
  );
}

export default function StudentQuranLearningTracker({
  studentId,
  stages,
  readingProfile,
  readingLogs,
  canManage,
  labels,
}: Props) {
  const initialCompleted = useMemo(
    () =>
      Object.fromEntries(
        stages.map((stage) => [
          stage.id,
          stage.progress.status === "completed",
        ]),
      ) as Record<string, boolean>,
    [stages],
  );

  const [completedByStageId, setCompletedByStageId] =
    useState<Record<string, boolean>>(initialCompleted);
  const [openGroup, setOpenGroup] = useState<StageGroup | null>(
    stages[0]?.group ?? null,
  );
  const [openReadingSection, setOpenReadingSection] =
    useState<ReadingSection | null>("profile");

  const payload = useMemo(
    () =>
      stages.map((stage) => ({
        stageId: stage.id,
        status: completedByStageId[stage.id] ? "completed" : "",
        teacherNote: "",
      })),
    [completedByStageId, stages],
  );

  const completedCount = stages.filter(
    (stage) => completedByStageId[stage.id],
  ).length;
  const remainingCount = Math.max(stages.length - completedCount, 0);
  const completionPercentage =
    stages.length > 0 ? Math.round((completedCount / stages.length) * 100) : 0;
  const nextStage = stages.find((stage) => !completedByStageId[stage.id]);
  const hasChanges =
    JSON.stringify(initialCompleted) !== JSON.stringify(completedByStageId);

  function markAllCompleted() {
    setCompletedByStageId(
      Object.fromEntries(stages.map((stage) => [stage.id, true])),
    );
  }

  function markGroupCompleted(group: StageGroup) {
    const groupStageIds = stages
      .filter((stage) => stage.group === group)
      .map((stage) => stage.id);

    setCompletedByStageId((current) => ({
      ...current,
      ...Object.fromEntries(groupStageIds.map((stageId) => [stageId, true])),
    }));
  }

  function toggleStage(stageId: string) {
    setCompletedByStageId((current) => ({
      ...current,
      [stageId]: !current[stageId],
    }));
  }

  function toggleReadingSection(section: ReadingSection) {
    setOpenReadingSection((current) => (current === section ? null : section));
  }

  const currentPosition = [
    readingProfile.currentJuz
      ? `${labels.reading.currentJuz}: ${readingProfile.currentJuz}`
      : null,
    readingProfile.currentPage
      ? `${labels.reading.currentPage}: ${readingProfile.currentPage}`
      : null,
    readingProfile.currentSurah || null,
  ]
    .filter(Boolean)
    .join(" · ");

  const fieldClassName =
    "mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-950 shadow-sm outline-none transition hover:border-slate-400 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500";
  const textareaClassName =
    "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-950 shadow-sm outline-none transition hover:border-slate-400 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500";

  return (
    <div className="space-y-5">
      <form action={saveStudentQuranStageProgress} className="space-y-4">
        <input type="hidden" name="studentId" value={studentId} />
        <input
          type="hidden"
          name="stagePayload"
          value={JSON.stringify(payload)}
        />

        <section className="overflow-hidden rounded-2xl border border-emerald-300 bg-gradient-to-br from-white to-emerald-50/70 shadow-sm">
          <div className="flex flex-col gap-4 px-4 py-5 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 flex-1 items-start gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-emerald-200 bg-emerald-100 text-emerald-700 shadow-sm">
                <ReadingIcon />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-2xl font-black text-slate-950">
                    {completedCount}/{stages.length}
                  </p>
                  <span className="rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-black text-emerald-800 shadow-sm">
                    %{completionPercentage}
                  </span>
                  <span className="text-sm font-bold text-slate-500">
                    {labels.summary.completed}
                  </span>
                </div>

                <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-emerald-100">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-[width] duration-300"
                    style={{ width: `${completionPercentage}%` }}
                  />
                </div>

                <p className="mt-3 break-words text-sm font-semibold text-slate-600">
                  {nextStage
                    ? `${String(nextStage.sortOrder).padStart(2, "0")} · ${nextStage.title}`
                    : labels.summary.completed}
                </p>
              </div>
            </div>

            {canManage && remainingCount > 0 && (
              <button
                type="button"
                onClick={markAllCompleted}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-white px-4 py-2.5 text-sm font-black text-emerald-700 shadow-sm transition hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-100 lg:w-auto"
              >
                <span aria-hidden="true">✓</span>
                {labels.stage.completeAll}
              </button>
            )}
          </div>
        </section>

        <div className="space-y-3">
          {GROUP_ORDER.map((group) => {
            const groupStages = stages.filter((stage) => stage.group === group);
            if (groupStages.length === 0) return null;

            const groupCompletedCount = groupStages.filter(
              (stage) => completedByStageId[stage.id],
            ).length;
            const groupPercent = Math.round(
              (groupCompletedCount / groupStages.length) * 100,
            );
            const isOpen = openGroup === group;

            return (
              <section
                key={group}
                className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm"
              >
                <button
                  type="button"
                  onClick={() =>
                    setOpenGroup((current) => (current === group ? null : group))
                  }
                  aria-expanded={isOpen}
                  aria-controls={`quran-stage-group-${group}`}
                  className={`flex min-h-20 w-full items-center gap-3 px-4 py-3 text-left transition sm:px-5 ${
                    isOpen ? "bg-emerald-50/60" : "hover:bg-slate-50"
                  }`}
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 shadow-sm">
                    <StageGroupIcon group={group} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-black text-slate-950">
                      {labels.groups[group]}
                    </span>
                    <span className="mt-1 block text-xs font-semibold text-slate-500">
                      {labels.stage.progress
                        .replace("{completed}", String(groupCompletedCount))
                        .replace("{total}", String(groupStages.length))}
                    </span>
                    <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <span
                        className="block h-full rounded-full bg-emerald-500 transition-[width]"
                        style={{ width: `${groupPercent}%` }}
                      />
                    </span>
                  </span>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-800">
                    {groupCompletedCount}/{groupStages.length}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-xs font-black text-slate-500 transition ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  >
                    ▼
                  </span>
                </button>

                {isOpen && (
                  <div
                    id={`quran-stage-group-${group}`}
                    className="border-t border-slate-300 bg-slate-50/70 p-2 sm:p-3"
                  >
                    {canManage && groupCompletedCount < groupStages.length && (
                      <div className="mb-3 flex justify-end">
                        <button
                          type="button"
                          onClick={() => markGroupCompleted(group)}
                          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-black text-emerald-700 shadow-sm transition hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-100"
                        >
                          <span aria-hidden="true">✓</span>
                          {labels.stage.completeGroup}
                        </button>
                      </div>
                    )}

                    <div className="space-y-2">
                      {groupStages.map((stage) => {
                        const completed = completedByStageId[stage.id];
                        const isNext = nextStage?.id === stage.id;

                        return (
                          <div
                            key={stage.id}
                            className={`flex min-w-0 items-center gap-3 rounded-xl border px-3 py-3 shadow-sm ${
                              isNext
                                ? "border-sky-300 bg-sky-50"
                                : completed
                                  ? "border-emerald-200 bg-emerald-50/70"
                                  : "border-slate-300 bg-white"
                            }`}
                          >
                            <button
                              type="button"
                              disabled={!canManage}
                              onClick={() => toggleStage(stage.id)}
                              aria-pressed={completed}
                              className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border text-sm font-black shadow-sm transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-100 disabled:cursor-not-allowed disabled:opacity-70 ${
                                completed
                                  ? "border-emerald-600 bg-emerald-600 text-white"
                                  : "border-slate-300 bg-white text-transparent hover:border-emerald-500"
                              }`}
                            >
                              ✓
                            </button>

                            <div className="min-w-0 flex-1">
                              <div className="flex min-w-0 flex-wrap items-center gap-2">
                                <span className="shrink-0 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-black text-slate-500">
                                  {String(stage.sortOrder).padStart(2, "0")}
                                </span>
                                <p
                                  className={`break-words font-black ${
                                    completed
                                      ? "text-emerald-800"
                                      : "text-slate-950"
                                  }`}
                                >
                                  {stage.title}
                                </p>
                                {isNext && (
                                  <span className="rounded-full border border-sky-200 bg-white px-2.5 py-1 text-[10px] font-black text-sky-700">
                                    {labels.stage.quickComplete}
                                  </span>
                                )}
                              </div>

                              {completed &&
                                (stage.progress.completedAtLabel ||
                                  stage.progress.assessedByName) && (
                                  <p className="mt-1 text-xs font-semibold text-slate-500">
                                    {stage.progress.completedAtLabel ||
                                      labels.stage.noValue}
                                    {stage.progress.assessedByName
                                      ? ` · ${stage.progress.assessedByName}`
                                      : ""}
                                  </p>
                                )}
                            </div>

                            {completed && (
                              <span className="hidden shrink-0 rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-black text-emerald-800 sm:inline-flex">
                                {labels.statuses.completed}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>

        <div className="sticky bottom-3 z-10 flex flex-col gap-3 rounded-2xl border border-slate-300 bg-white/95 p-3 shadow-xl backdrop-blur sm:flex-row sm:items-center sm:justify-between">
          <p
            className={`text-sm font-bold ${
              hasChanges ? "text-[#264253]" : "text-slate-500"
            }`}
          >
            {canManage
              ? hasChanges
                ? labels.actions.pendingChanges
                : labels.actions.noChanges
              : labels.actions.readOnly}
          </p>
          {canManage && (
            <StageSubmitButton
              disabled={!hasChanges}
              labels={labels.actions}
            />
          )}
        </div>
      </form>

      <section className="overflow-hidden rounded-2xl border border-emerald-300 bg-white shadow-sm">
        <button
          type="button"
          onClick={() => toggleReadingSection("profile")}
          aria-expanded={openReadingSection === "profile"}
          aria-controls="quran-reading-profile"
          className={`flex min-h-20 w-full items-center gap-3 px-4 py-3 text-left transition sm:px-5 ${
            openReadingSection === "profile"
              ? "bg-emerald-50/70"
              : "hover:bg-emerald-50/50"
          }`}
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-emerald-200 bg-emerald-100 text-emerald-700 shadow-sm">
            <ReadingIcon />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-black tracking-[0.1em] text-emerald-700">
              {labels.reading.eyebrow}
            </span>
            <span className="mt-1 block break-words font-black text-slate-950">
              {labels.reading.title}
            </span>
            <span className="mt-1 block truncate text-xs font-semibold text-slate-500">
              {currentPosition || labels.reading.description}
            </span>
          </span>
          <span
            aria-hidden="true"
            className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-xs font-black text-slate-500 transition ${
              openReadingSection === "profile" ? "rotate-180" : ""
            }`}
          >
            ▼
          </span>
        </button>

        {openReadingSection === "profile" && (
          <form
            id="quran-reading-profile"
            action={saveStudentQuranReadingProfile}
            className="border-t border-emerald-200 bg-emerald-50/30 p-4 sm:p-5"
          >
            <input type="hidden" name="studentId" value={studentId} />

            <div className="grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className="text-sm font-black text-slate-700">
                  {labels.reading.quranStartedAt}
                </span>
                <input
                  type="date"
                  name="quranStartedAt"
                  defaultValue={readingProfile.quranStartedAt}
                  disabled={!canManage}
                  className={fieldClassName}
                />
              </label>
              <label className="block">
                <span className="text-sm font-black text-slate-700">
                  {labels.reading.lastReadingDate}
                </span>
                <input
                  type="date"
                  name="lastReadingDate"
                  defaultValue={readingProfile.lastReadingDate}
                  disabled={!canManage}
                  className={fieldClassName}
                />
              </label>
              <label className="block md:col-span-2">
                <span className="text-sm font-black text-slate-700">
                  {labels.reading.readingLevel}
                </span>
                <select
                  name="readingLevel"
                  defaultValue={readingProfile.readingLevel}
                  disabled={!canManage}
                  className={fieldClassName}
                >
                  <option value="">—</option>
                  {Object.entries(labels.reading.levels).map(
                    ([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <label className="block">
                <span className="text-sm font-black text-slate-700">
                  {labels.reading.currentJuz}
                </span>
                <input
                  type="number"
                  min="1"
                  max="30"
                  name="currentJuz"
                  defaultValue={readingProfile.currentJuz}
                  disabled={!canManage}
                  className={fieldClassName}
                />
              </label>
              <label className="block">
                <span className="text-sm font-black text-slate-700">
                  {labels.reading.currentPage}
                </span>
                <input
                  type="number"
                  min="1"
                  max="1000"
                  name="currentPage"
                  defaultValue={readingProfile.currentPage}
                  disabled={!canManage}
                  className={fieldClassName}
                />
              </label>
              <label className="block md:col-span-2">
                <span className="text-sm font-black text-slate-700">
                  {labels.reading.currentSurah}
                </span>
                <input
                  type="text"
                  maxLength={200}
                  name="currentSurah"
                  defaultValue={readingProfile.currentSurah}
                  disabled={!canManage}
                  className={fieldClassName}
                />
              </label>
              <label className="block md:col-span-2">
                <span className="text-sm font-black text-slate-700">
                  {labels.reading.teacherNote}
                </span>
                <textarea
                  name="teacherNote"
                  defaultValue={readingProfile.teacherNote}
                  disabled={!canManage}
                  maxLength={1000}
                  rows={3}
                  placeholder={labels.reading.teacherNotePlaceholder}
                  className={textareaClassName}
                />
              </label>
            </div>

            {(readingProfile.assessedAtLabel ||
              readingProfile.assessedByName) && (
              <p className="mt-4 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-500">
                {labels.reading.lastAssessment}: {" "}
                {readingProfile.assessedAtLabel || "—"} · {" "}
                {labels.reading.assessedBy}: {" "}
                {readingProfile.assessedByName || "—"}
              </p>
            )}
            <div className="mt-4">
              <ReadingSubmitButtons
                canManage={canManage}
                labels={labels.actions}
              />
            </div>
          </form>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm">
        <button
          type="button"
          onClick={() => toggleReadingSection("logs")}
          aria-expanded={openReadingSection === "logs"}
          aria-controls="quran-reading-logs"
          className={`flex min-h-20 w-full items-center gap-3 px-4 py-3 text-left transition sm:px-5 ${
            openReadingSection === "logs" ? "bg-slate-50" : "hover:bg-slate-50"
          }`}
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-slate-200 bg-slate-100 text-slate-600 shadow-sm">
            <HistoryIcon />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block break-words font-black text-slate-950">
              {labels.reading.logTitle}
            </span>
            <span className="mt-1 block text-xs font-semibold text-slate-500">
              {labels.reading.logDescription}
            </span>
          </span>
          <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-black text-slate-700">
            {readingLogs.length}
          </span>
          <span
            aria-hidden="true"
            className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-xs font-black text-slate-500 transition ${
              openReadingSection === "logs" ? "rotate-180" : ""
            }`}
          >
            ▼
          </span>
        </button>

        {openReadingSection === "logs" && (
          <div
            id="quran-reading-logs"
            className="border-t border-slate-300 bg-slate-50/70 p-3 sm:p-4"
          >
            {readingLogs.length === 0 ? (
              <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm font-semibold text-slate-500 shadow-sm">
                {labels.reading.noLogs}
              </p>
            ) : (
              <div className="space-y-2">
                {readingLogs.map((log) => (
                  <article
                    key={log.id}
                    className="rounded-xl border border-slate-300 bg-white p-3 shadow-sm"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <p className="font-black text-slate-950">
                          {log.lessonDateLabel}
                        </p>
                        <p className="mt-1 break-words text-xs font-semibold text-slate-500">
                          {log.className || "—"} · {" "}
                          {labels.reading.levels[log.readingLevel]}
                        </p>
                      </div>
                      <span className="w-fit rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-800">
                        {labels.reading.currentJuz} {log.juzNumber ?? "—"} · {" "}
                        {labels.reading.currentPage} {log.pageNumber ?? "—"}
                      </span>
                    </div>
                    {log.surahName && (
                      <p className="mt-2 text-sm font-bold text-slate-700">
                        {log.surahName}
                      </p>
                    )}
                    {log.teacherNote && (
                      <p className="mt-2 whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm leading-6 text-slate-600">
                        {log.teacherNote}
                      </p>
                    )}
                    <p className="mt-2 text-xs font-semibold text-slate-400">
                      {labels.reading.assessedBy}: {log.assessedByName}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
