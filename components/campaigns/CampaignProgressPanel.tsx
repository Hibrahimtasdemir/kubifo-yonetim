"use client";

import { useMemo, useState } from "react";
import { updateCampaignTaskProgress } from "@/app/kampanyalar/[id]/actions";
import type {
  CampaignStudentProgress,
  CampaignTaskDetail,
} from "@/lib/campaigns/detail";

type Props = {
  campaignId: string;
  locale: "tr" | "de";
  userRole: string;
  canTrack: boolean;
  tasks: CampaignTaskDetail[];
  students: CampaignStudentProgress[];
};

type ProgressFilter =
  | "all"
  | "not_started"
  | "in_progress"
  | "completed";

function getStudentStatus(
  student: CampaignStudentProgress,
): Exclude<ProgressFilter, "all"> {
  if (student.percent >= 100) {
    return "completed";
  }

  if (student.percent <= 0) {
    return "not_started";
  }

  return "in_progress";
}

function StudentCard({
  campaignId,
  locale,
  canTrack,
  tasks,
  student,
}: {
  campaignId: string;
  locale: "tr" | "de";
  canTrack: boolean;
  tasks: CampaignTaskDetail[];
  student: CampaignStudentProgress;
}) {
  const isGerman = locale === "de";

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-black text-slate-950">
            {student.studentName}
          </h3>

          {student.classNames.length > 0 && (
            <p className="mt-1 text-xs font-bold text-slate-500">
              {student.classNames.join(", ")}
            </p>
          )}
        </div>

        <div className="text-right">
          <p className="text-lg font-black text-violet-700">
            {student.percent}%
          </p>
          <p className="text-xs font-bold text-slate-500">
            {student.completedTaskCount}/{student.taskCount}{" "}
            {isGerman ? "erledigt" : "tamamlandı"}
          </p>
        </div>
      </div>

      <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-emerald-500"
          style={{
            width: `${student.percent}%`,
          }}
        />
      </div>

      <div className="mt-4 grid gap-3">
        {tasks.map((task) => {
          const state = student.tasks.find(
            (item) => item.taskId === task.id,
          );

          return (
            <div
              key={task.id}
              className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="text-sm font-black text-slate-900">
                  {task.title}
                </p>

                {task.taskType === "counter" && (
                  <p className="mt-1 text-xs font-bold text-slate-500">
                    {state?.currentValue ?? 0}/
                    {task.targetValue ?? 0} {task.unit}
                  </p>
                )}
              </div>

              {canTrack && task.taskType === "check" && (
                <form action={updateCampaignTaskProgress}>
                  <input
                    type="hidden"
                    name="campaignId"
                    value={campaignId}
                  />
                  <input
                    type="hidden"
                    name="taskId"
                    value={task.id}
                  />
                  <input
                    type="hidden"
                    name="studentId"
                    value={student.studentId}
                  />
                  <input
                    type="hidden"
                    name="mode"
                    value={
                      state?.completed ? "undo" : "complete"
                    }
                  />

                  <button
                    type="submit"
                    className={`inline-flex min-h-10 items-center justify-center rounded-xl px-4 py-2 text-sm font-black ${
                      state?.completed
                        ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "bg-[#264253] text-white"
                    }`}
                  >
                    {state?.completed
                      ? isGerman
                        ? "✓ Erledigt"
                        : "✓ Tamamlandı"
                      : isGerman
                        ? "Erledigen"
                        : "Tamamla"}
                  </button>
                </form>
              )}

              {canTrack && task.taskType === "counter" && (
                <form
                  action={updateCampaignTaskProgress}
                  className="flex items-center gap-2"
                >
                  <input
                    type="hidden"
                    name="campaignId"
                    value={campaignId}
                  />
                  <input
                    type="hidden"
                    name="taskId"
                    value={task.id}
                  />
                  <input
                    type="hidden"
                    name="studentId"
                    value={student.studentId}
                  />
                  <input
                    type="hidden"
                    name="mode"
                    value="counter"
                  />

                  <input
                    aria-label={task.title}
                    type="number"
                    name="currentValue"
                    min={0}
                    max={1000000}
                    defaultValue={state?.currentValue ?? 0}
                    className="h-10 w-24 rounded-xl border border-slate-300 bg-white px-3 text-sm font-black"
                  />

                  <button
                    type="submit"
                    className="inline-flex h-10 items-center justify-center rounded-xl bg-violet-600 px-4 text-sm font-black text-white"
                  >
                    {isGerman ? "Speichern" : "Kaydet"}
                  </button>
                </form>
              )}
            </div>
          );
        })}
      </div>
    </article>
  );
}

export default function CampaignProgressPanel({
  campaignId,
  locale,
  userRole,
  canTrack,
  tasks,
  students,
}: Props) {
  const isGerman = locale === "de";
  const isGuardian = userRole === "guardian";

  const [query, setQuery] = useState("");
  const [filter, setFilter] =
    useState<ProgressFilter>("all");
  const [openClass, setOpenClass] =
    useState<string | null>(null);

  const filteredStudents = useMemo(() => {
    const normalizedQuery = query
      .trim()
      .toLocaleLowerCase(
        isGerman ? "de-DE" : "tr-TR",
      );

    return students.filter((student) => {
      const matchesQuery =
        !normalizedQuery ||
        student.studentName
          .toLocaleLowerCase(
            isGerman ? "de-DE" : "tr-TR",
          )
          .includes(normalizedQuery);

      const matchesFilter =
        filter === "all" ||
        getStudentStatus(student) === filter;

      return matchesQuery && matchesFilter;
    });
  }, [filter, isGerman, query, students]);

  const groupedStudents = useMemo(() => {
    const groups = new Map<
      string,
      CampaignStudentProgress[]
    >();

    for (const student of filteredStudents) {
      const className =
        student.classNames[0] ??
        (isGerman
          ? "Ohne Klasse"
          : "Sınıfsız");

      const current = groups.get(className) ?? [];
      current.push(student);
      groups.set(className, current);
    }

    return Array.from(groups.entries()).sort(
      ([a], [b]) =>
        a.localeCompare(
          b,
          isGerman ? "de" : "tr",
        ),
    );
  }, [filteredStudents, isGerman]);

  if (students.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm font-bold text-slate-500">
        {isGerman
          ? "Für diese Kampagne wurden keine Schüler gefunden."
          : "Bu kampanya için öğrenci bulunamadı."}
      </div>
    );
  }

  if (isGuardian) {
    return (
      <div className="space-y-4">
        {students.map((student) => (
          <StudentCard
            key={student.studentId}
            campaignId={campaignId}
            locale={locale}
            canTrack={canTrack}
            tasks={tasks}
            student={student}
          />
        ))}
      </div>
    );
  }

  const filterOptions: Array<{
    value: ProgressFilter;
    label: string;
  }> = [
    {
      value: "all",
      label: isGerman ? "Alle" : "Tümü",
    },
    {
      value: "not_started",
      label: isGerman
        ? "Nicht begonnen"
        : "Başlamadı",
    },
    {
      value: "in_progress",
      label: isGerman
        ? "In Bearbeitung"
        : "Devam ediyor",
    },
    {
      value: "completed",
      label: isGerman
        ? "Abgeschlossen"
        : "Tamamlandı",
    },
  ];

  return (
    <div>
      <div className="mb-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <label className="relative block">
            <span className="sr-only">
              {isGerman
                ? "Schüler suchen"
                : "Öğrenci ara"}
            </span>

            <input
              type="search"
              value={query}
              onChange={(event) =>
                setQuery(event.target.value)
              }
              placeholder={
                isGerman
                  ? "Schüler suchen..."
                  : "Öğrenci ara..."
              }
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold outline-none transition focus:border-violet-400"
            />
          </label>

          <div className="flex flex-wrap gap-2">
            {filterOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() =>
                  setFilter(option.value)
                }
                className={`inline-flex min-h-10 items-center justify-center rounded-xl px-3 py-2 text-xs font-black transition ${
                  filter === option.value
                    ? "bg-violet-600 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:border-violet-200 hover:text-violet-700"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {groupedStudents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm font-bold text-slate-500">
          {isGerman
            ? "Keine passenden Schüler gefunden."
            : "Aramaya uygun öğrenci bulunamadı."}
        </div>
      ) : (
        <div className="space-y-3">
          {groupedStudents.map(
            ([className, classStudents]) => {
              const average =
                classStudents.length === 0
                  ? 0
                  : Math.round(
                      classStudents.reduce(
                        (sum, student) =>
                          sum + student.percent,
                        0,
                      ) / classStudents.length,
                    );

              const completedCount =
                classStudents.filter(
                  (student) =>
                    student.percent >= 100,
                ).length;

              const isOpen =
                openClass === className ||
                Boolean(query.trim());

              return (
                <section
                  key={className}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setOpenClass((current) =>
                        current === className
                          ? null
                          : className,
                      )
                    }
                    className="flex w-full items-center justify-between gap-4 p-4 text-left transition hover:bg-slate-50 sm:p-5"
                    aria-expanded={isOpen}
                  >
                    <div className="min-w-0">
                      <h3 className="font-black text-slate-950">
                        {className}
                      </h3>

                      <p className="mt-1 text-xs font-bold text-slate-500">
                        {classStudents.length}{" "}
                        {isGerman
                          ? "Schüler"
                          : "öğrenci"}
                        {" · "}
                        {completedCount}{" "}
                        {isGerman
                          ? "abgeschlossen"
                          : "tamamladı"}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-4">
                      <div className="hidden text-right sm:block">
                        <p className="text-lg font-black text-violet-700">
                          %{average}
                        </p>
                        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                          {isGerman
                            ? "Durchschnitt"
                            : "ortalama"}
                        </p>
                      </div>

                      <span
  aria-hidden="true"
  className={`inline-block h-0 w-0 border-x-[6px] border-x-transparent border-t-[7px] border-t-slate-950 transition-transform ${
    isOpen ? "rotate-180" : ""
  }`}
/>
                    </div>
                  </button>

                  <div className="h-1.5 bg-slate-100">
                    <div
                      className="h-full bg-emerald-500"
                      style={{
                        width: `${average}%`,
                      }}
                    />
                  </div>

                  {isOpen && (
                    <div className="space-y-4 border-t border-slate-100 bg-slate-50/70 p-4 sm:p-5">
                      {classStudents.map(
                        (student) => (
                          <StudentCard
                            key={student.studentId}
                            campaignId={
                              campaignId
                            }
                            locale={locale}
                            canTrack={canTrack}
                            tasks={tasks}
                            student={student}
                          />
                        ),
                      )}
                    </div>
                  )}
                </section>
              );
            },
          )}
        </div>
      )}
    </div>
  );
}