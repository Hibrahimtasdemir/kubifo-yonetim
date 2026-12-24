import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";
import ToastNotification from "@/components/ui/ToastNotification";
import AcademicYearStatusActionForm from "@/components/academic-years/AcademicYearStatusActionForm";
import {
  createAcademicYear,
  saveFixedSchoolBreaks,
  updateAcademicYear,
} from "./actions";
import { getCurrentYearMonthInBerlin } from "@/lib/format/berlin-month";

type AcademicYearStatus = "draft" | "active" | "archived";
type FixedBreakType =
  | "summer"
  | "autumn"
  | "christmas"
  | "winter"
  | "easter";
type FixedBreakKey = "autumn" | "christmas" | "easter" | "summer";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
};

type ClassRoom = {
  id: string;
  name: string;
  academic_year: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
  room: string | null;
};

type Teacher = {
  id: string;
  display_name: string;
};

type Enrollment = {
  student_id: string;
  class_id: string | null;
  monthly_fee: number | string;
};

type Assignment = {
  class_id: string;
  teacher_id: string;
  assignment_role: "responsible_tdb" | "quran_teacher";
};

type AcademicYear = {
  id: string;
  label: string;
  association_start_date: string;
  association_end_date: string;
  default_meeting_weekday: number;
  status: AcademicYearStatus;
  notes: string | null;
};

type SchoolBreak = {
  id: string;
  academic_year_id: string;
  break_type: FixedBreakType;
  starts_on: string;
  ends_on: string;
};

type CurriculumProgramReference = {
  id: string;
  academic_year_id: string;
};

type ClassRow = {
  classRoom: ClassRoom;
  studentCount: number;
  teacherCount: number;
  expectedMonthlyFee: number;
  hasResponsibleTeacher: boolean;
  hasQuranTeacher: boolean;
};

type StatCardTone =
  | "slate"
  | "brand"
  | "blue"
  | "emerald"
  | "red"
  | "amber"
  | "violet";

type TranslationFunction = Awaited<ReturnType<typeof getTranslations>>;

type TermManagementPageProps = {
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

const FIXED_BREAKS: {
  key: FixedBreakKey;
  acceptedTypes: FixedBreakType[];
}[] = [
  { key: "autumn", acceptedTypes: ["autumn"] },
  { key: "christmas", acceptedTypes: ["christmas", "winter"] },
  { key: "easter", acceptedTypes: ["easter"] },
  { key: "summer", acceptedTypes: ["summer"] },
];

const inputClassName =
  "h-12 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100";
const textareaClassName =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100";
const labelClassName =
  "mb-2 block text-xs font-black uppercase tracking-wide text-slate-600";

function toNumber(value: number | string | null | undefined) {
  const numberValue = Number(value ?? 0);

  return Number.isFinite(numberValue) ? numberValue : 0;
}

function formatEuro(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

function formatDate(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    dateStyle: "medium",
  }).format(new Date(`${value}T12:00:00Z`));
}

function formatTimeRange(startTime: string, endTime: string) {
  return `${startTime.slice(0, 5)}–${endTime.slice(0, 5)}`;
}

function normalizeClassAcademicYear(value: string) {
  return value.replace(/\s+/g, "").replace("/", "-");
}

function getCurrentAcademicYearLabel() {
  const { year: currentYear, month } = getCurrentYearMonthInBerlin();

  if (month >= 8) {
    return `${currentYear}-${currentYear + 1}`;
  }

  return `${currentYear - 1}-${currentYear}`;
}

function getNextAcademicYearLabel(currentAcademicYear: string) {
  const [firstYearText] = currentAcademicYear.split("-");
  const firstYear = Number(firstYearText);

  if (!Number.isFinite(firstYear)) {
    return "";
  }

  return `${firstYear + 1}-${firstYear + 2}`;
}

function getAcademicYearStatusTone(status: AcademicYearStatus) {
  if (status === "active") {
    return "success" as const;
  }

  if (status === "draft") {
    return "warning" as const;
  }

  return "neutral" as const;
}

function statusBadgeClass(hasProblem: boolean) {
  return hasProblem
    ? "bg-amber-100 text-amber-800"
    : "bg-emerald-100 text-emerald-800";
}

function findFixedBreak(
  yearBreaks: SchoolBreak[],
  fixedBreakKey: FixedBreakKey,
) {
  const definition = FIXED_BREAKS.find((item) => item.key === fixedBreakKey);

  if (!definition) {
    return null;
  }

  const matches = yearBreaks
    .filter((item) => definition.acceptedTypes.includes(item.break_type))
    .sort((first, second) => second.starts_on.localeCompare(first.starts_on));

  return matches[0] ?? null;
}

function getSuccessToast(
  code: string | undefined,
  t: TranslationFunction,
) {
  const keys: Record<string, string> = {
    "academic-year-created": "academicYearCreated",
    "academic-year-updated": "academicYearUpdated",
    "academic-year-status-updated": "academicYearStatusUpdated",
    "school-breaks-saved": "schoolBreaksSaved",
  };
  const key = code ? keys[code] : undefined;

  if (!key) {
    return null;
  }

  return {
    title: t(`toast.${key}.title`),
    description: t(`toast.${key}.description`),
  };
}

function getErrorToast(
  code: string | undefined,
  t: TranslationFunction,
) {
  const keys: Record<string, string> = {
    "invalid-academic-year": "invalidAcademicYear",
    "active-year-exists": "activeYearExists",
    "academic-year-already-exists": "academicYearAlreadyExists",
    "academic-year-label-locked": "academicYearLabelLocked",
    "academic-year-create-failed": "academicYearCreateFailed",
    "academic-year-update-failed": "academicYearUpdateFailed",
    "academic-year-status-failed": "academicYearStatusFailed",
    "academic-year-not-found": "academicYearNotFound",
    "invalid-school-breaks": "invalidSchoolBreaks",
    "school-breaks-save-failed": "schoolBreaksSaveFailed",
  };
  const key = code ? keys[code] : undefined;

  if (!key) {
    return null;
  }

  return {
    title: t("errors.title"),
    description: t(`errors.${key}`),
  };
}

export default async function TermManagementPage({
  searchParams,
}: TermManagementPageProps) {
  const [currentUser, locale, t, searchParamsValue] = await Promise.all([
    requireAnyRole("admin"),
    getLocale(),
    getTranslations("TermManagement"),
    searchParams,
  ]);

  const [
    studentsResponse,
    classesResponse,
    teachersResponse,
    enrollmentsResponse,
    assignmentsResponse,
    academicYearsResponse,
    schoolBreaksResponse,
    curriculumProgramsResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name, is_active"),
    supabaseAdmin
      .from("classes")
      .select(
        "id, name, academic_year, meeting_day, start_time, end_time, room",
      )
      .eq("is_active", true)
      .order("academic_year", { ascending: false })
      .order("name"),
    supabaseAdmin
      .from("teachers")
      .select("id, display_name")
      .eq("is_active", true)
      .order("display_name"),
    supabaseAdmin
      .from("enrollments")
      .select("student_id, class_id, monthly_fee")
      .eq("is_active", true),
    supabaseAdmin
      .from("class_teacher_assignments")
      .select("class_id, teacher_id, assignment_role")
      .eq("is_active", true),
    supabaseAdmin
      .from("academic_years")
      .select(
        "id, label, association_start_date, association_end_date, default_meeting_weekday, status, notes",
      )
      .order("association_start_date", { ascending: false }),
    supabaseAdmin
      .from("school_breaks")
      .select("id, academic_year_id, break_type, starts_on, ends_on")
      .in("break_type", [
        "summer",
        "autumn",
        "christmas",
        "winter",
        "easter",
      ])
      .eq("blocks_lessons", true)
      .order("starts_on"),
    supabaseAdmin
      .from("curriculum_programs")
      .select("id, academic_year_id"),
  ]);

  const databaseError =
    studentsResponse.error ||
    classesResponse.error ||
    teachersResponse.error ||
    enrollmentsResponse.error ||
    assignmentsResponse.error ||
    academicYearsResponse.error ||
    schoolBreaksResponse.error ||
    curriculumProgramsResponse.error;

  if (databaseError) {
    console.error("[Dönem yönetimi sayfası hatası]", {
      studentsError: studentsResponse.error,
      classesError: classesResponse.error,
      teachersError: teachersResponse.error,
      enrollmentsError: enrollmentsResponse.error,
      assignmentsError: assignmentsResponse.error,
      academicYearsError: academicYearsResponse.error,
      schoolBreaksError: schoolBreaksResponse.error,
      curriculumProgramsError: curriculumProgramsResponse.error,
    });
  }

  const students = (studentsResponse.data ?? []) as Student[];
  const classes = (classesResponse.data ?? []) as ClassRoom[];
  const teachers = (teachersResponse.data ?? []) as Teacher[];
  const enrollments = (enrollmentsResponse.data ?? []) as Enrollment[];
  const assignments = (assignmentsResponse.data ?? []) as Assignment[];
  const academicYears = (academicYearsResponse.data ?? []) as AcademicYear[];
  const schoolBreaks = (schoolBreaksResponse.data ?? []) as SchoolBreak[];
  const curriculumPrograms = (curriculumProgramsResponse.data ??
    []) as CurriculumProgramReference[];

  const successToast = getSuccessToast(searchParamsValue.success, t);
  const errorToast = getErrorToast(searchParamsValue.error, t);
  const activeAcademicYear = academicYears.find(
    (academicYear) => academicYear.status === "active",
  );

  const breaksByAcademicYearId = new Map<string, SchoolBreak[]>();

  schoolBreaks.forEach((schoolBreak) => {
    const currentBreaks =
      breaksByAcademicYearId.get(schoolBreak.academic_year_id) ?? [];

    currentBreaks.push(schoolBreak);
    breaksByAcademicYearId.set(schoolBreak.academic_year_id, currentBreaks);
  });

  const curriculumCountByAcademicYearId = new Map<string, number>();

  curriculumPrograms.forEach((program) => {
    curriculumCountByAcademicYearId.set(
      program.academic_year_id,
      (curriculumCountByAcademicYearId.get(program.academic_year_id) ?? 0) + 1,
    );
  });

  const classCountByAcademicYearLabel = new Map<string, number>();

  classes.forEach((classRoom) => {
    const academicYearLabel = normalizeClassAcademicYear(
      classRoom.academic_year,
    );

    classCountByAcademicYearLabel.set(
      academicYearLabel,
      (classCountByAcademicYearLabel.get(academicYearLabel) ?? 0) + 1,
    );
  });

  const readyAcademicYearCount = academicYears.filter((academicYear) => {
    const yearBreaks = breaksByAcademicYearId.get(academicYear.id) ?? [];

    return FIXED_BREAKS.every((item) => findFixedBreak(yearBreaks, item.key));
  }).length;

  const activeStudents = students.filter((student) => student.is_active);
  const activeStudentIds = new Set(
    activeStudents.map((student) => student.id),
  );
  const activeEnrollments = enrollments.filter((enrollment) =>
    activeStudentIds.has(enrollment.student_id),
  );
  const studentIdsWithClass = new Set(
    activeEnrollments
      .filter((enrollment) => enrollment.class_id)
      .map((enrollment) => enrollment.student_id),
  );
  const studentsWithoutClass = activeStudents.filter(
    (student) => !studentIdsWithClass.has(student.id),
  );

  const assignmentsByTeacherId = new Map<string, Assignment[]>();

  assignments.forEach((assignment) => {
    const currentAssignments =
      assignmentsByTeacherId.get(assignment.teacher_id) ?? [];

    currentAssignments.push(assignment);
    assignmentsByTeacherId.set(assignment.teacher_id, currentAssignments);
  });

  const teachersWithoutAssignment = teachers.filter(
    (teacher) => (assignmentsByTeacherId.get(teacher.id) ?? []).length === 0,
  );

  const enrollmentsByClassId = new Map<string, Enrollment[]>();

  activeEnrollments.forEach((enrollment) => {
    if (!enrollment.class_id) {
      return;
    }

    const currentEnrollments =
      enrollmentsByClassId.get(enrollment.class_id) ?? [];

    currentEnrollments.push(enrollment);
    enrollmentsByClassId.set(enrollment.class_id, currentEnrollments);
  });

  const assignmentsByClassId = new Map<string, Assignment[]>();

  assignments.forEach((assignment) => {
    const currentAssignments =
      assignmentsByClassId.get(assignment.class_id) ?? [];

    currentAssignments.push(assignment);
    assignmentsByClassId.set(assignment.class_id, currentAssignments);
  });

  const classRows: ClassRow[] = classes
    .map((classRoom) => {
      const classEnrollments = enrollmentsByClassId.get(classRoom.id) ?? [];
      const classAssignments = assignmentsByClassId.get(classRoom.id) ?? [];
      const uniqueTeacherIds = new Set(
        classAssignments.map((assignment) => assignment.teacher_id),
      );

      return {
        classRoom,
        studentCount: classEnrollments.length,
        teacherCount: uniqueTeacherIds.size,
        expectedMonthlyFee: classEnrollments.reduce(
          (total, enrollment) => total + toNumber(enrollment.monthly_fee),
          0,
        ),
        hasResponsibleTeacher: classAssignments.some(
          (assignment) => assignment.assignment_role === "responsible_tdb",
        ),
        hasQuranTeacher: classAssignments.some(
          (assignment) => assignment.assignment_role === "quran_teacher",
        ),
      };
    })
    .sort((first, second) => {
      if (first.studentCount !== second.studentCount) {
        return second.studentCount - first.studentCount;
      }

      return first.classRoom.name.localeCompare(
        second.classRoom.name,
        locale === "de" ? "de-DE" : "tr-TR",
      );
    });

  const classesWithoutStudents = classRows.filter(
    (row) => row.studentCount === 0,
  );
  const classesWithMissingRole = classRows.filter(
    (row) => !row.hasResponsibleTeacher || !row.hasQuranTeacher,
  );
  const totalExpectedMonthlyFee = classRows.reduce(
    (total, row) => total + row.expectedMonthlyFee,
    0,
  );

  const currentAcademicYearLabel = getCurrentAcademicYearLabel();
  const nextAcademicYearLabel = getNextAcademicYearLabel(
    currentAcademicYearLabel,
  );

  const calendarSummaryCards: {
    title: string;
    value: string;
    description: string;
    tone: StatCardTone;
  }[] = [
    {
      title: t("calendarSummary.academicYears.title"),
      value: academicYears.length.toString(),
      description: t("calendarSummary.academicYears.description"),
      tone: "violet",
    },
    {
      title: t("calendarSummary.activeYear.title"),
      value: activeAcademicYear?.label ?? t("common.none"),
      description: t("calendarSummary.activeYear.description"),
      tone: activeAcademicYear ? "emerald" : "amber",
    },
    {
      title: t("calendarSummary.readyYears.title"),
      value: `${readyAcademicYearCount}/${academicYears.length}`,
      description: t("calendarSummary.readyYears.description"),
      tone:
        academicYears.length > 0 && readyAcademicYearCount === academicYears.length
          ? "emerald"
          : "amber",
    },
  ];

  const operationalSummaryCards: {
    title: string;
    value: string;
    description: string;
    tone: StatCardTone;
  }[] = [
    {
      title: t("operational.summary.activeStudents.title"),
      value: activeStudents.length.toString(),
      description: t("operational.summary.activeStudents.description"),
      tone: "brand",
    },
    {
      title: t("operational.summary.activeClasses.title"),
      value: classes.length.toString(),
      description: t("operational.summary.activeClasses.description"),
      tone: "blue",
    },
    {
      title: t("operational.summary.activeTeachers.title"),
      value: teachers.length.toString(),
      description: t("operational.summary.activeTeachers.description"),
      tone: "violet",
    },
    {
      title: t("operational.summary.monthlyExpectation.title"),
      value: formatEuro(totalExpectedMonthlyFee),
      description: t("operational.summary.monthlyExpectation.description"),
      tone: "emerald",
    },
  ];

  const riskCards: {
    title: string;
    value: string;
    description: string;
    tone: StatCardTone;
  }[] = [
    {
      title: t("operational.risks.studentsWithoutClass.title"),
      value: studentsWithoutClass.length.toString(),
      description: t("operational.risks.studentsWithoutClass.description"),
      tone: studentsWithoutClass.length > 0 ? "red" : "emerald",
    },
    {
      title: t("operational.risks.teachersWithoutAssignment.title"),
      value: teachersWithoutAssignment.length.toString(),
      description: t(
        "operational.risks.teachersWithoutAssignment.description",
      ),
      tone: teachersWithoutAssignment.length > 0 ? "amber" : "emerald",
    },
    {
      title: t("operational.risks.classesWithoutStudents.title"),
      value: classesWithoutStudents.length.toString(),
      description: t("operational.risks.classesWithoutStudents.description"),
      tone: classesWithoutStudents.length > 0 ? "amber" : "emerald",
    },
    {
      title: t("operational.risks.missingTeacherRole.title"),
      value: classesWithMissingRole.length.toString(),
      description: t("operational.risks.missingTeacherRole.description"),
      tone: classesWithMissingRole.length > 0 ? "red" : "emerald",
    },
  ];

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-[1500px]">
        {successToast && (
          <ToastNotification
            type="success"
            title={successToast.title}
            description={successToast.description}
          />
        )}

        {errorToast && (
          <ToastNotification
            type="error"
            title={errorToast.title}
            description={errorToast.description}
            autoCloseMs={7000}
          />
        )}

        <PageHeader
          eyebrow={t("header.eyebrow")}
          title={t("header.title")}
          description={t("header.description", {
            current: currentAcademicYearLabel,
            next: nextAcademicYearLabel || t("common.unspecified"),
          })}
          actions={
            <div className="flex flex-wrap justify-end gap-2">
              <Link
                href="/mufredat"
                className="inline-flex h-12 items-center justify-center rounded-xl bg-[#264253] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#1f3644] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#264253]/30"
              >
                {t("header.actions.curriculum")}
              </Link>
              <Link
                href="/siniflar"
                className="inline-flex h-12 items-center justify-center rounded-xl border border-[#264253]/20 bg-white px-4 text-sm font-bold text-[#264253] transition hover:border-[#264253]/30 hover:bg-[#edf4f7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#264253]/20"
              >
                {t("header.actions.classes")}
              </Link>
            </div>
          }
        />

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">{t("databaseError.title")}</p>
            <p className="mt-1 text-sm">{t("databaseError.description")}</p>
          </div>
        )}

        <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {calendarSummaryCards.map((card) => (
            <StatCard
              key={card.title}
              title={card.title}
              value={card.value}
              description={card.description}
              tone={card.tone}
            />
          ))}
        </section>

        <details className="group mb-8 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:border-violet-200 hover:shadow-md">
          <summary className="cursor-pointer list-none bg-gradient-to-r from-white via-white to-violet-50/70 p-5 transition hover:bg-violet-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-200 sm:p-6">
            <div className="flex min-h-12 items-center justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.18em] text-violet-600">
                  {t("academicYears.create.eyebrow")}
                </p>
                <h2 className="mt-1 text-xl font-black text-slate-900">
                  {t("academicYears.create.title")}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {t("academicYears.create.description")}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="hidden rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-black text-violet-700 sm:inline-flex">
                  {t("academicYears.create.submit")}
                </span>
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600 text-lg font-black text-white shadow-sm transition-transform duration-200 group-open:rotate-45"
                >
                  ＋
                </span>
              </div>
            </div>
          </summary>

          <form
            action={createAcademicYear}
            className="space-y-5 border-t border-slate-100 p-5 sm:p-6"
          >
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <div>
                <label htmlFor="new-year-label" className={labelClassName}>
                  {t("academicYears.fields.label")}
                </label>
                <input
                  id="new-year-label"
                  name="label"
                  type="text"
                  required
                  placeholder={t("academicYears.fields.labelPlaceholder")}
                  className={inputClassName}
                />
              </div>
              <div>
                <label htmlFor="new-year-start" className={labelClassName}>
                  {t("academicYears.fields.startDate")}
                </label>
                <input
                  id="new-year-start"
                  name="associationStartDate"
                  type="date"
                  required
                  className={inputClassName}
                />
              </div>
              <div>
                <label htmlFor="new-year-end" className={labelClassName}>
                  {t("academicYears.fields.endDate")}
                </label>
                <input
                  id="new-year-end"
                  name="associationEndDate"
                  type="date"
                  required
                  className={inputClassName}
                />
              </div>
              <div>
                <label htmlFor="new-year-weekday" className={labelClassName}>
                  {t("academicYears.fields.defaultWeekday")}
                </label>
                <select
                  id="new-year-weekday"
                  name="defaultMeetingWeekday"
                  defaultValue="6"
                  required
                  className={inputClassName}
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((weekday) => (
                    <option key={weekday} value={weekday}>
                      {t(`weekdays.${weekday}`)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="new-year-notes" className={labelClassName}>
                {t("academicYears.fields.notes")}
              </label>
              <textarea
                id="new-year-notes"
                name="notes"
                rows={3}
                maxLength={1500}
                placeholder={t("academicYears.fields.notesPlaceholder")}
                className={textareaClassName}
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#264253] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#1f3644] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#264253]/30"
              >
                {t("academicYears.create.submit")}
              </button>
            </div>
          </form>
        </details>

        <SectionCard
          eyebrow={t("academicYears.list.eyebrow")}
          title={t("academicYears.list.title")}
          description={t("academicYears.list.description")}
          className="mb-8"
        >
          {academicYears.length > 0 ? (
            <div className="space-y-6">
              {academicYears.map((academicYear) => {
                const yearBreaks =
                  breaksByAcademicYearId.get(academicYear.id) ?? [];
                const fixedBreakValues = Object.fromEntries(
                  FIXED_BREAKS.map((item) => [
                    item.key,
                    findFixedBreak(yearBreaks, item.key),
                  ]),
                ) as Record<FixedBreakKey, SchoolBreak | null>;
                const isCalendarReady = FIXED_BREAKS.every(
                  (item) => fixedBreakValues[item.key],
                );
                const classCount =
                  classCountByAcademicYearLabel.get(academicYear.label) ?? 0;
                const curriculumCount =
                  curriculumCountByAcademicYearId.get(academicYear.id) ?? 0;

                return (
                  <article
                    key={academicYear.id}
                    className="overflow-hidden rounded-3xl border border-slate-200 bg-slate-50"
                  >
                    <div className="border-b border-slate-200 bg-white p-5 sm:p-6">
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-2xl font-black text-slate-900">
                              {academicYear.label}
                            </h3>
                            <StatusPill
                              tone={getAcademicYearStatusTone(
                                academicYear.status,
                              )}
                            >
                              {t(`statuses.${academicYear.status}`)}
                            </StatusPill>
                            <StatusPill
                              tone={isCalendarReady ? "success" : "warning"}
                            >
                              {isCalendarReady
                                ? t("academicYears.readiness.ready")
                                : t("academicYears.readiness.incomplete")}
                            </StatusPill>
                          </div>
                          <p className="mt-2 text-sm text-slate-600">
                            {formatDate(
                              academicYear.association_start_date,
                              locale,
                            )}{" "}
                            –{" "}
                            {formatDate(
                              academicYear.association_end_date,
                              locale,
                            )}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {academicYear.status === "draft" && (
                            <>
                              <AcademicYearStatusActionForm
                                locale={locale}
                                academicYearId={academicYear.id}
                                academicYearLabel={academicYear.label}
                                currentStatus={academicYear.status}
                                nextStatus="active"
                                label={t("academicYears.actions.activate")}
                                classCount={classCount}
                                curriculumCount={curriculumCount}
                                currentActiveAcademicYearLabel={
                                  activeAcademicYear?.label ?? null
                                }
                              />

                              <AcademicYearStatusActionForm
                                locale={locale}
                                academicYearId={academicYear.id}
                                academicYearLabel={academicYear.label}
                                currentStatus={academicYear.status}
                                nextStatus="archived"
                                label={t("academicYears.actions.archive")}
                                classCount={classCount}
                                curriculumCount={curriculumCount}
                                currentActiveAcademicYearLabel={
                                  activeAcademicYear?.label ?? null
                                }
                              />
                            </>
                          )}

                          {academicYear.status === "active" && (
                            <>
                              <AcademicYearStatusActionForm
                                locale={locale}
                                academicYearId={academicYear.id}
                                academicYearLabel={academicYear.label}
                                currentStatus={academicYear.status}
                                nextStatus="draft"
                                label={t("academicYears.actions.moveToDraft")}
                                classCount={classCount}
                                curriculumCount={curriculumCount}
                                currentActiveAcademicYearLabel={
                                  activeAcademicYear?.label ?? null
                                }
                              />

                              <AcademicYearStatusActionForm
                                locale={locale}
                                academicYearId={academicYear.id}
                                academicYearLabel={academicYear.label}
                                currentStatus={academicYear.status}
                                nextStatus="archived"
                                label={t("academicYears.actions.archive")}
                                classCount={classCount}
                                curriculumCount={curriculumCount}
                                currentActiveAcademicYearLabel={
                                  activeAcademicYear?.label ?? null
                                }
                              />
                            </>
                          )}

                          {academicYear.status === "archived" && (
                            <AcademicYearStatusActionForm
                              locale={locale}
                              academicYearId={academicYear.id}
                              academicYearLabel={academicYear.label}
                              currentStatus={academicYear.status}
                              nextStatus="draft"
                              label={t("academicYears.actions.restoreToDraft")}
                              classCount={classCount}
                              curriculumCount={curriculumCount}
                              currentActiveAcademicYearLabel={
                                activeAcademicYear?.label ?? null
                              }
                            />
                          )}
                        </div>
                      </div>

                      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                        <div className="rounded-2xl bg-slate-100 p-3">
                          <p className="text-xs font-black text-slate-500">
                            {t("academicYears.metrics.startDate")}
                          </p>
                          <p className="mt-1 font-bold text-slate-900">
                            {formatDate(
                              academicYear.association_start_date,
                              locale,
                            )}
                          </p>
                        </div>
                        <div className="rounded-2xl bg-slate-100 p-3">
                          <p className="text-xs font-black text-slate-500">
                            {t("academicYears.metrics.endDate")}
                          </p>
                          <p className="mt-1 font-bold text-slate-900">
                            {formatDate(
                              academicYear.association_end_date,
                              locale,
                            )}
                          </p>
                        </div>
                        <div className="rounded-2xl bg-slate-100 p-3">
                          <p className="text-xs font-black text-slate-500">
                            {t("academicYears.metrics.weekday")}
                          </p>
                          <p className="mt-1 font-bold text-slate-900">
                            {t(
                              `weekdays.${academicYear.default_meeting_weekday}`,
                            )}
                          </p>
                        </div>
                        <div className="rounded-2xl bg-slate-100 p-3">
                          <p className="text-xs font-black text-slate-500">
                            {t("academicYears.metrics.classes")}
                          </p>
                          <p className="mt-1 font-bold text-slate-900">
                            {classCount}
                          </p>
                        </div>
                        <div className="rounded-2xl bg-slate-100 p-3">
                          <p className="text-xs font-black text-slate-500">
                            {t("academicYears.metrics.curricula")}
                          </p>
                          <p className="mt-1 font-bold text-slate-900">
                            {curriculumCount}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="grid gap-6 p-5 sm:p-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.65fr)]">
                      <div>
                        <div className="mb-4">
                          <p className="text-xs font-black uppercase tracking-[0.18em] text-violet-600">
                            {t("schoolBreaks.eyebrow")}
                          </p>
                          <h4 className="mt-1 text-xl font-black text-slate-900">
                            {t("schoolBreaks.title")}
                          </h4>
                          <p className="mt-1 text-sm text-slate-600">
                            {t("schoolBreaks.description")}
                          </p>
                        </div>

                        {!isCalendarReady && (
                          <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                            <p className="font-black">
                              {t("schoolBreaks.missingTitle")}
                            </p>
                            <p className="mt-1">
                              {t("schoolBreaks.missingDescription")}
                            </p>
                          </div>
                        )}

                        <form action={saveFixedSchoolBreaks} className="space-y-3">
                          <input
                            type="hidden"
                            name="academicYearId"
                            value={academicYear.id}
                          />

                          {FIXED_BREAKS.map((item) => {
                            const schoolBreak = fixedBreakValues[item.key];

                            return (
                              <div
                                key={item.key}
                                className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-[minmax(160px,1fr)_minmax(150px,1fr)_minmax(150px,1fr)] sm:items-end"
                              >
                                <div>
                                  <p className="font-black text-slate-900">
                                    {t(`schoolBreaks.types.${item.key}`)}
                                  </p>
                                  <p className="mt-1 text-xs text-slate-500">
                                    {t("schoolBreaks.noLessons")}
                                  </p>
                                </div>
                                <div>
                                  <label
                                    htmlFor={`${academicYear.id}-${item.key}-start`}
                                    className={labelClassName}
                                  >
                                    {t("schoolBreaks.startsOn")}
                                  </label>
                                  <input
                                    id={`${academicYear.id}-${item.key}-start`}
                                    name={`${item.key}StartsOn`}
                                    type="date"
                                    required
                                    defaultValue={schoolBreak?.starts_on ?? ""}
                                    className={inputClassName}
                                  />
                                </div>
                                <div>
                                  <label
                                    htmlFor={`${academicYear.id}-${item.key}-end`}
                                    className={labelClassName}
                                  >
                                    {t("schoolBreaks.endsOn")}
                                  </label>
                                  <input
                                    id={`${academicYear.id}-${item.key}-end`}
                                    name={`${item.key}EndsOn`}
                                    type="date"
                                    required
                                    defaultValue={schoolBreak?.ends_on ?? ""}
                                    className={inputClassName}
                                  />
                                </div>
                              </div>
                            );
                          })}

                          <div className="flex justify-end pt-1">
                            <button
                              type="submit"
                              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#264253] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#1f3644] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#264253]/30"
                            >
                              {t("schoolBreaks.submit")}
                            </button>
                          </div>
                        </form>
                      </div>

                      <details className="group h-fit overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-[#264253]/25 hover:shadow-md">
                        <summary className="cursor-pointer list-none p-4 font-black text-slate-800 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#264253]/20">
                          <div className="flex min-h-12 items-center justify-between gap-3">
                            <span>{t("academicYears.edit.title")}</span>
                            <span
                              aria-hidden="true"
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-lg font-black text-slate-500 transition-transform duration-200 group-open:rotate-45"
                            >
                              ＋
                            </span>
                          </div>
                        </summary>

                        <form
                          action={updateAcademicYear}
                          className="space-y-4 border-t border-slate-100 p-4"
                        >
                          <input
                            type="hidden"
                            name="academicYearId"
                            value={academicYear.id}
                          />
                          <input
                            type="hidden"
                            name="label"
                            value={academicYear.label}
                          />

                          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
                            <div>
                              <label
                                htmlFor={`${academicYear.id}-start`}
                                className={labelClassName}
                              >
                                {t("academicYears.fields.startDate")}
                              </label>
                              <input
                                id={`${academicYear.id}-start`}
                                name="associationStartDate"
                                type="date"
                                required
                                defaultValue={
                                  academicYear.association_start_date
                                }
                                className={inputClassName}
                              />
                            </div>
                            <div>
                              <label
                                htmlFor={`${academicYear.id}-end`}
                                className={labelClassName}
                              >
                                {t("academicYears.fields.endDate")}
                              </label>
                              <input
                                id={`${academicYear.id}-end`}
                                name="associationEndDate"
                                type="date"
                                required
                                defaultValue={academicYear.association_end_date}
                                className={inputClassName}
                              />
                            </div>
                            <div>
                              <label
                                htmlFor={`${academicYear.id}-weekday`}
                                className={labelClassName}
                              >
                                {t("academicYears.fields.defaultWeekday")}
                              </label>
                              <select
                                id={`${academicYear.id}-weekday`}
                                name="defaultMeetingWeekday"
                                defaultValue={academicYear.default_meeting_weekday}
                                required
                                className={inputClassName}
                              >
                                {[1, 2, 3, 4, 5, 6, 7].map((weekday) => (
                                  <option key={weekday} value={weekday}>
                                    {t(`weekdays.${weekday}`)}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div>
                            <label
                              htmlFor={`${academicYear.id}-notes`}
                              className={labelClassName}
                            >
                              {t("academicYears.fields.notes")}
                            </label>
                            <textarea
                              id={`${academicYear.id}-notes`}
                              name="notes"
                              rows={3}
                              maxLength={1500}
                              defaultValue={academicYear.notes ?? ""}
                              className={textareaClassName}
                            />
                          </div>

                          <div className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-xs leading-5 text-blue-900">
                            {t("academicYears.edit.calendarNotice")}
                          </div>

                          <button
                            type="submit"
                            className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-slate-900 px-4 text-sm font-bold text-white transition hover:bg-slate-800"
                          >
                            {t("academicYears.edit.submit")}
                          </button>
                        </form>
                      </details>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title={t("academicYears.empty.title")}
              description={t("academicYears.empty.description")}
            />
          )}
        </SectionCard>

        <details className="group overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:border-sky-200 hover:shadow-md">
          <summary className="cursor-pointer list-none bg-gradient-to-r from-white via-white to-sky-50/60 p-5 transition hover:bg-sky-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-200 sm:p-6">
            <div className="flex min-h-12 items-center justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.18em] text-sky-600">
                  {t("operational.header.eyebrow")}
                </p>
                <h2 className="mt-1 text-xl font-black text-slate-900">
                  {t("operational.header.title")}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {t("operational.header.description")}
                </p>
              </div>
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-lg font-black text-sky-700 transition-transform duration-200 group-open:rotate-45"
              >
                ＋
              </span>
            </div>
          </summary>

          <div className="space-y-8 border-t border-slate-100 p-5 sm:p-6">
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {operationalSummaryCards.map((card) => (
                <StatCard
                  key={card.title}
                  title={card.title}
                  value={card.value}
                  description={card.description}
                  tone={card.tone}
                />
              ))}
            </section>

            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {riskCards.map((card) => (
                <StatCard
                  key={card.title}
                  title={card.title}
                  value={card.value}
                  description={card.description}
                  tone={card.tone}
                />
              ))}
            </section>

            <section className="grid gap-6 lg:grid-cols-3">
              <SectionCard
                eyebrow={t("operational.quickFlow.eyebrow")}
                title={t("operational.quickFlow.title")}
                description={t("operational.quickFlow.description")}
              >
                <div className="space-y-3">
                  <Link
                    href="/siniflar/yeni"
                    className="flex min-h-12 items-center justify-between rounded-2xl border border-violet-100 bg-violet-50 p-4 font-bold text-violet-800 transition hover:bg-violet-100"
                  >
                    <span>{t("operational.quickFlow.newClass")}</span>
                    <span>→</span>
                  </Link>
                  <Link
                    href="/ogretmenler/yeni"
                    className="flex min-h-12 items-center justify-between rounded-2xl border border-emerald-100 bg-emerald-50 p-4 font-bold text-emerald-800 transition hover:bg-emerald-100"
                  >
                    <span>{t("operational.quickFlow.newTeacher")}</span>
                    <span>→</span>
                  </Link>
                  <Link
                    href="/siniflar"
                    className="flex min-h-12 items-center justify-between rounded-2xl border border-sky-100 bg-sky-50 p-4 font-bold text-sky-800 transition hover:bg-sky-100"
                  >
                    <span>{t("operational.quickFlow.assignTeacher")}</span>
                    <span>→</span>
                  </Link>
                </div>
              </SectionCard>

              <SectionCard
                eyebrow={t("operational.studentsWithoutClass.eyebrow")}
                title={t("operational.studentsWithoutClass.title")}
                description={t("operational.studentsWithoutClass.description")}
              >
                {studentsWithoutClass.length > 0 ? (
                  <div className="space-y-3">
                    {studentsWithoutClass.slice(0, 6).map((student) => (
                      <Link
                        key={student.id}
                        href={`/ogrenciler/${student.id}/sinif-kurs`}
                        className="flex min-h-12 items-center justify-between rounded-2xl border border-red-100 bg-red-50 p-4 font-bold text-red-800 transition hover:bg-red-100"
                      >
                        <span>
                          {student.first_name} {student.last_name}
                        </span>
                        <span>
                          {t("operational.studentsWithoutClass.assign")} →
                        </span>
                      </Link>
                    ))}
                    {studentsWithoutClass.length > 6 && (
                      <p className="text-sm font-semibold text-slate-500">
                        {t("operational.moreStudents", {
                          count: studentsWithoutClass.length - 6,
                        })}
                      </p>
                    )}
                  </div>
                ) : (
                  <EmptyState
                    title={t("operational.studentsWithoutClass.emptyTitle")}
                    description={t(
                      "operational.studentsWithoutClass.emptyDescription",
                    )}
                  />
                )}
              </SectionCard>

              <SectionCard
                eyebrow={t("operational.teachersWithoutAssignment.eyebrow")}
                title={t("operational.teachersWithoutAssignment.title")}
                description={t(
                  "operational.teachersWithoutAssignment.description",
                )}
              >
                {teachersWithoutAssignment.length > 0 ? (
                  <div className="space-y-3">
                    {teachersWithoutAssignment.slice(0, 6).map((teacher) => (
                      <Link
                        key={teacher.id}
                        href="/siniflar"
                        className="flex min-h-12 items-center justify-between rounded-2xl border border-amber-100 bg-amber-50 p-4 font-bold text-amber-800 transition hover:bg-amber-100"
                      >
                        <span>{teacher.display_name}</span>
                        <span>
                          {t(
                            "operational.teachersWithoutAssignment.selectClass",
                          )}{" "}
                          →
                        </span>
                      </Link>
                    ))}
                    {teachersWithoutAssignment.length > 6 && (
                      <p className="text-sm font-semibold text-slate-500">
                        {t("operational.moreTeachers", {
                          count: teachersWithoutAssignment.length - 6,
                        })}
                      </p>
                    )}
                  </div>
                ) : (
                  <EmptyState
                    title={t(
                      "operational.teachersWithoutAssignment.emptyTitle",
                    )}
                    description={t(
                      "operational.teachersWithoutAssignment.emptyDescription",
                    )}
                  />
                )}
              </SectionCard>
            </section>

            <SectionCard
              eyebrow={t("operational.classTable.eyebrow")}
              title={t("operational.classTable.title")}
              description={t("operational.classTable.description")}
            >
              {classRows.length > 0 ? (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {classRows.map((row) => {
                    const hasMissingRole =
                      !row.hasResponsibleTeacher || !row.hasQuranTeacher;

                    return (
                      <article
                        key={row.classRoom.id}
                        className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <Link
                              href={`/siniflar/${row.classRoom.id}`}
                              className="font-black text-slate-900 transition hover:text-blue-600 hover:underline"
                            >
                              {row.classRoom.name}
                            </Link>
                            <p className="mt-1 text-xs text-slate-500">
                              {row.classRoom.academic_year} ·{" "}
                              {row.classRoom.meeting_day}{" "}
                              {formatTimeRange(
                                row.classRoom.start_time,
                                row.classRoom.end_time,
                              )}
                            </p>
                          </div>
                          {row.classRoom.room && (
                            <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-slate-600">
                              {row.classRoom.room}
                            </span>
                          )}
                        </div>

                       <div className="mt-4 grid grid-cols-3 gap-2">
  <div
    className={`min-h-[88px] rounded-xl border p-3 ${
      row.studentCount === 0
        ? "border-amber-200 bg-amber-50"
        : "border-sky-200 bg-sky-50"
    }`}
  >
    <p
      className={`text-[11px] font-black uppercase tracking-wide ${
        row.studentCount === 0 ? "text-amber-700" : "text-sky-700"
      }`}
    >
      {t("operational.classTable.student")}
    </p>

    <p
      className={`mt-2 text-xl font-black ${
        row.studentCount === 0 ? "text-amber-900" : "text-sky-950"
      }`}
    >
      {row.studentCount}
    </p>
  </div>

  <div
    className={`min-h-[88px] rounded-xl border p-3 ${
      row.teacherCount === 0
        ? "border-amber-200 bg-amber-50"
        : "border-emerald-200 bg-emerald-50"
    }`}
  >
    <p
      className={`text-[11px] font-black uppercase tracking-wide ${
        row.teacherCount === 0
          ? "text-amber-700"
          : "text-emerald-700"
      }`}
    >
      {t("operational.classTable.teacher")}
    </p>

    <p
      className={`mt-2 text-xl font-black ${
        row.teacherCount === 0
          ? "text-amber-900"
          : "text-emerald-950"
      }`}
    >
      {row.teacherCount}
    </p>
  </div>

  <div
    className={`min-h-[88px] rounded-xl border p-3 ${
      row.expectedMonthlyFee > 0
        ? "border-emerald-200 bg-emerald-50"
        : "border-slate-200 bg-slate-100"
    }`}
  >
    <p
      className={`text-[11px] font-black uppercase tracking-wide ${
        row.expectedMonthlyFee > 0
          ? "text-emerald-700"
          : "text-slate-500"
      }`}
    >
      {t("operational.classTable.monthlyExpectation")}
    </p>

    <p
      className={`mt-2 text-sm font-black ${
        row.expectedMonthlyFee > 0
          ? "text-emerald-800"
          : "text-slate-700"
      }`}
    >
      {formatEuro(row.expectedMonthlyFee)}
    </p>
  </div>
</div>

                        <div className="mt-3 flex flex-wrap gap-2">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-bold ${statusBadgeClass(
                              !row.hasResponsibleTeacher,
                            )}`}
                          >
                            TDB {row.hasResponsibleTeacher ? "✓" : "!"}
                          </span>
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-bold ${statusBadgeClass(
                              !row.hasQuranTeacher,
                            )}`}
                          >
                            {t("operational.classTable.quran")}{" "}
                            {row.hasQuranTeacher ? "✓" : "!"}
                          </span>
                        </div>

                        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-200 pt-4">
                          <Link
                            href={`/siniflar/${row.classRoom.id}`}
                            className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#264253] px-3.5 text-xs font-black text-white shadow-sm transition hover:bg-[#1f3644] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#264253]/30"
                          >
                            {t("operational.classTable.details")}
                            <span aria-hidden="true" className="ml-1.5">
                              →
                            </span>
                          </Link>
                          {hasMissingRole && (
                            <Link
                              href={`/siniflar/${row.classRoom.id}/ogretmen-ata`}
                              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 px-3.5 text-xs font-black text-amber-800 transition hover:border-amber-300 hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
                            >
                              {t("operational.classTable.assignTeacher")}
                            </Link>
                          )}
                          <Link
                            href={`/ogrenciler?classId=${row.classRoom.id}`}
                            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 px-3.5 text-xs font-black text-sky-800 transition hover:border-sky-300 hover:bg-sky-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-200"
                          >
                            {t("operational.classTable.students")}
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <EmptyState
                  title={t("operational.classTable.emptyTitle")}
                  description={t("operational.classTable.emptyDescription")}
                  action={
                    <Link
                      href="/siniflar/yeni"
                      className="inline-flex min-h-12 items-center justify-center rounded-xl bg-violet-600 px-5 font-bold text-white transition hover:bg-violet-700"
                    >
                      {t("operational.classTable.createClass")}
                    </Link>
                  }
                />
              )}
            </SectionCard>
          </div>
        </details>

        <p className="mt-6 text-center text-xs font-semibold text-slate-500">
          {t("auditNotice", {
            name: currentUser.fullName || currentUser.email,
          })}
        </p>
      </div>
    </main>
  );
}
