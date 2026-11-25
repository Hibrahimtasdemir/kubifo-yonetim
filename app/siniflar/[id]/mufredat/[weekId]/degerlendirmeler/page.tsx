import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireClassLearningProgressManageAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import EmptyState from "@/components/ui/EmptyState";
import ToastNotification from "@/components/ui/ToastNotification";
import StudentAssessmentGrid from "@/components/curriculum/StudentAssessmentGrid";
import StudentAssessmentInsightsCard from "@/components/education/StudentAssessmentInsightsCard";
import { calculateStudentAssessmentInsights } from "@/lib/education/student-assessment-insights";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const SUBJECT_AREAS = ["itikat", "siyer", "ahlak", "ibadet"] as const;

type SubjectArea = (typeof SUBJECT_AREAS)[number];
type AssessmentStatus = "developing" | "achieved" | "review_needed";

type ClassRoom = {
  id: string;
  name: string;
  academic_year: string;
  is_active: boolean;
};

type CurriculumAssignment = {
  id: string;
  class_id: string;
  curriculum_program_id: string;
  is_active: boolean;
};

type CurriculumWeek = {
  id: string;
  curriculum_program_id: string;
  week_number: number;
  main_theme: string;
  itikat_content: string;
  siyer_content: string;
  ahlak_content: string;
  ibadet_content: string;
};

type CurriculumProgram = {
  id: string;
  title: string;
  academic_year_id: string;
};

type EnrollmentRow = {
  id: string;
  student_id: string;
};

type StudentRow = {
  id: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
};

type AssessmentRow = {
  student_id: string;
  subject_area: SubjectArea;
  status: AssessmentStatus;
  teacher_note: string | null;
};

type AssessmentPageProps = {
  params: Promise<{
    id: string;
    weekId: string;
  }>;
  searchParams: Promise<{
    success?: string;
    error?: string;
    studentId?: string;
  }>;
};

export default async function StudentLearningProgressPage({
  params,
  searchParams,
}: AssessmentPageProps) {
  const [{ id, weekId }, searchParamsValue, locale, t] = await Promise.all([
    params,
    searchParams,
    getLocale(),
    getTranslations("StudentLearningProgress"),
  ]);

  if (!UUID_PATTERN.test(id) || !UUID_PATTERN.test(weekId)) {
    notFound();
  }

  await requireClassLearningProgressManageAccess(id);

  const [classResponse, assignmentResponse] = await Promise.all([
    supabaseAdmin
      .from("classes")
      .select("id, name, academic_year, is_active")
      .eq("id", id)
      .eq("is_active", true)
      .maybeSingle(),
    supabaseAdmin
      .from("class_curriculum_assignments")
      .select("id, class_id, curriculum_program_id, is_active")
      .eq("class_id", id)
      .eq("is_active", true)
      .maybeSingle(),
  ]);

  if (
    classResponse.error ||
    !classResponse.data ||
    assignmentResponse.error ||
    !assignmentResponse.data
  ) {
    notFound();
  }

  const classRoom = classResponse.data as ClassRoom;
  const assignment = assignmentResponse.data as CurriculumAssignment;

  const [weekResponse, programResponse, enrollmentsResponse, assessmentsResponse] =
    await Promise.all([
      supabaseAdmin
        .from("curriculum_weeks")
        .select(
          "id, curriculum_program_id, week_number, main_theme, itikat_content, siyer_content, ahlak_content, ibadet_content",
        )
        .eq("id", weekId)
        .eq("curriculum_program_id", assignment.curriculum_program_id)
        .maybeSingle(),
      supabaseAdmin
        .from("curriculum_programs")
        .select("id, title, academic_year_id")
        .eq("id", assignment.curriculum_program_id)
        .maybeSingle(),
      supabaseAdmin
        .from("enrollments")
        .select("id, student_id")
        .eq("class_id", id)
        .eq("is_active", true),
      supabaseAdmin
        .from("student_curriculum_assessments")
        .select("student_id, subject_area, status, teacher_note")
        .eq("class_curriculum_assignment_id", assignment.id)
        .eq("curriculum_week_id", weekId),
    ]);

  if (weekResponse.error || !weekResponse.data) {
    notFound();
  }

  if (programResponse.error || !programResponse.data) {
    notFound();
  }

  const databaseError = Boolean(
    enrollmentsResponse.error || assessmentsResponse.error,
  );

  if (enrollmentsResponse.error || assessmentsResponse.error) {
    console.error("[Öğrenci değerlendirme sayfası verileri alınamadı]", {
      enrollmentsError: enrollmentsResponse.error,
      assessmentsError: assessmentsResponse.error,
    });
  }

  const week = weekResponse.data as CurriculumWeek;
  const program = programResponse.data as CurriculumProgram;
  const enrollments = (enrollmentsResponse.data ?? []) as EnrollmentRow[];
  const studentIds = Array.from(
    new Set(enrollments.map((enrollment) => enrollment.student_id)),
  );

  let students: StudentRow[] = [];
  let studentsLoadFailed = false;

  if (studentIds.length > 0) {
    const studentsResponse = await supabaseAdmin
      .from("students")
      .select("id, first_name, last_name, is_active")
      .in("id", studentIds)
      .eq("is_active", true);

    if (studentsResponse.error) {
      studentsLoadFailed = true;
      console.error("[Değerlendirilecek aktif öğrenciler alınamadı]", {
        message: studentsResponse.error.message,
        code: studentsResponse.error.code,
      });
    } else {
      students = (studentsResponse.data ?? []) as StudentRow[];
    }
  }

  const sortedStudents = students
    .map((student) => ({
      id: student.id,
      fullName: `${student.first_name} ${student.last_name}`.trim(),
    }))
    .sort((left, right) =>
      left.fullName.localeCompare(right.fullName, locale === "de" ? "de" : "tr"),
    );

  const activeStudentIdSet = new Set(
    sortedStudents.map((student) => student.id),
  );
  const assessments = (
    (assessmentsResponse.data ?? []) as AssessmentRow[]
  ).filter((assessment) => activeStudentIdSet.has(assessment.student_id));
  const totalPossibleAssessments = sortedStudents.length * SUBJECT_AREAS.length;
  const assessedCount = assessments.length;
  const achievedCount = assessments.filter(
    (assessment) => assessment.status === "achieved",
  ).length;
  const completionPercentage =
    totalPossibleAssessments > 0
      ? Math.round((assessedCount / totalPossibleAssessments) * 100)
      : 0;

  const assessmentInsights =
    !databaseError && !studentsLoadFailed
      ? calculateStudentAssessmentInsights(
          sortedStudents,
          assessments.map((assessment) => ({
            studentId: assessment.student_id,
            subjectArea: assessment.subject_area,
            status: assessment.status,
          })),
        )
      : null;

  const subjectTopics: Record<SubjectArea, string> = {
    itikat: week.itikat_content,
    siyer: week.siyer_content,
    ahlak: week.ahlak_content,
    ibadet: week.ibadet_content,
  };

  const successMessages: Record<
    string,
    { title: string; description: string }
  > = {
    saved: {
      title: t("toast.saved.title"),
      description: t("toast.saved.description"),
    },
    "no-changes": {
      title: t("toast.noChanges.title"),
      description: t("toast.noChanges.description"),
    },
  };

  const errorMessages: Record<string, string> = {
    "invalid-payload": t("errors.invalidPayload"),
    "class-not-found": t("errors.classNotFound"),
    "assignment-not-found": t("errors.assignmentNotFound"),
    "week-not-found": t("errors.weekNotFound"),
    "program-not-found": t("errors.programNotFound"),
    "academic-year-not-found": t("errors.academicYearNotFound"),
    "students-load-failed": t("errors.studentsLoadFailed"),
    "assessments-load-failed": t("errors.assessmentsLoadFailed"),
    "invalid-student": t("errors.invalidStudent"),
    "save-failed": t("errors.saveFailed"),
    "clear-failed": t("errors.clearFailed"),
  };

  const successMessage = searchParamsValue.success
    ? successMessages[searchParamsValue.success] ?? null
    : null;
  const errorMessage = searchParamsValue.error
    ? errorMessages[searchParamsValue.error] ?? t("errors.generic")
    : null;

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-[1300px]">
        <PageHeader
          eyebrow={t("header.eyebrow")}
          title={t("header.title", {
            className: classRoom.name,
            weekNumber: week.week_number,
          })}
          description={t("header.description", {
            theme: week.main_theme,
          })}
          actions={
            <Link
              href={`/siniflar/${classRoom.id}/mufredat?week=${week.week_number}#week-${week.week_number}`}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-black text-slate-700 transition hover:bg-slate-50"
            >
              {t("actions.backToCurriculum")}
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
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-black">{t("errors.title")}</p>
            <p className="mt-1 text-sm leading-6">{errorMessage}</p>
          </div>
        )}

        {databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900"
          >
            <p className="font-black">{t("databaseError.title")}</p>
            <p className="mt-1 text-sm leading-6">
              {t("databaseError.description")}
            </p>
          </div>
        )}

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title={t("summary.activeStudents.title")}
            value={String(sortedStudents.length)}
            description={t("summary.activeStudents.description")}
            tone="blue"
          />
          <StatCard
            title={t("summary.assessedAreas.title")}
            value={`${assessedCount}/${totalPossibleAssessments}`}
            description={t("summary.assessedAreas.description")}
            tone="violet"
          />
          <StatCard
            title={t("summary.achievedAreas.title")}
            value={String(achievedCount)}
            description={t("summary.achievedAreas.description")}
            tone="emerald"
          />
          <StatCard
            title={t("summary.completion.title")}
            value={`%${completionPercentage}`}
            description={t("summary.completion.description")}
            tone={completionPercentage === 100 ? "emerald" : "amber"}
          />
        </section>

        <SectionCard
          className="mb-6"
          eyebrow={t("week.eyebrow")}
          title={t("week.title", {
            weekNumber: week.week_number,
            theme: week.main_theme,
          })}
          description={t("week.description", {
            curriculum: program.title,
            academicYear: classRoom.academic_year,
          })}
        >
          <div className="grid gap-3 md:grid-cols-2">
            {SUBJECT_AREAS.map((subjectArea) => (
              <article
                key={subjectArea}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                <h3 className="text-xs font-black tracking-[0.1em] text-[#264253]">
                  {t(`subjects.${subjectArea}`)}
                </h3>
                <p className="mt-2 whitespace-pre-line text-sm font-semibold leading-6 text-slate-700">
                  {subjectTopics[subjectArea]}
                </p>
              </article>
            ))}
          </div>
        </SectionCard>

        {assessmentInsights ? (
          <StudentAssessmentInsightsCard
            insights={assessmentInsights}
            locale={locale}
            classId={classRoom.id}
            weekId={week.id}
          />
        ) : (
          <div
            role="status"
            className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-900"
          >
            {locale === "de"
              ? "Die Lernfortschrittsübersicht ist derzeit nicht verfügbar."
              : "Öğrenci kazanım özeti şu anda görüntülenemiyor."}
          </div>
        )}

        <SectionCard
          eyebrow={t("assessment.eyebrow")}
          title={t("assessment.title")}
          description={t("assessment.description")}
        >
          {sortedStudents.length > 0 ? (
            <StudentAssessmentGrid
              key={
                searchParamsValue.studentId &&
                activeStudentIdSet.has(searchParamsValue.studentId)
                  ? searchParamsValue.studentId
                  : "all-students"
              }
              classId={classRoom.id}
              assignmentId={assignment.id}
              weekId={week.id}
              students={sortedStudents}
              initialStudentId={
                searchParamsValue.studentId &&
                activeStudentIdSet.has(searchParamsValue.studentId)
                  ? searchParamsValue.studentId
                  : undefined
              }
              initialAssessments={assessments.map((assessment) => ({
                studentId: assessment.student_id,
                subjectArea: assessment.subject_area,
                status: assessment.status,
                teacherNote: assessment.teacher_note ?? "",
              }))}
              labels={{
                showAllStudents:
                  locale === "de"
                    ? "Alle Schüler anzeigen"
                    : "Tüm öğrencileri göster",
                subjects: {
                  itikat: t("subjects.itikat"),
                  siyer: t("subjects.siyer"),
                  ahlak: t("subjects.ahlak"),
                  ibadet: t("subjects.ibadet"),
                },
                statuses: {
                  notAssessed: t("status.notAssessed"),
                  developing: t("status.developing"),
                  achieved: t("status.achieved"),
                  reviewNeeded: t("status.reviewNeeded"),
                },
                searchLabel: t("assessment.searchLabel"),
                searchPlaceholder: t("assessment.searchPlaceholder"),
                shown: t("assessment.shown", { count: "{count}" }),
                subjectProgress: t("assessment.subjectProgress", {
                  assessed: "{assessed}",
                  total: "{total}",
                }),
                bulkTitle: t("assessment.bulkTitle"),
                bulkPlaceholder: t("assessment.bulkPlaceholder"),
                bulkApply: t("assessment.bulkApply"),
                bulkClear: t("assessment.bulkClear"),
                noteAdd: t("assessment.noteAdd"),
                noteEdit: t("assessment.noteEdit"),
                noteLabel: t("assessment.noteLabel"),
                notePlaceholder: t("assessment.notePlaceholder"),
                noteHelp: t("assessment.noteHelp"),
                selectStatusForNote: t(
                  "assessment.selectStatusForNote",
                ),
                noSearchResult: t("assessment.noSearchResult"),
                openHistory: t("assessment.openHistory"),
                save: t("assessment.save"),
                saving: t("assessment.saving"),
                unsavedNotice: t("assessment.unsavedNotice"),
              }}
            />
          ) : (
            <EmptyState
              title={t("assessment.emptyTitle")}
              description={t("assessment.emptyDescription")}
            />
          )}
        </SectionCard>
      </div>
    </main>
  );
}