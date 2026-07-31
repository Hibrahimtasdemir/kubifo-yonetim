import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireStudentLearningProgressViewAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import EmptyState from "@/components/ui/EmptyState";
import StudentProgressHistoryAccordion from "@/components/curriculum/StudentProgressHistoryAccordion";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const SUBJECT_AREAS = ["itikat", "siyer", "ahlak", "ibadet"] as const;
const ASSESSMENT_STATUSES = [
  "developing",
  "achieved",
  "review_needed",
] as const;

type SubjectArea = (typeof SUBJECT_AREAS)[number];
type AssessmentStatus = (typeof ASSESSMENT_STATUSES)[number];

type StudentRow = {
  id: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
};

type AssessmentRow = {
  id: string;
  class_id: string;
  curriculum_program_id: string;
  curriculum_week_id: string;
  week_number: number;
  subject_area: SubjectArea;
  topic_snapshot: string;
  class_name_snapshot: string;
  curriculum_title_snapshot: string;
  academic_year_snapshot: string;
  status: AssessmentStatus;
  teacher_note: string | null;
  assessed_by_user_id: string | null;
  assessed_at: string;
};

type UserProfileRow = {
  id: string;
  full_name: string | null;
};

type StudentProgressHistoryPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    subject?: string;
    status?: string;
    year?: string;
    classId?: string;
  }>;
};

function isSubjectArea(value: string): value is SubjectArea {
  return SUBJECT_AREAS.includes(value as SubjectArea);
}

function isAssessmentStatus(value: string): value is AssessmentStatus {
  return ASSESSMENT_STATUSES.includes(value as AssessmentStatus);
}

function formatDateTime(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Berlin",
  }).format(new Date(value));
}

export default async function StudentProgressHistoryPage({
  params,
  searchParams,
}: StudentProgressHistoryPageProps) {
  const [{ id }, searchParamsValue, locale, t] = await Promise.all([
    params,
    searchParams,
    getLocale(),
    getTranslations("StudentLearningProgressHistory"),
  ]);

  if (!UUID_PATTERN.test(id)) {
    notFound();
  }

  const currentUser = await requireStudentLearningProgressViewAccess(id);

  const [studentResponse, assessmentsResponse] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name, is_active")
      .eq("id", id)
      .maybeSingle(),
    supabaseAdmin
      .from("student_curriculum_assessments")
      .select(
        "id, class_id, curriculum_program_id, curriculum_week_id, week_number, subject_area, topic_snapshot, class_name_snapshot, curriculum_title_snapshot, academic_year_snapshot, status, teacher_note, assessed_by_user_id, assessed_at",
      )
      .eq("student_id", id)
      .order("assessed_at", { ascending: false }),
  ]);

  if (studentResponse.error || !studentResponse.data) {
    notFound();
  }

  if (assessmentsResponse.error) {
    console.error("[Öğrenci gelişim geçmişi alınamadı]", {
      studentId: id,
      message: assessmentsResponse.error.message,
      code: assessmentsResponse.error.code,
    });
  }

  const student = studentResponse.data as StudentRow;
  const assessments = (assessmentsResponse.data ?? []) as AssessmentRow[];

  const evaluatorIds = Array.from(
    new Set(
      assessments
        .map((assessment) => assessment.assessed_by_user_id)
        .filter((userId): userId is string => Boolean(userId)),
    ),
  );

  let evaluatorProfiles: UserProfileRow[] = [];

  if (evaluatorIds.length > 0) {
    const profilesResponse = await supabaseAdmin
      .from("user_profiles")
      .select("id, full_name")
      .in("id", evaluatorIds);

    if (profilesResponse.error) {
      console.error("[Değerlendirme kullanıcıları alınamadı]", {
        message: profilesResponse.error.message,
        code: profilesResponse.error.code,
      });
    } else {
      evaluatorProfiles = (profilesResponse.data ?? []) as UserProfileRow[];
    }
  }

  const profileById = new Map(
    evaluatorProfiles.map((profile) => [
      profile.id,
      profile.full_name?.trim() || t("fallbacks.formerUser"),
    ]),
  );

  const classOptions = Array.from(
    new Map(
      assessments.map((assessment) => [
        assessment.class_id,
        assessment.class_name_snapshot,
      ]),
    ).entries(),
  )
    .map(([classId, className]) => ({ classId, className }))
    .sort((left, right) =>
      left.className.localeCompare(
        right.className,
        locale === "de" ? "de" : "tr",
      ),
    );

  const academicYearOptions = Array.from(
    new Set(
      assessments.map((assessment) => assessment.academic_year_snapshot),
    ),
  ).sort((left, right) => right.localeCompare(left));

  const subjectFilter = isSubjectArea(searchParamsValue.subject ?? "")
    ? (searchParamsValue.subject as SubjectArea)
    : "all";
  const statusFilter = isAssessmentStatus(searchParamsValue.status ?? "")
    ? (searchParamsValue.status as AssessmentStatus)
    : "all";
  const academicYearFilter = academicYearOptions.includes(
    searchParamsValue.year ?? "",
  )
    ? (searchParamsValue.year as string)
    : "all";
  const classFilter = classOptions.some(
    (option) => option.classId === searchParamsValue.classId,
  )
    ? (searchParamsValue.classId as string)
    : "all";

  const filteredAssessments = assessments.filter((assessment) => {
    if (
      subjectFilter !== "all" &&
      assessment.subject_area !== subjectFilter
    ) {
      return false;
    }

    if (statusFilter !== "all" && assessment.status !== statusFilter) {
      return false;
    }

    if (
      academicYearFilter !== "all" &&
      assessment.academic_year_snapshot !== academicYearFilter
    ) {
      return false;
    }

    if (classFilter !== "all" && assessment.class_id !== classFilter) {
      return false;
    }

    return true;
  });

  const groupedAssessments = new Map<
    string,
    {
      key: string;
      weekNumber: number;
      className: string;
      curriculumTitle: string;
      academicYear: string;
      latestAssessedAt: string;
      subjects: AssessmentRow[];
    }
  >();

  for (const assessment of filteredAssessments) {
    const key = [
      assessment.class_id,
      assessment.curriculum_program_id,
      assessment.curriculum_week_id,
      assessment.week_number,
    ].join(":");
    const existingGroup = groupedAssessments.get(key);

    if (existingGroup) {
      existingGroup.subjects.push(assessment);

      if (assessment.assessed_at > existingGroup.latestAssessedAt) {
        existingGroup.latestAssessedAt = assessment.assessed_at;
      }
    } else {
      groupedAssessments.set(key, {
        key,
        weekNumber: assessment.week_number,
        className: assessment.class_name_snapshot,
        curriculumTitle: assessment.curriculum_title_snapshot,
        academicYear: assessment.academic_year_snapshot,
        latestAssessedAt: assessment.assessed_at,
        subjects: [assessment],
      });
    }
  }

  const subjectOrder = new Map(
    SUBJECT_AREAS.map((subjectArea, index) => [subjectArea, index]),
  );

  const historyGroups = Array.from(groupedAssessments.values())
    .sort((left, right) =>
      right.latestAssessedAt.localeCompare(left.latestAssessedAt),
    )
    .map((group) => ({
      key: group.key,
      weekNumber: group.weekNumber,
      className: group.className,
      curriculumTitle: group.curriculumTitle,
      academicYear: group.academicYear,
      latestAssessedAtLabel: formatDateTime(group.latestAssessedAt, locale),
      subjects: group.subjects
        .sort(
          (left, right) =>
            (subjectOrder.get(left.subject_area) ?? 99) -
            (subjectOrder.get(right.subject_area) ?? 99),
        )
        .map((assessment) => ({
          id: assessment.id,
          subjectArea: assessment.subject_area,
          topic: assessment.topic_snapshot,
          status: assessment.status,
          teacherNote: assessment.teacher_note,
          assessedByName: assessment.assessed_by_user_id
            ? profileById.get(assessment.assessed_by_user_id) ??
              t("fallbacks.formerUser")
            : t("fallbacks.system"),
          assessedAtLabel: formatDateTime(assessment.assessed_at, locale),
        })),
    }));

  const totalCount = assessments.length;
  const achievedCount = assessments.filter(
    (assessment) => assessment.status === "achieved",
  ).length;
  const developingCount = assessments.filter(
    (assessment) => assessment.status === "developing",
  ).length;
  const reviewNeededCount = assessments.filter(
    (assessment) => assessment.status === "review_needed",
  ).length;

  const subjectSummaries = SUBJECT_AREAS.map((subjectArea) => {
    const subjectAssessments = assessments.filter(
      (assessment) => assessment.subject_area === subjectArea,
    );

    return {
      subjectArea,
      total: subjectAssessments.length,
      achieved: subjectAssessments.filter(
        (assessment) => assessment.status === "achieved",
      ).length,
      developing: subjectAssessments.filter(
        (assessment) => assessment.status === "developing",
      ).length,
      reviewNeeded: subjectAssessments.filter(
        (assessment) => assessment.status === "review_needed",
      ).length,
    };
  });

  const studentFullName =
    `${student.first_name} ${student.last_name}`.trim();
  const hasActiveFilters =
    subjectFilter !== "all" ||
    statusFilter !== "all" ||
    academicYearFilter !== "all" ||
    classFilter !== "all";
  const isAdmin = currentUser.role === "admin";

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-[1300px]">
        <PageHeader
          eyebrow={t("header.eyebrow")}
          title={t("header.title", { name: studentFullName })}
          description={t("header.description")}
          actions={
            <div className="flex flex-col gap-2 sm:flex-row">
              {isAdmin && (
                <Link
                  href={`/ogrenciler/${student.id}`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-black text-violet-700 transition hover:bg-violet-100"
                >
                  {t("actions.backToProfile")}
                </Link>
              )}
              <Link
                href="/"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-black text-slate-700 transition hover:bg-slate-50"
              >
                {t("actions.backToDashboard")}
              </Link>
            </div>
          }
        />

        {assessmentsResponse.error && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-black">{t("errors.title")}</p>
            <p className="mt-1 text-sm leading-6">
              {t("errors.assessmentsLoadFailed")}
            </p>
          </div>
        )}

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title={t("summary.total.title")}
            value={String(totalCount)}
            description={t("summary.total.description")}
            tone="violet"
          />
          <StatCard
            title={t("summary.achieved.title")}
            value={String(achievedCount)}
            description={t("summary.achieved.description")}
            tone="emerald"
          />
          <StatCard
            title={t("summary.developing.title")}
            value={String(developingCount)}
            description={t("summary.developing.description")}
            tone="blue"
          />
          <StatCard
            title={t("summary.reviewNeeded.title")}
            value={String(reviewNeededCount)}
            description={t("summary.reviewNeeded.description")}
            tone="amber"
          />
        </section>

        <SectionCard
          className="mb-6"
          eyebrow={t("subjects.eyebrow")}
          title={t("subjects.title")}
          description={t("subjects.description")}
        >
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {subjectSummaries.map((summary) => (
              <article
                key={summary.subjectArea}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
              >
                <p className="text-xs font-black tracking-[0.1em] text-[#264253]">
                  {t(`subjectNames.${summary.subjectArea}`)}
                </p>
                <p className="mt-2 text-3xl font-black text-slate-950">
                  {summary.total}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-black">
                  <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-emerald-800">
                    {t("status.achieved")}: {summary.achieved}
                  </span>
                  <span className="rounded-full bg-sky-100 px-2.5 py-1 text-sky-800">
                    {t("status.developing")}: {summary.developing}
                  </span>
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-800">
                    {t("status.reviewNeeded")}: {summary.reviewNeeded}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          className="mb-6"
          eyebrow={t("filters.eyebrow")}
          title={t("filters.title")}
          description={t("filters.description")}
        >
          <form
            method="get"
            className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"
          >
            <label className="block">
              <span className="text-sm font-black text-slate-700">
                {t("filters.subject")}
              </span>
              <select
                name="subject"
                defaultValue={subjectFilter}
                className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-800"
              >
                <option value="all">{t("filters.allSubjects")}</option>
                {SUBJECT_AREAS.map((subjectArea) => (
                  <option key={subjectArea} value={subjectArea}>
                    {t(`subjectNames.${subjectArea}`)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-black text-slate-700">
                {t("filters.status")}
              </span>
              <select
                name="status"
                defaultValue={statusFilter}
                className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-800"
              >
                <option value="all">{t("filters.allStatuses")}</option>
                <option value="achieved">{t("status.achieved")}</option>
                <option value="developing">
                  {t("status.developing")}
                </option>
                <option value="review_needed">
                  {t("status.reviewNeeded")}
                </option>
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-black text-slate-700">
                {t("filters.academicYear")}
              </span>
              <select
                name="year"
                defaultValue={academicYearFilter}
                className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-800"
              >
                <option value="all">{t("filters.allYears")}</option>
                {academicYearOptions.map((academicYear) => (
                  <option key={academicYear} value={academicYear}>
                    {academicYear}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-black text-slate-700">
                {t("filters.class")}
              </span>
              <select
                name="classId"
                defaultValue={classFilter}
                className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-800"
              >
                <option value="all">{t("filters.allClasses")}</option>
                {classOptions.map((option) => (
                  <option key={option.classId} value={option.classId}>
                    {option.className}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-col gap-2 md:col-span-2 md:flex-row xl:col-span-4 xl:justify-end">
              {hasActiveFilters && (
                <Link
                  href={`/ogrenciler/${student.id}/gelisim`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-black text-slate-700 transition hover:bg-slate-50"
                >
                  {t("filters.clear")}
                </Link>
              )}
              <button
                type="submit"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-sm font-black text-white transition hover:bg-[#1f3745]"
              >
                {t("filters.apply")}
              </button>
            </div>
          </form>
        </SectionCard>

        <SectionCard
          eyebrow={t("history.eyebrow")}
          title={t("history.title")}
          description={t("history.description", {
            shown: filteredAssessments.length,
            total: assessments.length,
          })}
        >
          {historyGroups.length > 0 ? (
            <StudentProgressHistoryAccordion
              groups={historyGroups}
              initialOpenKey={historyGroups[0]?.key ?? null}
              labels={{
                week: t("history.week", { number: "{number}" }),
                assessmentCount: t("history.assessmentCount", {
                  count: "{count}",
                }),
                open: t("history.open"),
                close: t("history.close"),
                subjects: {
                  itikat: t("subjectNames.itikat"),
                  siyer: t("subjectNames.siyer"),
                  ahlak: t("subjectNames.ahlak"),
                  ibadet: t("subjectNames.ibadet"),
                },
                statuses: {
                  developing: t("status.developing"),
                  achieved: t("status.achieved"),
                  reviewNeeded: t("status.reviewNeeded"),
                },
                topic: t("history.topic"),
                teacherNote: t("history.teacherNote"),
                noTeacherNote: t("history.noTeacherNote"),
                assessedBy: t("history.assessedBy"),
                assessedAt: t("history.assessedAt"),
              }}
            />
          ) : (
            <EmptyState
              title={
                assessments.length === 0
                  ? t("empty.noAssessments.title")
                  : t("empty.noFilterResult.title")
              }
              description={
                assessments.length === 0
                  ? t("empty.noAssessments.description")
                  : t("empty.noFilterResult.description")
              }
              action={
                hasActiveFilters ? (
                  <Link
                    href={`/ogrenciler/${student.id}/gelisim`}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 font-black text-slate-700 transition hover:bg-slate-50"
                  >
                    {t("filters.clear")}
                  </Link>
                ) : null
              }
            />
          )}
        </SectionCard>

        {!student.is_active && (
          <p className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold leading-6 text-amber-900">
            {t("inactiveNotice")}
          </p>
        )}

        <p className="mt-6 text-center text-xs font-semibold text-slate-400">
          {t("privacyNotice")}
        </p>
      </div>
    </main>
  );
}