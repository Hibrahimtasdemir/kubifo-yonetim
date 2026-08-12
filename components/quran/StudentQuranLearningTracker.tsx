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

type StageStatus =
  | "working"
  | "with_help"
  | "independent"
  | "completed"
  | "review_needed";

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
      notStarted: string;
      working: string;
      withHelp: string;
      independent: string;
      completed: string;
      reviewNeeded: string;
    };
    summary: {
      total: string;
      completed: string;
      working: string;
      independent: string;
      reviewNeeded: string;
      notStarted: string;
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
      className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-sm font-black text-white transition hover:bg-[#1f3745] disabled:cursor-not-allowed disabled:bg-slate-300 sm:w-auto"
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

  if (!canManage) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
      <button
        name="intent"
        value="profile"
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#9fb2bc] bg-white px-5 py-3 text-sm font-black text-[#264253] transition hover:bg-[#edf4f7] disabled:opacity-60"
      >
        {pending ? labels.saving : labels.saveProfile}
      </button>
      <button
        name="intent"
        value="profile_and_log"
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-5 py-3 text-sm font-black text-white transition hover:bg-emerald-700 disabled:opacity-60"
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
    const groupStageIds = new Set(
      stages.filter((stage) => stage.group === group).map((stage) => stage.id),
    );

    setCompletedByStageId((current) => ({
      ...current,
      ...Object.fromEntries(
        Array.from(groupStageIds).map((stageId) => [stageId, true]),
      ),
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

  return (
    <div className="space-y-4">
      <form action={saveStudentQuranStageProgress} className="space-y-4">
        <input type="hidden" name="studentId" value={studentId} />
        <input
          type="hidden"
          name="stagePayload"
          value={JSON.stringify(payload)}
        />

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-4 px-4 py-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-2xl font-black text-slate-950">
                  {completedCount}/{stages.length}
                </p>
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                  {completionPercentage}%
                </span>
                <span className="text-sm font-bold text-slate-500">
                  {labels.summary.completed}
                </span>
              </div>

              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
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

            {canManage && remainingCount > 0 && (
              <button
                type="button"
                onClick={markAllCompleted}
                className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-black text-emerald-700 transition hover:bg-emerald-100 lg:w-auto"
              >
                ✓ {labels.stage.completeAll}
              </button>
            )}
          </div>
        </section>

        <div className="space-y-3">
          {GROUP_ORDER.map((group) => {
            const groupStages = stages.filter((stage) => stage.group === group);

            if (groupStages.length === 0) {
              return null;
            }

            const groupCompletedCount = groupStages.filter(
              (stage) => completedByStageId[stage.id],
            ).length;
            const isOpen = openGroup === group;

            return (
              <section
                key={group}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
                <button
                  type="button"
                  onClick={() =>
                    setOpenGroup((current) => (current === group ? null : group))
                  }
                  aria-expanded={isOpen}
                  aria-controls={`quran-stage-group-${group}`}
                  className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-50 sm:px-5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-black text-slate-950">
                      {labels.groups[group]}
                    </span>
                    <span className="mt-1 block text-xs font-semibold text-slate-500">
                      {labels.stage.progress
                        .replace("{completed}", String(groupCompletedCount))
                        .replace("{total}", String(groupStages.length))}
                    </span>
                  </span>
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
                    {groupCompletedCount}/{groupStages.length}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`text-sm font-black text-slate-400 transition ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  >
                    ▼
                  </span>
                </button>

                {isOpen && (
                  <div
                    id={`quran-stage-group-${group}`}
                    className="border-t border-slate-200 bg-slate-50 p-2 sm:p-3"
                  >
                    {canManage && groupCompletedCount < groupStages.length && (
                      <div className="mb-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() => markGroupCompleted(group)}
                          className="inline-flex min-h-9 items-center justify-center rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-black text-emerald-700 transition hover:bg-emerald-50"
                        >
                          ✓ {labels.stage.completeGroup}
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
                            className={`flex min-w-0 items-center gap-3 rounded-xl border px-3 py-2.5 ${
                              isNext
                                ? "border-sky-200 bg-sky-50"
                                : completed
                                  ? "border-emerald-100 bg-emerald-50/60"
                                  : "border-slate-200 bg-white"
                            }`}
                          >
                            <button
                              type="button"
                              disabled={!canManage}
                              onClick={() => toggleStage(stage.id)}
                              aria-pressed={completed}
                              className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border text-sm font-black transition disabled:cursor-not-allowed disabled:opacity-70 ${
                                completed
                                  ? "border-emerald-600 bg-emerald-600 text-white"
                                  : "border-slate-300 bg-white text-transparent hover:border-emerald-500"
                              }`}
                            >
                              ✓
                            </button>

                            <div className="min-w-0 flex-1">
                              <div className="flex min-w-0 items-center gap-2">
                                <span className="shrink-0 text-xs font-black text-slate-400">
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
                              <span className="hidden shrink-0 rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800 sm:inline-flex">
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

        <div className="sticky bottom-3 z-10 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-bold text-slate-600">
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

      <section className="overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm">
        <button
          type="button"
          onClick={() => toggleReadingSection("profile")}
          aria-expanded={openReadingSection === "profile"}
          aria-controls="quran-reading-profile"
          className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-emerald-50/50 sm:px-5"
        >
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
            className={`text-sm font-black text-slate-400 transition ${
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
            className="border-t border-emerald-100 bg-emerald-50/30 p-4 sm:p-5"
          >
            <input type="hidden" name="studentId" value={studentId} />

            <div className="grid gap-3 md:grid-cols-2">
              <label className="block">
                <span className="text-sm font-black text-slate-700">
                  {labels.reading.quranStartedAt}
                </span>
                <input
                  type="date"
                  name="quranStartedAt"
                  defaultValue={readingProfile.quranStartedAt}
                  disabled={!canManage}
                  className="mt-1.5 min-h-10 w-full rounded-xl border border-slate-200 px-3 disabled:bg-slate-100"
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
                  className="mt-1.5 min-h-10 w-full rounded-xl border border-slate-200 px-3 disabled:bg-slate-100"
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
                  className="mt-1.5 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 disabled:bg-slate-100"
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
                  className="mt-1.5 min-h-10 w-full rounded-xl border border-slate-200 px-3 disabled:bg-slate-100"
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
                  className="mt-1.5 min-h-10 w-full rounded-xl border border-slate-200 px-3 disabled:bg-slate-100"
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
                  className="mt-1.5 min-h-10 w-full rounded-xl border border-slate-200 px-3 disabled:bg-slate-100"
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
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm disabled:bg-slate-100"
                />
              </label>
            </div>

            {(readingProfile.assessedAtLabel ||
              readingProfile.assessedByName) && (
              <p className="mt-3 text-xs font-semibold text-slate-500">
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

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <button
          type="button"
          onClick={() => toggleReadingSection("logs")}
          aria-expanded={openReadingSection === "logs"}
          aria-controls="quran-reading-logs"
          className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-50 sm:px-5"
        >
          <span className="min-w-0 flex-1">
            <span className="block break-words font-black text-slate-950">
              {labels.reading.logTitle}
            </span>
            <span className="mt-1 block text-xs font-semibold text-slate-500">
              {labels.reading.logDescription}
            </span>
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-700">
            {readingLogs.length}
          </span>
          <span
            aria-hidden="true"
            className={`text-sm font-black text-slate-400 transition ${
              openReadingSection === "logs" ? "rotate-180" : ""
            }`}
          >
            ▼
          </span>
        </button>

        {openReadingSection === "logs" && (
          <div
            id="quran-reading-logs"
            className="border-t border-slate-200 bg-slate-50 p-3 sm:p-4"
          >
            {readingLogs.length === 0 ? (
              <p className="rounded-xl bg-white p-4 text-sm font-semibold text-slate-500">
                {labels.reading.noLogs}
              </p>
            ) : (
              <div className="space-y-2">
                {readingLogs.map((log) => (
                  <article
                    key={log.id}
                    className="rounded-xl border border-slate-200 bg-white p-3"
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
                      <span className="w-fit rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">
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
                      <p className="mt-2 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm leading-6 text-slate-600">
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