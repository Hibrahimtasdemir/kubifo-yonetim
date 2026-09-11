import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireClassQuranTrackingViewAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import ClassQuranProgressDashboard, {
  type ClassQuranStudentOverview,
} from "@/components/education/ClassQuranProgressDashboard";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const MEMORIZATION_CATEGORIES = [
  "general_dua",
  "prayer_dua",
  "quran_memorization",
] as const;

const FILTERS = ["all", "elifba", "quran", "learning", "overdue"] as const;

type MemorizationCategory = (typeof MEMORIZATION_CATEGORIES)[number];
type ReadingLevel =
  | "letter_by_letter"
  | "syllabic"
  | "slow_accurate"
  | "fluent"
  | "basic_tajweed"
  | "fluent_tajweed";
type OverviewFilter = (typeof FILTERS)[number];

type ClassRow = {
  id: string;
  name: string;
  academic_year: string;
  is_active: boolean;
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

type CatalogItemRow = {
  id: string;
  category: MemorizationCategory;
  title_tr: string;
  title_de: string;
  sort_order: number;
};

type MemorizationProgressRow = {
  student_id: string;
  memorization_item_id: string;
  status: "learning" | "memorized";
};

type QuranStageRow = {
  id: string;
  sort_order: number;
};

type QuranStageProgressRow = {
  student_id: string;
  quran_learning_stage_id: string;
  status: "completed";
};

type ReadingProfileRow = {
  student_id: string;
  quran_started_at: string | null;
  current_juz: number | null;
  current_page: number | null;
  current_surah: string | null;
  last_reading_date: string | null;
  reading_level: ReadingLevel | null;
};

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ filter?: string }>;
};

function isOverviewFilter(value: string | undefined): value is OverviewFilter {
  return FILTERS.includes(value as OverviewFilter);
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

export default async function ClassQuranProgressOverviewPage({
  params,
  searchParams,
}: Props) {
  const [{ id }, query, locale] = await Promise.all([
    params,
    searchParams,
    getLocale(),
  ]);

  if (!UUID_PATTERN.test(id)) {
    notFound();
  }

  await requireClassQuranTrackingViewAccess(id);

  const activeFilter: OverviewFilter = isOverviewFilter(query.filter)
    ? query.filter
    : "all";

  const [classResponse, enrollmentsResponse, catalogResponse, stagesResponse] =
    await Promise.all([
      supabaseAdmin
        .from("classes")
        .select("id, name, academic_year, is_active")
        .eq("id", id)
        .eq("is_active", true)
        .maybeSingle(),
      supabaseAdmin
        .from("enrollments")
        .select("id, student_id")
        .eq("class_id", id)
        .eq("is_active", true),
      supabaseAdmin
        .from("memorization_catalog_items")
        .select("id, category, title_tr, title_de, sort_order")
        .eq("is_active", true)
        .order("category")
        .order("sort_order"),
      supabaseAdmin
        .from("quran_learning_stages")
        .select("id, sort_order")
        .eq("is_active", true)
        .order("sort_order"),
    ]);

  if (classResponse.error || !classResponse.data) {
    notFound();
  }

  const classRoom = classResponse.data as ClassRow;
  const enrollments = (enrollmentsResponse.data ?? []) as EnrollmentRow[];
  const studentIds = Array.from(
    new Set(enrollments.map((enrollment) => enrollment.student_id)),
  );
  const catalogItems = (catalogResponse.data ?? []) as CatalogItemRow[];
  const stages = (stagesResponse.data ?? []) as QuranStageRow[];

  let students: StudentRow[] = [];
  let memorizationProgress: MemorizationProgressRow[] = [];
  let stageProgress: QuranStageProgressRow[] = [];
  let readingProfiles: ReadingProfileRow[] = [];
  let relatedDataError = Boolean(
    enrollmentsResponse.error || catalogResponse.error || stagesResponse.error,
  );

  if (studentIds.length > 0) {
    const catalogIds = catalogItems.map((item) => item.id);
    const stageIds = stages.map((stage) => stage.id);

    const [studentsResponse, readingProfilesResponse] = await Promise.all([
      supabaseAdmin
        .from("students")
        .select("id, first_name, last_name, is_active")
        .in("id", studentIds)
        .eq("is_active", true)
        .order("last_name")
        .order("first_name"),
      supabaseAdmin
        .from("student_quran_reading_profiles")
        .select(
          "student_id, quran_started_at, current_juz, current_page, current_surah, last_reading_date, reading_level",
        )
        .in("student_id", studentIds),
    ]);

    if (studentsResponse.error) {
      relatedDataError = true;
      console.error("[Sınıf Kur’an özeti öğrencileri alınamadı]", {
        message: studentsResponse.error.message,
        code: studentsResponse.error.code,
      });
    } else {
      students = (studentsResponse.data ?? []) as StudentRow[];
    }

    if (readingProfilesResponse.error) {
      relatedDataError = true;
      console.error("[Sınıf Kur’an okuma profilleri alınamadı]", {
        message: readingProfilesResponse.error.message,
        code: readingProfilesResponse.error.code,
      });
    } else {
      readingProfiles =
        (readingProfilesResponse.data ?? []) as ReadingProfileRow[];
    }

    if (catalogIds.length > 0) {
      const progressResponse = await supabaseAdmin
        .from("student_memorization_progress")
        .select("student_id, memorization_item_id, status")
        .in("student_id", studentIds)
        .in("memorization_item_id", catalogIds);

      if (progressResponse.error) {
        relatedDataError = true;
        console.error("[Sınıf ezber ilerlemeleri alınamadı]", {
          message: progressResponse.error.message,
          code: progressResponse.error.code,
        });
      } else {
        memorizationProgress =
          (progressResponse.data ?? []) as MemorizationProgressRow[];
      }
    }

    if (stageIds.length > 0) {
      const stageProgressResponse = await supabaseAdmin
        .from("student_quran_stage_progress")
        .select("student_id, quran_learning_stage_id, status")
        .in("student_id", studentIds)
        .in("quran_learning_stage_id", stageIds)
        .eq("status", "completed");

      if (stageProgressResponse.error) {
        relatedDataError = true;
        console.error("[Sınıf Elif-Bâ ilerlemeleri alınamadı]", {
          message: stageProgressResponse.error.message,
          code: stageProgressResponse.error.code,
        });
      } else {
        stageProgress =
          (stageProgressResponse.data ?? []) as QuranStageProgressRow[];
      }
    }
  }

  if (relatedDataError) {
    console.error("[Sınıf Ezber & Kur’an özeti veri hatası]", {
      enrollmentsError: enrollmentsResponse.error,
      catalogError: catalogResponse.error,
      stagesError: stagesResponse.error,
    });
  }

  const categoryOrder = new Map(
    MEMORIZATION_CATEGORIES.map((category, index) => [category, index]),
  );
  const orderedCatalog = [...catalogItems].sort(
    (left, right) =>
      (categoryOrder.get(left.category) ?? 99) -
        (categoryOrder.get(right.category) ?? 99) ||
      left.sort_order - right.sort_order,
  );

  const progressByStudent = new Map<
    string,
    Map<string, "learning" | "memorized">
  >();

  for (const progress of memorizationProgress) {
    const studentProgress = progressByStudent.get(progress.student_id) ?? new Map();
    studentProgress.set(progress.memorization_item_id, progress.status);
    progressByStudent.set(progress.student_id, studentProgress);
  }

  const completedStagesByStudent = new Map<string, Set<string>>();

  for (const progress of stageProgress) {
    const completedStages =
      completedStagesByStudent.get(progress.student_id) ?? new Set();
    completedStages.add(progress.quran_learning_stage_id);
    completedStagesByStudent.set(progress.student_id, completedStages);
  }

  const readingProfileByStudent = new Map(
    readingProfiles.map((profile) => [profile.student_id, profile]),
  );

  const overdueCutoff = getBerlinDateString(-30);
  const totalMemorizationCount = orderedCatalog.length;
  const totalElifbaStageCount = stages.length;

  const overviewRows: ClassQuranStudentOverview[] = students.map((student) => {
    const studentProgress = progressByStudent.get(student.id) ?? new Map();
    const memorizedCount = orderedCatalog.filter(
      (item) => studentProgress.get(item.id) === "memorized",
    ).length;
    const learningCount = orderedCatalog.filter(
      (item) => studentProgress.get(item.id) === "learning",
    ).length;
    const nextItem = orderedCatalog.find(
      (item) => studentProgress.get(item.id) !== "memorized",
    );
    const completedStages = completedStagesByStudent.get(student.id) ?? new Set();
    const profile = readingProfileByStudent.get(student.id) ?? null;
    const quranStarted = Boolean(profile?.quran_started_at);
    const readingOverdue = Boolean(
      quranStarted &&
        (!profile?.last_reading_date || profile.last_reading_date < overdueCutoff),
    );

    return {
      student: {
        id: student.id,
        first_name: student.first_name,
        last_name: student.last_name,
      },
      memorizedCount,
      learningCount,
      nextTarget: nextItem
        ? locale === "de"
          ? nextItem.title_de
          : nextItem.title_tr
        : null,
      elifbaCompletedCount: completedStages.size,
      quranStarted,
      readingLevel: profile?.reading_level ?? null,
      currentJuz: profile?.current_juz ?? null,
      currentPage: profile?.current_page ?? null,
      currentSurah: profile?.current_surah ?? null,
      lastReadingDate: profile?.last_reading_date ?? null,
      readingOverdue,
    };
  });

  const filteredRows = overviewRows.filter((row) => {
    if (activeFilter === "elifba") {
      return !row.quranStarted;
    }

    if (activeFilter === "quran") {
      return row.quranStarted;
    }

    if (activeFilter === "learning") {
      return row.learningCount > 0;
    }

    if (activeFilter === "overdue") {
      return row.readingOverdue;
    }

    return true;
  });

  const elifbaCompletedStudentCount = overviewRows.filter(
    (row) =>
      totalElifbaStageCount > 0 &&
      row.elifbaCompletedCount >= totalElifbaStageCount,
  ).length;
  const quranStartedStudentCount = overviewRows.filter(
    (row) => row.quranStarted,
  ).length;
  const averageMemorized =
    overviewRows.length > 0
      ? overviewRows.reduce((total, row) => total + row.memorizedCount, 0) /
        overviewRows.length
      : 0;
  const averageMemorizedLabel = new Intl.NumberFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    { maximumFractionDigits: 1 },
  ).format(averageMemorized);

  return (
    <ClassQuranProgressDashboard
      locale={locale === "de" ? "de" : "tr"}
      classRoom={{
        id: classRoom.id,
        name: classRoom.name,
        academicYear: classRoom.academic_year,
      }}
      activeFilter={activeFilter}
      relatedDataError={relatedDataError}
      overviewRows={overviewRows}
      filteredRows={filteredRows}
      totalMemorizationCount={totalMemorizationCount}
      totalElifbaStageCount={totalElifbaStageCount}
      elifbaCompletedStudentCount={elifbaCompletedStudentCount}
      quranStartedStudentCount={quranStartedStudentCount}
      averageMemorizedLabel={averageMemorizedLabel}
    />
  );
}
