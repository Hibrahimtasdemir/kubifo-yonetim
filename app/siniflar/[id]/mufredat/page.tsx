import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireClassCurriculumAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { LessonPreparationStatus } from "@/lib/curriculum/lesson-preparation";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";
import ToastNotification from "@/components/ui/ToastNotification";
import ClassCurriculumAccordion from "@/components/curriculum/ClassCurriculumAccordion";
import {
  assignCurriculumToClass,
  generateCurriculumLessonSchedule,
} from "./actions";

type ProgramStatus = "draft" | "published" | "archived";
type ScheduleStatus = "planned" | "cancelled" | "unscheduled";

type Relation<T> = T | T[] | null;

type ClassRoom = {
  id: string;
  name: string;
  academic_year: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
  education_level_id: string | null;
};

type EducationLevel = {
  id: string;
  name_tr: string;
  name_de: string;
  age_label_tr: string | null;
  age_label_de: string | null;
};

type AcademicYear = {
  id: string;
  label: string;
};

type CurriculumProgram = {
  id: string;
  title: string;
  status: ProgramStatus;
  total_weeks: number;
  age_group_label: string | null;
  education_level_id: string;
  academic_year_id: string;
  atlasia_reference_academic_year: string | null;
  atlasia_uses_previous_year: boolean;
  education_levels: Relation<EducationLevel>;
  academic_years: Relation<AcademicYear>;
};

type CurriculumAssignment = {
  id: string;
  class_id: string;
  curriculum_program_id: string;
  assigned_at: string;
  is_active: boolean;
};

type CurriculumWeek = {
  id: string;
  week_number: number;
  main_theme: string;
  itikat_content: string;
  siyer_content: string;
  ahlak_content: string;
  ibadet_content: string;
  weekly_hadith: string | null;
  atlasia_content: string;
};

type WeekProgress = {
  id: string;
  curriculum_week_id: string;
  is_completed: boolean;
  completed_at: string | null;
  completed_by_user_id: string | null;
  teacher_note: string | null;
};

type LessonSchedule = {
  id: string;
  curriculum_week_id: string;
  planned_date: string | null;
  schedule_status: ScheduleStatus;
  is_manual: boolean;
  admin_note: string | null;
};

type UserProfile = {
  id: string;
  full_name: string;
};

type LessonPreparationSummary = {
  curriculum_week_id: string;
  status: LessonPreparationStatus;
};

type ClassCurriculumPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    success?: string;
    error?: string;
    week?: string;
  }>;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function firstRelation<T>(value: Relation<T>) {
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return value;
}

function formatDateTime(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Berlin",
  }).format(new Date(value));
}

function formatDate(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    dateStyle: "medium",
  }).format(new Date(`${value}T12:00:00Z`));
}

function parseRequestedWeek(value: string | undefined) {
  if (!value || !/^\d{1,2}$/.test(value)) {
    return null;
  }

  const weekNumber = Number(value);

  return weekNumber >= 1 && weekNumber <= 40 ? weekNumber : null;
}

export default async function ClassCurriculumPage({
  params,
  searchParams,
}: ClassCurriculumPageProps) {
  const [{ id }, searchParamsValue, locale, t] = await Promise.all([
    params,
    searchParams,
    getLocale(),
    getTranslations("ClassCurriculum"),
  ]);

  if (!UUID_PATTERN.test(id)) {
    notFound();
  }

  const currentUser = await requireClassCurriculumAccess(id);
  const isAdmin = currentUser.role === "admin";

  const classResponse = await supabaseAdmin
    .from("classes")
    .select(
      "id, name, academic_year, meeting_day, start_time, end_time, education_level_id",
    )
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle();

  if (classResponse.error || !classResponse.data) {
    notFound();
  }

  const classRoom = classResponse.data as ClassRoom;

  const assignmentResponse = await supabaseAdmin
    .from("class_curriculum_assignments")
    .select(
      "id, class_id, curriculum_program_id, assigned_at, is_active",
    )
    .eq("class_id", classRoom.id)
    .eq("is_active", true)
    .maybeSingle();

  if (assignmentResponse.error) {
    console.error("[Sınıf müfredat ataması alınamadı]", {
      message: assignmentResponse.error.message,
      code: assignmentResponse.error.code,
    });
  }

  const assignment = assignmentResponse.data as CurriculumAssignment | null;

  let availablePrograms: CurriculumProgram[] = [];
  let availableProgramsError: unknown = null;

  if (isAdmin && !assignment) {
    let programsQuery = supabaseAdmin
      .from("curriculum_programs")
      .select(
        `
          id,
          title,
          status,
          total_weeks,
          age_group_label,
          education_level_id,
          academic_year_id,
          atlasia_reference_academic_year,
          atlasia_uses_previous_year,
          education_levels (
            id,
            name_tr,
            name_de,
            age_label_tr,
            age_label_de
          ),
          academic_years (
            id,
            label
          )
        `,
      )
      .eq("status", "published")
      .order("created_at", { ascending: false });

    if (classRoom.education_level_id) {
      programsQuery = programsQuery.eq(
        "education_level_id",
        classRoom.education_level_id,
      );
    }

    const programsResponse = await programsQuery;

    availablePrograms = (programsResponse.data ?? []) as unknown as CurriculumProgram[];
    availableProgramsError = programsResponse.error;

    if (programsResponse.error) {
      console.error("[Atanabilir müfredatlar alınamadı]", {
        message: programsResponse.error.message,
        code: programsResponse.error.code,
      });
    }
  }

  const successMessages: Record<
    string,
    { title: string; description: string }
  > = {
    assigned: {
      title: t("toast.assigned.title"),
      description: t("toast.assigned.description"),
    },
    "already-assigned": {
      title: t("toast.alreadyAssigned.title"),
      description: t("toast.alreadyAssigned.description"),
    },
    "week-completed": {
      title: t("toast.weekCompleted.title"),
      description: t("toast.weekCompleted.description"),
    },
    "week-reopened": {
      title: t("toast.weekReopened.title"),
      description: t("toast.weekReopened.description"),
    },
    "note-saved": {
      title: t("toast.noteSaved.title"),
      description: t("toast.noteSaved.description"),
    },
    "calendar-generated": {
      title: t("toast.calendarGenerated.title"),
      description: t("toast.calendarGenerated.description"),
    },
    "calendar-already-generated": {
      title: t("toast.calendarAlreadyGenerated.title"),
      description: t("toast.calendarAlreadyGenerated.description"),
    },
    "calendar-updated": {
      title: t("toast.calendarUpdated.title"),
      description: t("toast.calendarUpdated.description"),
    },
  };

  const errorMessages: Record<string, string> = {
    "class-not-found": t("errors.classNotFound"),
    "program-not-found": t("errors.programNotFound"),
    "program-not-published": t("errors.programNotPublished"),
    "assignment-check-failed": t("errors.assignmentCheckFailed"),
    "education-level-mismatch": t("errors.educationLevelMismatch"),
    "class-level-update-failed": t("errors.classLevelUpdateFailed"),
    "assignment-already-exists": t("errors.assignmentAlreadyExists"),
    "assignment-failed": t("errors.assignmentFailed"),
    "assignment-not-found": t("errors.assignmentNotFound"),
    "week-not-found": t("errors.weekNotFound"),
    "progress-check-failed": t("errors.progressCheckFailed"),
    "progress-save-failed": t("errors.progressSaveFailed"),
    "note-too-long": t("errors.noteTooLong"),
    "calendar-class-not-found": t("errors.calendarClassNotFound"),
    "calendar-assignment-not-found": t("errors.calendarAssignmentNotFound"),
    "calendar-check-failed": t("errors.calendarCheckFailed"),
    "calendar-day-unsupported": t("errors.calendarDayUnsupported"),
    "calendar-program-not-found": t("errors.calendarProgramNotFound"),
    "calendar-academic-year-not-found": t(
      "errors.calendarAcademicYearNotFound",
    ),
    "calendar-weeks-not-found": t("errors.calendarWeeksNotFound"),
    "calendar-week-not-found": t("errors.calendarWeekNotFound"),
    "calendar-breaks-missing": t("errors.calendarBreaksMissing"),
    "calendar-no-available-dates": t("errors.calendarNoAvailableDates"),
    "calendar-generate-failed": t("errors.calendarGenerateFailed"),
    "calendar-invalid-status": t("errors.calendarInvalidStatus"),
    "calendar-note-too-long": t("errors.calendarNoteTooLong"),
    "calendar-date-required": t("errors.calendarDateRequired"),
    "calendar-date-outside-year": t("errors.calendarDateOutsideYear"),
    "calendar-date-blocked": t("errors.calendarDateBlocked"),
    "calendar-update-failed": t("errors.calendarUpdateFailed"),
  };

  const successMessage = searchParamsValue.success
    ? successMessages[searchParamsValue.success]
    : null;
  const errorMessage = searchParamsValue.error
    ? errorMessages[searchParamsValue.error] ?? t("errors.generic")
    : null;

  const primaryActionClassName =
    "inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-5 py-3 text-sm font-black text-white shadow-sm shadow-[#264253]/20 transition hover:from-[#1d3542] hover:to-[#264253] hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/20";
  const secondaryActionClassName =
    "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15";
  const brandSoftActionClassName =
    "inline-flex min-h-11 items-center justify-center rounded-xl border border-[#264253]/25 bg-[#edf4f7] px-4 py-3 text-sm font-black text-[#264253] shadow-sm transition hover:border-[#264253]/40 hover:bg-[#dfecef] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15";

  if (!assignment) {
    const databaseError = Boolean(
      assignmentResponse.error || availableProgramsError,
    );

    return (
      <main className="min-h-screen bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
        <div className="mx-auto max-w-[1320px]">
          <PageHeader
            eyebrow={t("header.eyebrow")}
            title={classRoom.name}
            description={t("header.description", {
              academicYear: classRoom.academic_year,
            })}
            actions={
              <Link
                href={`/siniflar/${classRoom.id}`}
                className={secondaryActionClassName}
              >
                {t("actions.backToClass")}
              </Link>
            }
          />

          {successMessage && (
            <ToastNotification
              type="success"
              title={successMessage.title}
              description={successMessage.description}
            />
          )}

          {errorMessage && (
            <div
              role="alert"
              className="mb-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-800 shadow-sm"
            >
              <p className="font-black">{t("errors.title")}</p>
              <p className="mt-1 text-sm leading-6">{errorMessage}</p>
            </div>
          )}

          {databaseError && (
            <div
              role="alert"
              className="mb-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-800 shadow-sm"
            >
              <p className="font-black">{t("databaseError.title")}</p>
              <p className="mt-1 text-sm leading-6">
                {t("databaseError.description")}
              </p>
            </div>
          )}

          <SectionCard
            eyebrow={t("assignment.eyebrow")}
            title={t("assignment.title")}
            description={
              isAdmin
                ? t("assignment.adminDescription")
                : t("assignment.teacherDescription")
            }
          >
            {isAdmin ? (
              availablePrograms.length > 0 ? (
                <form action={assignCurriculumToClass}>
                  <input type="hidden" name="classId" value={classRoom.id} />

                  <label
                    htmlFor="curriculumProgramId"
                    className="block text-sm font-black text-slate-700"
                  >
                    {t("assignment.programLabel")}
                  </label>

                  <select
                    id="curriculumProgramId"
                    name="curriculumProgramId"
                    required
                    defaultValue=""
                    className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-950 shadow-sm outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
                  >
                    <option value="" disabled>
                      {t("assignment.programPlaceholder")}
                    </option>

                    {availablePrograms.map((program) => {
                      const academicYear = firstRelation(program.academic_years);
                      const educationLevel = firstRelation(
                        program.education_levels,
                      );
                      const levelName =
                        locale === "de"
                          ? educationLevel?.name_de
                          : educationLevel?.name_tr;

                      return (
                        <option key={program.id} value={program.id}>
                          {program.title} · {levelName ?? t("common.unspecified")} ·{" "}
                          {academicYear?.label ?? t("common.unspecified")}
                        </option>
                      );
                    })}
                  </select>

                  <p className="mt-3 text-sm leading-6 text-slate-500">
                    {classRoom.education_level_id
                      ? t("assignment.levelMatchHelp")
                      : t("assignment.levelAutoSetHelp")}
                  </p>

                  <div className="mt-6 flex justify-end">
                    <button
                      type="submit"
                      className={`${primaryActionClassName} w-full sm:w-auto`}
                    >
                      {t("assignment.submit")}
                    </button>
                  </div>
                </form>
              ) : (
                <EmptyState
                  title={t("assignment.emptyTitle")}
                  description={t("assignment.emptyDescription")}
                  action={
                    <Link href="/mufredat" className={brandSoftActionClassName}>
                      {t("assignment.openCurricula")}
                    </Link>
                  }
                />
              )
            ) : (
              <EmptyState
                title={t("assignment.teacherEmptyTitle")}
                description={t("assignment.teacherEmptyDescription")}
                action={
                  <Link
                    href={`/siniflar/${classRoom.id}`}
                    className={secondaryActionClassName}
                  >
                    {t("actions.backToClass")}
                  </Link>
                }
              />
            )}
          </SectionCard>
        </div>
      </main>
    );
  }

  const [
    programResponse,
    weeksResponse,
    progressResponse,
    lessonScheduleResponse,
    lessonPreparationResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("curriculum_programs")
      .select(
        `
          id,
          title,
          status,
          total_weeks,
          age_group_label,
          education_level_id,
          academic_year_id,
          atlasia_reference_academic_year,
          atlasia_uses_previous_year,
          education_levels (
            id,
            name_tr,
            name_de,
            age_label_tr,
            age_label_de
          ),
          academic_years (
            id,
            label
          )
        `,
      )
      .eq("id", assignment.curriculum_program_id)
      .maybeSingle(),
    supabaseAdmin
      .from("curriculum_weeks")
      .select(
        `
          id,
          week_number,
          main_theme,
          itikat_content,
          siyer_content,
          ahlak_content,
          ibadet_content,
          weekly_hadith,
          atlasia_content
        `,
      )
      .eq("curriculum_program_id", assignment.curriculum_program_id)
      .order("week_number"),
    supabaseAdmin
      .from("class_curriculum_week_progress")
      .select(
        "id, curriculum_week_id, is_completed, completed_at, completed_by_user_id, teacher_note",
      )
      .eq("class_curriculum_assignment_id", assignment.id),
    supabaseAdmin
      .from("class_curriculum_lesson_schedule")
      .select(
        "id, curriculum_week_id, planned_date, schedule_status, is_manual, admin_note",
      )
      .eq("class_curriculum_assignment_id", assignment.id),
    supabaseAdmin
      .from("class_curriculum_week_preparations")
      .select("curriculum_week_id, status")
      .eq("class_curriculum_assignment_id", assignment.id),
  ]);

  if (programResponse.error || !programResponse.data) {
    console.error("[Sınıfa atanmış müfredat programı alınamadı]", {
      message: programResponse.error?.message,
      code: programResponse.error?.code,
    });

    notFound();
  }

  const program = programResponse.data as unknown as CurriculumProgram;
  const weeks = (weeksResponse.data ?? []) as CurriculumWeek[];
  const progressRows = (progressResponse.data ?? []) as WeekProgress[];
  const lessonScheduleRows =
    (lessonScheduleResponse.data ?? []) as LessonSchedule[];
  const lessonPreparationRows =
    (lessonPreparationResponse.data ?? []) as LessonPreparationSummary[];

  const databaseError =
    assignmentResponse.error ||
    programResponse.error ||
    weeksResponse.error ||
    progressResponse.error ||
    lessonScheduleResponse.error ||
    lessonPreparationResponse.error;

  if (
    weeksResponse.error ||
    progressResponse.error ||
    lessonScheduleResponse.error ||
    lessonPreparationResponse.error
  ) {
    console.error("[Sınıf müfredat ilerleme verileri alınamadı]", {
      weeksError: weeksResponse.error,
      progressError: progressResponse.error,
      lessonScheduleError: lessonScheduleResponse.error,
      lessonPreparationError: lessonPreparationResponse.error,
    });
  }

  const completedByUserIds = Array.from(
    new Set(
      progressRows
        .map((progress) => progress.completed_by_user_id)
        .filter((userId): userId is string => Boolean(userId)),
    ),
  );

  let userProfiles: UserProfile[] = [];

  if (completedByUserIds.length > 0) {
    const profilesResponse = await supabaseAdmin
      .from("user_profiles")
      .select("id, full_name")
      .in("id", completedByUserIds);

    if (profilesResponse.error) {
      console.error("[Müfredat ilerleme kullanıcıları alınamadı]", {
        message: profilesResponse.error.message,
        code: profilesResponse.error.code,
      });
    }

    userProfiles = (profilesResponse.data ?? []) as UserProfile[];
  }

  const progressByWeekId = new Map(
    progressRows.map((progress) => [progress.curriculum_week_id, progress]),
  );
  const lessonScheduleByWeekId = new Map(
    lessonScheduleRows.map((schedule) => [
      schedule.curriculum_week_id,
      schedule,
    ]),
  );
  const profileById = new Map(
    userProfiles.map((profile) => [profile.id, profile.full_name]),
  );
  const lessonPreparationByWeekId = new Map(
    lessonPreparationRows.map((preparation) => [
      preparation.curriculum_week_id,
      preparation.status,
    ]),
  );

  const completedCount = progressRows.filter(
    (progress) => progress.is_completed,
  ).length;
  const remainingCount = Math.max(program.total_weeks - completedCount, 0);
  const progressPercentage =
    program.total_weeks > 0
      ? Math.min(
          Math.round((completedCount / program.total_weeks) * 100),
          100,
        )
      : 0;
  const nextWeek = weeks.find(
    (week) => !progressByWeekId.get(week.id)?.is_completed,
  );

  const scheduledLessonCount = lessonScheduleRows.filter(
    (schedule) => schedule.schedule_status === "planned",
  ).length;
  const cancelledLessonCount = lessonScheduleRows.filter(
    (schedule) => schedule.schedule_status === "cancelled",
  ).length;
  const unscheduledLessonCount = Math.max(
    program.total_weeks -
      scheduledLessonCount -
      cancelledLessonCount,
    0,
  );
  const hasLessonSchedule = lessonScheduleRows.length > 0;

  const educationLevel = firstRelation(program.education_levels);
  const academicYear = firstRelation(program.academic_years);
  const educationLevelName =
    locale === "de" ? educationLevel?.name_de : educationLevel?.name_tr;

  const requestedWeekNumber = parseRequestedWeek(searchParamsValue.week);
  const requestedWeek = requestedWeekNumber
    ? weeks.find((week) => week.week_number === requestedWeekNumber)
    : null;
  const initialOpenWeekId =
    requestedWeek?.id ?? nextWeek?.id ?? weeks[0]?.id ?? null;

  const weekItems = weeks.map((week) => {
    const progress = progressByWeekId.get(week.id);
    const lessonSchedule = lessonScheduleByWeekId.get(week.id);
    const isCompleted = progress?.is_completed ?? false;
    const completedByName = progress?.completed_by_user_id
      ? profileById.get(progress.completed_by_user_id)
      : null;

    return {
      id: week.id,
      weekNumber: week.week_number,
      weekLabel: t("weeks.weekNumber", { number: week.week_number }),
      mainTheme: week.main_theme,
      itikatContent: week.itikat_content,
      siyerContent: week.siyer_content,
      ahlakContent: week.ahlak_content,
      ibadetContent: week.ibadet_content,
      weeklyHadith: week.weekly_hadith,
      atlasiaContent: week.atlasia_content,
      isCompleted,
      isNextWeek: !isCompleted && nextWeek?.id === week.id,
      completedMeta:
        progress?.completed_at && isCompleted
          ? t("weeks.completedMeta", {
              date: formatDateTime(progress.completed_at, locale),
              name: completedByName ?? t("common.unspecified"),
            })
          : null,
      teacherNote: progress?.teacher_note ?? null,
      plannedDate: lessonSchedule?.planned_date ?? null,
      plannedDateLabel: lessonSchedule?.planned_date
        ? formatDate(lessonSchedule.planned_date, locale)
        : null,
      scheduleStatus:
        lessonSchedule?.schedule_status ?? ("unscheduled" as const),
      scheduleIsManual: lessonSchedule?.is_manual ?? false,
      scheduleNote: lessonSchedule?.admin_note ?? null,
      preparationStatus: lessonPreparationByWeekId.get(week.id) ?? null,
    };
  });

  return (
    <main className="min-h-screen bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1320px]">
        <PageHeader
          eyebrow={t("header.eyebrow")}
          title={classRoom.name}
          description={t("header.assignedDescription", {
            curriculum: program.title,
          })}
          actions={
            <div className="flex flex-col gap-2 sm:flex-row">
              {isAdmin && (
                <Link
                  href={`/mufredat/${program.id}`}
                  className={brandSoftActionClassName}
                >
                  {t("actions.openMasterCurriculum")}
                </Link>
              )}

              <Link
                href={`/siniflar/${classRoom.id}`}
                className={secondaryActionClassName}
              >
                {t("actions.backToClass")}
              </Link>
            </div>
          }
        />

        {successMessage && (
          <ToastNotification
            type="success"
            title={successMessage.title}
            description={successMessage.description}
          />
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-800 shadow-sm"
          >
            <p className="font-black">{t("errors.title")}</p>
            <p className="mt-1 text-sm leading-6">{errorMessage}</p>
          </div>
        )}

        {databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-800 shadow-sm"
          >
            <p className="font-black">{t("databaseError.title")}</p>
            <p className="mt-1 text-sm leading-6">
              {t("databaseError.description")}
            </p>
          </div>
        )}

        <SectionCard
          eyebrow={t("progress.eyebrow")}
          title={t("progress.title")}
          description={t("progress.description", {
            completed: completedCount,
            total: program.total_weeks,
            remaining: remainingCount,
          })}
          className="mb-6"
        >
          <div className="rounded-2xl border border-slate-300 bg-slate-50/80 p-4 shadow-sm sm:p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <p className="truncate text-base font-black text-slate-950 sm:text-lg">
                  {program.title}
                </p>
                <p className="mt-1 text-xs font-semibold leading-5 text-slate-500 sm:text-sm">
                  {educationLevelName ?? t("common.unspecified")} ·{" "}
                  {academicYear?.label ?? classRoom.academic_year} ·{" "}
                  {t(`programStatus.${program.status}`)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <StatusPill
                  tone={progressPercentage === 100 ? "success" : "info"}
                >
                  %{progressPercentage}
                </StatusPill>
                <span className="rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-800">
                  {completedCount}/{program.total_weeks}
                </span>
                <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-black text-amber-800">
                  {t("progress.remainingLabel", { count: remainingCount })}
                </span>
              </div>
            </div>

            <div
              className="mt-4 h-3 overflow-hidden rounded-full bg-slate-200"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={program.total_weeks}
              aria-valuenow={completedCount}
              aria-label={t("progress.ariaLabel")}
            >
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${progressPercentage}%` }}
              />
            </div>

            <div className="mt-4 flex items-start gap-3 rounded-2xl border border-[#264253]/25 bg-[#edf4f7] px-4 py-3 shadow-sm">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#264253] text-white">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 12h14" />
                  <path d="m13 6 6 6-6 6" />
                </svg>
              </span>
              <div className="min-w-0">
                <p className="text-xs font-black tracking-[0.1em] text-[#31596f]">
                  {t("summary.nextWeek.title")}
                </p>
                <p className="mt-1 text-sm font-black text-slate-950">
                  {nextWeek
                    ? t("progress.nextLabel", {
                        number: nextWeek.week_number,
                        theme: nextWeek.main_theme,
                      })
                    : t("progress.finishedLabel")}
                </p>
              </div>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          eyebrow={t("calendar.eyebrow")}
          title={t("calendar.title")}
          description={t("calendar.description", {
            meetingDay: classRoom.meeting_day,
            academicYear: academicYear?.label ?? classRoom.academic_year,
          })}
          className="mb-6"
        >
          {!hasLessonSchedule ? (
            isAdmin ? (
              <div className="rounded-2xl border border-[#264253]/25 bg-[#edf4f7] p-4 shadow-sm sm:p-5">
                <div className="flex items-start gap-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#264253] text-white shadow-sm">
                    <svg
                      width="21"
                      height="21"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="3" y="5" width="18" height="16" rx="2" />
                      <path d="M16 3v4M8 3v4M3 10h18" />
                      <path d="M12 14v4M10 16h4" />
                    </svg>
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-base font-black text-slate-950">
                      {t("calendar.generate.title")}
                    </h3>
                    <p className="mt-2 text-sm font-semibold leading-6 text-[#31596f]">
                      {t("calendar.generate.description")}
                    </p>
                  </div>
                </div>

                <form
                  action={generateCurriculumLessonSchedule}
                  className="mt-5"
                >
                  <input
                    type="hidden"
                    name="classId"
                    value={classRoom.id}
                  />
                  <input
                    type="hidden"
                    name="assignmentId"
                    value={assignment.id}
                  />

                  <button
                    type="submit"
                    className={`${primaryActionClassName} w-full sm:w-auto`}
                  >
                    {t("calendar.generate.submit")}
                  </button>
                </form>
              </div>
            ) : (
              <EmptyState
                title={t("calendar.teacherEmpty.title")}
                description={t("calendar.teacherEmpty.description")}
              />
            )
          ) : (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 shadow-sm">
                  <p className="text-xs font-black tracking-[0.1em] text-emerald-700">
                    {t("calendar.summary.scheduled")}
                  </p>
                  <p className="mt-2 text-2xl font-black text-emerald-950">
                    {scheduledLessonCount}
                  </p>
                </div>

                <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 shadow-sm">
                  <p className="text-xs font-black tracking-[0.1em] text-amber-700">
                    {t("calendar.summary.unscheduled")}
                  </p>
                  <p className="mt-2 text-2xl font-black text-amber-950">
                    {unscheduledLessonCount}
                  </p>
                </div>

                <div className="rounded-2xl border border-red-300 bg-red-50 p-4 shadow-sm">
                  <p className="text-xs font-black tracking-[0.1em] text-red-700">
                    {t("calendar.summary.cancelled")}
                  </p>
                  <p className="mt-2 text-2xl font-black text-red-950">
                    {cancelledLessonCount}
                  </p>
                </div>
              </div>

              {unscheduledLessonCount > 0 && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 shadow-sm">
                  <p className="font-black">
                    {t("calendar.missing.title", {
                      count: unscheduledLessonCount,
                    })}
                  </p>
                  <p className="mt-2 text-sm font-semibold leading-6 text-amber-900/80">
                    {t("calendar.missing.description")}
                  </p>
                </div>
              )}

              <p className="text-sm font-semibold leading-6 text-slate-500">
                {t("calendar.sameDateNotice")}
              </p>
            </div>
          )}
        </SectionCard>

        <SectionCard
          eyebrow={t("weeks.eyebrow")}
          title={t("weeks.title")}
          description={t("weeks.description", {
            defined: weeks.length,
            total: program.total_weeks,
          })}
        >
          {weeks.length > 0 ? (
            <ClassCurriculumAccordion
              classId={classRoom.id}
              assignmentId={assignment.id}
              totalWeeks={program.total_weeks}
              initialOpenWeekId={initialOpenWeekId}
              canManageSchedule={isAdmin}
              weeks={weekItems}
              labels={{
                navigatorEyebrow: t("navigator.eyebrow"),
                navigatorTitle: t("navigator.title"),
                navigatorDescription: t("navigator.description"),
                navigatorAriaLabel: t("navigator.ariaLabel"),
                weekWord: t("navigator.weekWord"),
                notDefined: t("weekStatus.notDefined"),
                completed: t("weekStatus.completed"),
                next: t("weekStatus.next"),
                planned: t("weekStatus.planned"),
                open: t("weeks.open"),
                close: t("weeks.close"),
                subjects: {
                  itikat: t("subjects.itikat"),
                  siyer: t("subjects.siyer"),
                  ahlak: t("subjects.ahlak"),
                  ibadet: t("subjects.ibadet"),
                },
                auxiliaryResources: t("weeks.auxiliaryResources"),
                weeklyHadith: t("weeks.weeklyHadith"),
                atlasia: t("weeks.atlasia"),
                unspecified: t("common.unspecified"),
                completionLabel: t("form.completionLabel"),
                completedHelp: t("form.completedHelp"),
                plannedHelp: t("form.plannedHelp"),
                noteLabel: t("form.noteLabel"),
                noteToggle: t("form.noteToggle"),
                notePlaceholder: t("form.notePlaceholder"),
                saveLabel: t("form.save"),
                savingLabel: t("form.saving"),
                lessonPreparation: {
                  title: t("lessonPreparation.title"),
                  description: t("lessonPreparation.description"),
                  notStarted: t("lessonPreparation.status.notStarted"),
                  draft: t("lessonPreparation.status.draft"),
                  completed: t("lessonPreparation.status.completed"),
                  open: t("lessonPreparation.open"),
                },
                studentAssessments: {
                  title: t("studentAssessments.title"),
                  description: t("studentAssessments.description"),
                  open: t("studentAssessments.open"),
                },
                schedule: {
                  dateLabel: t("calendar.week.dateLabel"),
                  planned: t("calendar.week.planned"),
                  cancelled: t("calendar.week.cancelled"),
                  unscheduled: t("calendar.week.unscheduled"),
                  manual: t("calendar.week.manual"),
                  noteLabel: t("calendar.week.noteLabel"),
                  manageTitle: t("calendar.form.title"),
                  formDateLabel: t("calendar.form.dateLabel"),
                  formStatusLabel: t("calendar.form.statusLabel"),
                  formPlannedStatus: t("calendar.form.statuses.planned"),
                  formCancelledStatus: t(
                    "calendar.form.statuses.cancelled",
                  ),
                  formUnscheduledStatus: t(
                    "calendar.form.statuses.unscheduled",
                  ),
                  formNoteLabel: t("calendar.form.noteLabel"),
                  formNotePlaceholder: t(
                    "calendar.form.notePlaceholder",
                  ),
                  sameDateHelp: t("calendar.form.sameDateHelp"),
                  formSave: t("calendar.form.save"),
                  formSaving: t("calendar.form.saving"),
                },
              }}
            />
          ) : (
            <EmptyState
              title={t("weeks.emptyTitle")}
              description={t("weeks.emptyDescription")}
            />
          )}
        </SectionCard>
      </div>
    </main>
  );
}
