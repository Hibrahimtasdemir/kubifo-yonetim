import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireStudentEducationOverviewAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import EmptyState from "@/components/ui/EmptyState";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const SUBJECT_AREAS = ["itikat", "siyer", "ahlak", "ibadet"] as const;
const MEMORIZATION_CATEGORIES = [
  "general_dua",
  "prayer_dua",
  "quran_memorization",
] as const;

type SubjectArea = (typeof SUBJECT_AREAS)[number];
type MemorizationCategory = (typeof MEMORIZATION_CATEGORIES)[number];
type AssessmentStatus = "developing" | "achieved" | "review_needed";
type MemorizationStatus = "learning" | "memorized";
type ReadingLevel =
  | "letter_by_letter"
  | "syllabic"
  | "slow_accurate"
  | "fluent"
  | "basic_tajweed"
  | "fluent_tajweed";

type StudentRow = {
  id: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
};

type EnrollmentRow = {
  class_id: string | null;
  classes: {
    id: string;
    name: string;
    academic_year: string;
  } | null;
};

type AssessmentRow = {
  id: string;
  subject_area: SubjectArea;
  status: AssessmentStatus;
  topic_snapshot: string;
  week_number: number;
  class_name_snapshot: string;
  academic_year_snapshot: string;
  assessed_at: string;
};

type CatalogItemRow = {
  id: string;
  category: MemorizationCategory;
  title_tr: string;
  title_de: string;
  sort_order: number;
};

type MemorizationProgressRow = {
  memorization_item_id: string;
  status: MemorizationStatus;
};

type QuranStageRow = {
  id: string;
  title_tr: string;
  title_de: string;
  sort_order: number;
};

type QuranStageProgressRow = {
  quran_learning_stage_id: string;
  status: "completed";
};

type ReadingProfileRow = {
  quran_started_at: string | null;
  current_juz: number | null;
  current_page: number | null;
  current_surah: string | null;
  last_reading_date: string | null;
  reading_level: ReadingLevel | null;
};

type Props = {
  params: Promise<{ id: string }>;
};

function formatDate(value: string | null, locale: string) {
  if (!value) {
    return null;
  }

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value.slice(0, 10)}T12:00:00`));
}

function formatDateTime(value: string | null, locale: string) {
  if (!value) {
    return null;
  }

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Berlin",
  }).format(new Date(value));
}

function getBerlinDateString(daysOffset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

function progressPercent(completed: number, total: number) {
  if (total <= 0) {
    return 0;
  }

  return Math.round((completed / total) * 100);
}

function assessmentStatusClassName(status: AssessmentStatus) {
  if (status === "achieved") {
    return "border-emerald-200 bg-emerald-50 text-emerald-800";
  }

  if (status === "developing") {
    return "border-sky-200 bg-sky-50 text-sky-800";
  }

  return "border-amber-200 bg-amber-50 text-amber-800";
}

export default async function StudentEducationOverviewPage({ params }: Props) {
  const [{ id }, locale, t] = await Promise.all([
    params,
    getLocale(),
    getTranslations("StudentEducationOverview"),
  ]);

  if (!UUID_PATTERN.test(id)) {
    notFound();
  }

  const currentUser = await requireStudentEducationOverviewAccess(id);

  const [
    studentResponse,
    enrollmentResponse,
    assessmentsResponse,
    catalogResponse,
    memorizationProgressResponse,
    quranStagesResponse,
    quranStageProgressResponse,
    readingProfileResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name, is_active")
      .eq("id", id)
      .maybeSingle(),
    supabaseAdmin
      .from("enrollments")
      .select("class_id, classes(id, name, academic_year)")
      .eq("student_id", id)
      .eq("is_active", true)
      .order("start_date", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabaseAdmin
      .from("student_curriculum_assessments")
      .select(
        "id, subject_area, status, topic_snapshot, week_number, class_name_snapshot, academic_year_snapshot, assessed_at",
      )
      .eq("student_id", id)
      .order("assessed_at", { ascending: false }),
    supabaseAdmin
      .from("memorization_catalog_items")
      .select("id, category, title_tr, title_de, sort_order")
      .eq("is_active", true)
      .order("category")
      .order("sort_order"),
    supabaseAdmin
      .from("student_memorization_progress")
      .select("memorization_item_id, status")
      .eq("student_id", id),
    supabaseAdmin
      .from("quran_learning_stages")
      .select("id, title_tr, title_de, sort_order")
      .eq("is_active", true)
      .order("sort_order"),
    supabaseAdmin
      .from("student_quran_stage_progress")
      .select("quran_learning_stage_id, status")
      .eq("student_id", id)
      .eq("status", "completed"),
    supabaseAdmin
      .from("student_quran_reading_profiles")
      .select(
        "quran_started_at, current_juz, current_page, current_surah, last_reading_date, reading_level",
      )
      .eq("student_id", id)
      .maybeSingle(),
  ]);

  if (studentResponse.error || !studentResponse.data) {
    notFound();
  }

  const student = studentResponse.data as StudentRow;
  const enrollment = enrollmentResponse.data as unknown as EnrollmentRow | null;
  const assessments = (assessmentsResponse.data ?? []) as AssessmentRow[];
  const catalogItems = (catalogResponse.data ?? []) as CatalogItemRow[];
  const memorizationProgress =
    (memorizationProgressResponse.data ?? []) as MemorizationProgressRow[];
  const quranStages = (quranStagesResponse.data ?? []) as QuranStageRow[];
  const quranStageProgress =
    (quranStageProgressResponse.data ?? []) as QuranStageProgressRow[];
  const readingProfile = readingProfileResponse.data as ReadingProfileRow | null;

  const relatedDataError = Boolean(
    enrollmentResponse.error ||
      assessmentsResponse.error ||
      catalogResponse.error ||
      memorizationProgressResponse.error ||
      quranStagesResponse.error ||
      quranStageProgressResponse.error ||
      readingProfileResponse.error,
  );

  if (relatedDataError) {
    console.error("[Öğrenci eğitim özeti veri hatası]", {
      studentId: id,
      enrollmentError: enrollmentResponse.error,
      assessmentsError: assessmentsResponse.error,
      catalogError: catalogResponse.error,
      memorizationProgressError: memorizationProgressResponse.error,
      quranStagesError: quranStagesResponse.error,
      quranStageProgressError: quranStageProgressResponse.error,
      readingProfileError: readingProfileResponse.error,
    });
  }

  const latestAssessmentBySubject = new Map<SubjectArea, AssessmentRow>();
  for (const assessment of assessments) {
    if (!latestAssessmentBySubject.has(assessment.subject_area)) {
      latestAssessmentBySubject.set(assessment.subject_area, assessment);
    }
  }

  const latestSubjectAssessments = SUBJECT_AREAS.map((subjectArea) => ({
    subjectArea,
    assessment: latestAssessmentBySubject.get(subjectArea) ?? null,
  }));

  const achievedCount = assessments.filter(
    (assessment) => assessment.status === "achieved",
  ).length;
  const developingCount = assessments.filter(
    (assessment) => assessment.status === "developing",
  ).length;
  const reviewNeededCount = assessments.filter(
    (assessment) => assessment.status === "review_needed",
  ).length;
  const latestAssessment = assessments[0] ?? null;

  const categoryOrder = new Map(
    MEMORIZATION_CATEGORIES.map((category, index) => [category, index]),
  );
  const orderedCatalog = [...catalogItems].sort(
    (left, right) =>
      (categoryOrder.get(left.category) ?? 99) -
        (categoryOrder.get(right.category) ?? 99) ||
      left.sort_order - right.sort_order,
  );
  const memorizationStatusByItemId = new Map(
    memorizationProgress.map((progress) => [
      progress.memorization_item_id,
      progress.status,
    ]),
  );
  const memorizedCount = orderedCatalog.filter(
    (item) => memorizationStatusByItemId.get(item.id) === "memorized",
  ).length;
  const learningCount = orderedCatalog.filter(
    (item) => memorizationStatusByItemId.get(item.id) === "learning",
  ).length;
  const nextMemorizationItem = orderedCatalog.find(
    (item) => memorizationStatusByItemId.get(item.id) !== "memorized",
  );

  const memorizationCategorySummaries = MEMORIZATION_CATEGORIES.map(
    (category) => {
      const categoryItems = orderedCatalog.filter(
        (item) => item.category === category,
      );
      const completed = categoryItems.filter(
        (item) => memorizationStatusByItemId.get(item.id) === "memorized",
      ).length;

      return {
        category,
        completed,
        total: categoryItems.length,
      };
    },
  );

  const completedStageIds = new Set(
    quranStageProgress.map((progress) => progress.quran_learning_stage_id),
  );
  const completedStageCount = quranStages.filter((stage) =>
    completedStageIds.has(stage.id),
  ).length;
  const nextQuranStage = quranStages.find(
    (stage) => !completedStageIds.has(stage.id),
  );

  const quranStarted = Boolean(readingProfile?.quran_started_at);
  const overdueCutoff = getBerlinDateString(-30);
  const readingOverdue = Boolean(
    quranStarted &&
      (!readingProfile?.last_reading_date ||
        readingProfile.last_reading_date < overdueCutoff),
  );

  const readingLevelLabels: Record<ReadingLevel, string> = {
    letter_by_letter: t("readingLevels.letterByLetter"),
    syllabic: t("readingLevels.syllabic"),
    slow_accurate: t("readingLevels.slowAccurate"),
    fluent: t("readingLevels.fluent"),
    basic_tajweed: t("readingLevels.basicTajweed"),
    fluent_tajweed: t("readingLevels.fluentTajweed"),
  };

  const readingLevelLabel = readingProfile?.reading_level
    ? readingLevelLabels[readingProfile.reading_level]
    : quranStarted
      ? t("quran.startedNoLevel")
      : t("quran.elifbaInProgress");

  const readingPositionParts: string[] = [];
  if (readingProfile?.current_juz) {
    readingPositionParts.push(
      t("quran.juz", { value: readingProfile.current_juz }),
    );
  }
  if (readingProfile?.current_page) {
    readingPositionParts.push(
      t("quran.page", { value: readingProfile.current_page }),
    );
  }
  if (readingProfile?.current_surah) {
    readingPositionParts.push(readingProfile.current_surah);
  }

  const studentFullName = `${student.first_name} ${student.last_name}`.trim();
  const isAdmin = currentUser.role === "admin";
  const assessmentStatusLabels: Record<AssessmentStatus, string> = {
    achieved: t("statuses.achieved"),
    developing: t("statuses.developing"),
    review_needed: t("statuses.reviewNeeded"),
  };

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8 lg:p-10">
      <div className="mx-auto max-w-[1350px]">
        <PageHeader
          eyebrow={t("header.eyebrow")}
          title={t("header.title", { name: studentFullName })}
          description={t("header.description")}
          actions={
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
              {enrollment?.class_id && (
                <Link
                  href={`/siniflar/${enrollment.class_id}/ezber-kuran`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-black text-emerald-700 transition hover:bg-emerald-100"
                >
                  {t("actions.backToClassOverview", {
                    className: enrollment.classes?.name ?? t("fallbacks.class"),
                  })}
                </Link>
              )}
              {isAdmin && (
                <Link
                  href={`/ogrenciler/${student.id}`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-black text-violet-700 transition hover:bg-violet-100"
                >
                  {t("actions.openStudentProfile")}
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

        {relatedDataError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-black">{t("errors.title")}</p>
            <p className="mt-1 text-sm leading-6">{t("errors.description")}</p>
          </div>
        )}

        {!student.is_active && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
            <p className="font-black">{t("inactive.title")}</p>
            <p className="mt-1 text-sm leading-6">{t("inactive.description")}</p>
          </div>
        )}

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title={t("summary.learning.title")}
            value={`${latestAssessmentBySubject.size} / ${SUBJECT_AREAS.length}`}
            description={t("summary.learning.description")}
            tone="blue"
          />
          <StatCard
            title={t("summary.memorization.title")}
            value={`${memorizedCount} / ${orderedCatalog.length}`}
            description={
              learningCount > 0
                ? t("summary.memorization.learning", { count: learningCount })
                : t("summary.memorization.description")
            }
            tone="violet"
          />
          <StatCard
            title={t("summary.elifba.title")}
            value={`${completedStageCount} / ${quranStages.length}`}
            description={
              completedStageCount >= quranStages.length && quranStages.length > 0
                ? t("summary.elifba.completed")
                : t("summary.elifba.description")
            }
            tone="emerald"
          />
          <StatCard
            title={t("summary.quran.title")}
            value={readingLevelLabel}
            description={
              readingOverdue
                ? t("summary.quran.followUpNeeded")
                : t("summary.quran.description")
            }
            tone={readingOverdue ? "amber" : "brand"}
          />
        </section>

        <SectionCard
          className="mb-6"
          eyebrow={t("learning.eyebrow")}
          title={t("learning.title")}
          description={
            latestAssessment
              ? t("learning.descriptionWithDate", {
                  date:
                    formatDateTime(latestAssessment.assessed_at, locale) ?? "—",
                })
              : t("learning.description")
          }
          actions={
            <Link
              href={`/ogrenciler/${student.id}/gelisim`}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-black text-sky-700 transition hover:bg-sky-100"
            >
              {t("actions.openLearningHistory")}
            </Link>
          }
        >
          {assessments.length > 0 ? (
            <>
              <div className="mb-4 flex flex-wrap gap-2 text-xs font-black">
                <span className="rounded-full bg-emerald-100 px-3 py-1.5 text-emerald-800">
                  {t("statuses.achieved")}: {achievedCount}
                </span>
                <span className="rounded-full bg-sky-100 px-3 py-1.5 text-sky-800">
                  {t("statuses.developing")}: {developingCount}
                </span>
                <span className="rounded-full bg-amber-100 px-3 py-1.5 text-amber-800">
                  {t("statuses.reviewNeeded")}: {reviewNeededCount}
                </span>
              </div>

              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                {latestSubjectAssessments.map(({ subjectArea, assessment }) => (
                  <article
                    key={subjectArea}
                    className="rounded-2xl border border-slate-200 bg-white p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="text-xs font-black tracking-[0.08em] text-[#264253]">
                        {t(`subjects.${subjectArea}`)}
                      </p>
                      {assessment && (
                        <span
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-black ${assessmentStatusClassName(
                            assessment.status,
                          )}`}
                        >
                          {assessmentStatusLabels[assessment.status]}
                        </span>
                      )}
                    </div>
                    {assessment ? (
                      <>
                        <p className="mt-3 line-clamp-3 text-sm font-semibold leading-6 text-slate-800">
                          {assessment.topic_snapshot}
                        </p>
                        <p className="mt-3 text-xs font-semibold text-slate-500">
                          {t("learning.week", { number: assessment.week_number })}
                        </p>
                      </>
                    ) : (
                      <p className="mt-3 text-sm font-semibold text-slate-400">
                        {t("learning.notAssessed")}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            </>
          ) : (
            <EmptyState
              title={t("learning.empty.title")}
              description={t("learning.empty.description")}
            />
          )}
        </SectionCard>

        <div className="mb-6 grid gap-6 xl:grid-cols-2">
          <SectionCard
            eyebrow={t("memorization.eyebrow")}
            title={t("memorization.title")}
            description={t("memorization.description")}
            actions={
              <Link
                href={`/ogrenciler/${student.id}/ezber-kuran?tab=memorization`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-black text-violet-700 transition hover:bg-violet-100"
              >
                {t("actions.openMemorization")}
              </Link>
            }
          >
            <div className="rounded-2xl border border-violet-100 bg-violet-50 p-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-black tracking-[0.08em] text-violet-700">
                    {t("memorization.completed")}
                  </p>
                  <p className="mt-1 text-3xl font-black text-violet-950">
                    {memorizedCount} / {orderedCatalog.length}
                  </p>
                </div>
                <span className="rounded-full bg-white px-3 py-1.5 text-xs font-black text-violet-800">
                  %{progressPercent(memorizedCount, orderedCatalog.length)}
                </span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-violet-100">
                <div
                  className="h-full rounded-full bg-violet-600"
                  style={{
                    width: `${progressPercent(
                      memorizedCount,
                      orderedCatalog.length,
                    )}%`,
                  }}
                />
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {memorizationCategorySummaries.map((summary) => (
                <div
                  key={summary.category}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                >
                  <p className="text-xs font-black text-slate-500">
                    {t(`memorization.categories.${summary.category}`)}
                  </p>
                  <p className="mt-1 text-lg font-black text-slate-900">
                    {summary.completed} / {summary.total}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-black tracking-[0.08em] text-slate-500">
                {t("memorization.nextTarget")}
              </p>
              <p className="mt-2 font-black text-slate-900">
                {nextMemorizationItem
                  ? locale === "de"
                    ? nextMemorizationItem.title_de
                    : nextMemorizationItem.title_tr
                  : t("memorization.allCompleted")}
              </p>
              {learningCount > 0 && (
                <p className="mt-2 text-xs font-semibold text-slate-500">
                  {t("memorization.learningCount", { count: learningCount })}
                </p>
              )}
            </div>
          </SectionCard>

          <SectionCard
            eyebrow={t("quran.eyebrow")}
            title={t("quran.title")}
            description={t("quran.description")}
            actions={
              <Link
                href={`/ogrenciler/${student.id}/ezber-kuran?tab=quran`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-black text-emerald-700 transition hover:bg-emerald-100"
              >
                {t("actions.openQuranTracking")}
              </Link>
            }
          >
            <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-black tracking-[0.08em] text-emerald-700">
                    {t("quran.elifbaProgress")}
                  </p>
                  <p className="mt-1 text-3xl font-black text-emerald-950">
                    {completedStageCount} / {quranStages.length}
                  </p>
                </div>
                <span className="rounded-full bg-white px-3 py-1.5 text-xs font-black text-emerald-800">
                  %{progressPercent(completedStageCount, quranStages.length)}
                </span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-emerald-100">
                <div
                  className="h-full rounded-full bg-emerald-600"
                  style={{
                    width: `${progressPercent(
                      completedStageCount,
                      quranStages.length,
                    )}%`,
                  }}
                />
              </div>
              <p className="mt-3 text-sm font-semibold text-emerald-950">
                {nextQuranStage
                  ? t("quran.nextStage", {
                      stage:
                        locale === "de"
                          ? nextQuranStage.title_de
                          : nextQuranStage.title_tr,
                    })
                  : t("quran.elifbaCompleted")}
              </p>
            </div>

            <div
              className={`mt-4 rounded-2xl border p-4 ${
                readingOverdue
                  ? "border-amber-200 bg-amber-50"
                  : "border-slate-200 bg-white"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-black tracking-[0.08em] text-slate-500">
                    {t("quran.readingProfile")}
                  </p>
                  <p className="mt-2 text-lg font-black text-slate-950">
                    {readingLevelLabel}
                  </p>
                </div>
                {readingOverdue && (
                  <span className="rounded-full border border-amber-200 bg-white px-3 py-1 text-xs font-black text-amber-800">
                    {t("quran.followUpNeeded")}
                  </span>
                )}
              </div>

              {quranStarted ? (
                <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <dt className="text-xs font-black text-slate-500">
                      {t("quran.position")}
                    </dt>
                    <dd className="mt-1 font-bold text-slate-900">
                      {readingPositionParts.length > 0
                        ? readingPositionParts.join(" · ")
                        : t("quran.positionMissing")}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <dt className="text-xs font-black text-slate-500">
                      {t("quran.lastReading")}
                    </dt>
                    <dd className="mt-1 font-bold text-slate-900">
                      {formatDate(readingProfile?.last_reading_date ?? null, locale) ??
                        t("quran.noReadingDate")}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-3 text-sm font-semibold leading-6 text-slate-600">
                  {t("quran.notStartedDescription")}
                </p>
              )}
            </div>
          </SectionCard>
        </div>

        <p className="text-center text-xs font-semibold text-slate-400">
          {t("privacyNotice")}
        </p>
      </div>
    </main>
  );
}