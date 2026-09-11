import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireStudentEducationOverviewAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import StudentEducationOverviewDashboard from "@/components/education/StudentEducationOverviewDashboard";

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
  if (!value) return null;

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value.slice(0, 10)}T12:00:00`));
}

function formatDateTime(value: string | null, locale: string) {
  if (!value) return null;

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

  const latestSubjectAssessments = SUBJECT_AREAS.map((subjectArea) => {
    const assessment = latestAssessmentBySubject.get(subjectArea) ?? null;

    return {
      subjectArea,
      assessment: assessment
        ? {
            status: assessment.status,
            topicSnapshot: assessment.topic_snapshot,
            weekNumber: assessment.week_number,
          }
        : null,
    };
  });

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
  const nextMemorizationLabel = nextMemorizationItem
    ? locale === "de"
      ? nextMemorizationItem.title_de
      : nextMemorizationItem.title_tr
    : null;
  const nextQuranStageLabel = nextQuranStage
    ? locale === "de"
      ? nextQuranStage.title_de
      : nextQuranStage.title_tr
    : null;

  return (
    <StudentEducationOverviewDashboard
      locale={locale}
      student={{
        id: student.id,
        fullName: studentFullName,
        isActive: student.is_active,
      }}
      enrollment={{
        classId: enrollment?.class_id ?? null,
        className: enrollment?.classes?.name ?? null,
      }}
      isAdmin={isAdmin}
      relatedDataError={relatedDataError}
      learning={{
        assessedSubjectCount: latestAssessmentBySubject.size,
        totalSubjectCount: SUBJECT_AREAS.length,
        latestAssessmentDateLabel: formatDateTime(
          latestAssessment?.assessed_at ?? null,
          locale,
        ),
        achievedCount,
        developingCount,
        reviewNeededCount,
        subjects: latestSubjectAssessments,
      }}
      memorization={{
        memorizedCount,
        totalCount: orderedCatalog.length,
        learningCount,
        nextTarget: nextMemorizationLabel,
        categories: memorizationCategorySummaries,
      }}
      quran={{
        completedStageCount,
        totalStageCount: quranStages.length,
        nextStage: nextQuranStageLabel,
        started: quranStarted,
        readingLevelLabel,
        readingOverdue,
        readingPosition:
          readingPositionParts.length > 0
            ? readingPositionParts.join(" · ")
            : null,
        lastReadingDateLabel: formatDate(
          readingProfile?.last_reading_date ?? null,
          locale,
        ),
      }}
    />
  );
}
