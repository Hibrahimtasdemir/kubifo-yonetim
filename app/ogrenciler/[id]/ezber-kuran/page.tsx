import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import {
  hasPermission,
  requireStudentQuranTrackingViewAccess,
} from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import StudentQuranTrackingWorkspace from "@/components/quran/StudentQuranTrackingWorkspace";
import type { MemorizationTrackerItem } from "@/components/quran/StudentMemorizationTracker";
import type {
  QuranReadingLog,
  QuranReadingProfile,
  QuranStageTrackerItem,
} from "@/components/quran/StudentQuranLearningTracker";
import type { TajweedTrackerSection } from "@/components/quran/StudentTajweedTracker";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const MEMORIZATION_CATEGORIES = [
  "general_dua",
  "prayer_dua",
  "quran_memorization",
] as const;

type MemorizationCategory = (typeof MEMORIZATION_CATEGORIES)[number];
type MemorizationStatus = "learning" | "memorized";
type StageGroup =
  | "letters"
  | "vowels"
  | "reading_signs"
  | "advanced_elifba"
  | "quran_transition";
type ReadingLevel =
  | "letter_by_letter"
  | "syllabic"
  | "slow_accurate"
  | "fluent"
  | "basic_tajweed"
  | "fluent_tajweed";
type TajweedStatus = "learning" | "completed";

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
  source_reference: string | null;
  difficulty_level: number;
  sort_order: number;
};

type ProgressRow = {
  memorization_item_id: string;
  status: MemorizationStatus;
  started_at: string | null;
  memorized_at: string | null;
  last_reviewed_at: string | null;
  teacher_note: string | null;
  assessed_by_user_id: string | null;
  assessed_at: string;
};

type StageRow = {
  id: string;
  stage_group: StageGroup;
  title_tr: string;
  title_de: string;
  sort_order: number;
};

type StageProgressRow = {
  quran_learning_stage_id: string;
  status: string;
  started_at: string | null;
  completed_at: string | null;
  last_reviewed_at: string | null;
  teacher_note: string | null;
  assessed_by_user_id: string | null;
  assessed_at: string;
};

type TajweedSectionRow = {
  id: string;
  title_tr: string;
  title_de: string;
  sort_order: number;
};

type TajweedTopicRow = {
  id: string;
  section_id: string;
  title_tr: string;
  title_de: string;
  source_page_start: number;
  source_page_end: number;
  difficulty_level: number;
  sort_order: number;
};

type TajweedProgressRow = {
  tajweed_topic_id: string;
  status: TajweedStatus;
  started_at: string | null;
  completed_at: string | null;
  last_reviewed_at: string | null;
  teacher_note: string | null;
  assessed_by_user_id: string | null;
  assessed_at: string;
};

type TajweedTopicContentRow = {
  tajweed_topic_id: string;
  short_description: string;
  explanation: string;
  rule_letters: string | null;
  example_arabic: string | null;
  example_transliteration: string | null;
  example_explanation: string | null;
  teaching_tip: string | null;
  visual_key: string | null;
};

type ReadingProfileRow = {
  quran_started_at: string | null;
  current_juz: number | null;
  current_page: number | null;
  current_surah: string | null;
  last_reading_date: string | null;
  reading_level: ReadingLevel | null;
  teacher_note: string | null;
  assessed_by_user_id: string | null;
  assessed_at: string | null;
};

type ReadingLogRow = {
  id: string;
  lesson_date: string;
  class_name_snapshot: string | null;
  juz_number: number | null;
  page_number: number | null;
  surah_name: string | null;
  reading_level: ReadingLevel;
  teacher_note: string | null;
  assessed_by_user_id: string | null;
};

type UserProfileRow = { id: string; full_name: string | null };
type EnrollmentRow = {
  class_id: string | null;
  classes: { name: string } | null;
};

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    tab?: string;
    success?: string;
    error?: string;
  }>;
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

export default async function StudentMemorizationPage({
  params,
  searchParams,
}: Props) {
  const [{ id }, query, locale, t] = await Promise.all([
    params,
    searchParams,
    getLocale(),
    getTranslations("StudentMemorizationTracking"),
  ]);

  if (!UUID_PATTERN.test(id)) notFound();

  const currentUser = await requireStudentQuranTrackingViewAccess(id);
  const activeTab =
    query.tab === "quran"
      ? "quran"
      : query.tab === "tajweed"
        ? "tajweed"
        : "memorization";

  const [
    studentResponse,
    catalogResponse,
    progressResponse,
    enrollmentResponse,
    stagesResponse,
    stageProgressResponse,
    tajweedSectionsResponse,
    tajweedTopicsResponse,
    tajweedProgressResponse,
    tajweedContentResponse,
    readingProfileResponse,
    readingLogsResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name, is_active")
      .eq("id", id)
      .maybeSingle(),
    supabaseAdmin
      .from("memorization_catalog_items")
      .select(
        "id, category, title_tr, title_de, source_reference, difficulty_level, sort_order",
      )
      .eq("is_active", true)
      .order("category")
      .order("sort_order"),
    supabaseAdmin
      .from("student_memorization_progress")
      .select(
        "memorization_item_id, status, started_at, memorized_at, last_reviewed_at, teacher_note, assessed_by_user_id, assessed_at",
      )
      .eq("student_id", id),
    supabaseAdmin
      .from("enrollments")
      .select("class_id, classes(name)")
      .eq("student_id", id)
      .eq("is_active", true)
      .order("start_date", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabaseAdmin
      .from("quran_learning_stages")
      .select("id, stage_group, title_tr, title_de, sort_order")
      .eq("is_active", true)
      .order("sort_order"),
    supabaseAdmin
      .from("student_quran_stage_progress")
      .select(
        "quran_learning_stage_id, status, started_at, completed_at, last_reviewed_at, teacher_note, assessed_by_user_id, assessed_at",
      )
      .eq("student_id", id),
    supabaseAdmin
      .from("tajweed_sections")
      .select("id, title_tr, title_de, sort_order")
      .eq("is_active", true)
      .order("sort_order"),
    supabaseAdmin
      .from("tajweed_topics")
      .select(
        "id, section_id, title_tr, title_de, source_page_start, source_page_end, difficulty_level, sort_order",
      )
      .eq("is_active", true)
      .order("sort_order"),
    supabaseAdmin
      .from("student_tajweed_progress")
      .select(
        "tajweed_topic_id, status, started_at, completed_at, last_reviewed_at, teacher_note, assessed_by_user_id, assessed_at",
      )
      .eq("student_id", id),
    supabaseAdmin
      .from("tajweed_topic_content")
      .select(
        "tajweed_topic_id, short_description, explanation, rule_letters, example_arabic, example_transliteration, example_explanation, teaching_tip, visual_key",
      )
      .eq("locale", locale === "de" ? "de" : "tr")
      .eq("is_active", true),
    supabaseAdmin
      .from("student_quran_reading_profiles")
      .select(
        "quran_started_at, current_juz, current_page, current_surah, last_reading_date, reading_level, teacher_note, assessed_by_user_id, assessed_at",
      )
      .eq("student_id", id)
      .maybeSingle(),
    supabaseAdmin
      .from("student_quran_reading_logs")
      .select(
        "id, lesson_date, class_name_snapshot, juz_number, page_number, surah_name, reading_level, teacher_note, assessed_by_user_id",
      )
      .eq("student_id", id)
      .order("lesson_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  if (studentResponse.error || !studentResponse.data) notFound();

  const student = studentResponse.data as StudentRow;
  const enrollment = enrollmentResponse.data as unknown as EnrollmentRow | null;
  const catalogItems = (catalogResponse.data ?? []) as CatalogItemRow[];
  const progressRows = (progressResponse.data ?? []) as ProgressRow[];
  const stages = (stagesResponse.data ?? []) as StageRow[];
  const stageProgressRows =
    (stageProgressResponse.data ?? []) as StageProgressRow[];
  const tajweedSectionRows =
    (tajweedSectionsResponse.data ?? []) as TajweedSectionRow[];
  const tajweedTopicRows =
    (tajweedTopicsResponse.data ?? []) as TajweedTopicRow[];
  const tajweedProgressRows =
    (tajweedProgressResponse.data ?? []) as TajweedProgressRow[];
  const tajweedContentRows =
    (tajweedContentResponse.data ?? []) as TajweedTopicContentRow[];
  const readingProfileRow =
    readingProfileResponse.data as ReadingProfileRow | null;
  const readingLogsRows = (readingLogsResponse.data ?? []) as ReadingLogRow[];

  const evaluatorIds = Array.from(
    new Set(
      [
        ...progressRows.map((row) => row.assessed_by_user_id),
        ...stageProgressRows.map((row) => row.assessed_by_user_id),
        ...tajweedProgressRows.map((row) => row.assessed_by_user_id),
        readingProfileRow?.assessed_by_user_id ?? null,
        ...readingLogsRows.map((row) => row.assessed_by_user_id),
      ].filter((value): value is string => Boolean(value)),
    ),
  );

  let evaluatorProfiles: UserProfileRow[] = [];
  if (evaluatorIds.length > 0) {
    const response = await supabaseAdmin
      .from("user_profiles")
      .select("id, full_name")
      .in("id", evaluatorIds);
    if (!response.error) {
      evaluatorProfiles = (response.data ?? []) as UserProfileRow[];
    }
  }

  const evaluatorNameById = new Map(
    evaluatorProfiles.map((profile) => [
      profile.id,
      profile.full_name?.trim() || t("fallbacks.formerUser"),
    ]),
  );

  const progressByItemId = new Map(
    progressRows.map((row) => [row.memorization_item_id, row]),
  );
  const categoryOrder = new Map(
    MEMORIZATION_CATEGORIES.map((category, index) => [category, index]),
  );
  const trackerItems: MemorizationTrackerItem[] = catalogItems
    .sort(
      (a, b) =>
        (categoryOrder.get(a.category) ?? 99) -
          (categoryOrder.get(b.category) ?? 99) || a.sort_order - b.sort_order,
    )
    .map((item) => {
      const progress = progressByItemId.get(item.id);
      return {
        id: item.id,
        category: item.category,
        title: locale === "de" ? item.title_de : item.title_tr,
        sourceReference: item.source_reference,
        difficultyLevel: item.difficulty_level,
        progress: {
          status:
            progress?.status === "memorized"
              ? "memorized"
              : progress?.status
                ? "learning"
                : "",
          teacherNote: progress?.teacher_note ?? "",
          startedAtLabel: formatDate(progress?.started_at ?? null, locale),
          memorizedAtLabel: formatDate(progress?.memorized_at ?? null, locale),
          lastReviewedAtLabel: formatDate(
            progress?.last_reviewed_at ?? null,
            locale,
          ),
          assessedByName: progress?.assessed_by_user_id
            ? evaluatorNameById.get(progress.assessed_by_user_id) ??
              t("fallbacks.formerUser")
            : null,
          assessedAtLabel: formatDateTime(progress?.assessed_at ?? null, locale),
        },
      };
    });

  const stageProgressById = new Map(
    stageProgressRows.map((row) => [row.quran_learning_stage_id, row]),
  );
  const quranStageItems: QuranStageTrackerItem[] = stages.map((stage) => {
    const progress = stageProgressById.get(stage.id);
    return {
      id: stage.id,
      group: stage.stage_group,
      title: locale === "de" ? stage.title_de : stage.title_tr,
      sortOrder: stage.sort_order,
      progress: {
        status: progress?.status === "completed" ? "completed" : "",
        teacherNote: progress?.teacher_note ?? "",
        startedAtLabel: formatDate(progress?.started_at ?? null, locale),
        completedAtLabel: formatDate(progress?.completed_at ?? null, locale),
        lastReviewedAtLabel: formatDate(
          progress?.last_reviewed_at ?? null,
          locale,
        ),
        assessedByName: progress?.assessed_by_user_id
          ? evaluatorNameById.get(progress.assessed_by_user_id) ??
            t("fallbacks.formerUser")
          : null,
        assessedAtLabel: formatDateTime(progress?.assessed_at ?? null, locale),
      },
    };
  });

  const tajweedContentByTopicId = new Map(
    tajweedContentRows.map((row) => [row.tajweed_topic_id, row]),
  );
  const tajweedProgressByTopicId = new Map(
    tajweedProgressRows.map((row) => [row.tajweed_topic_id, row]),
  );
  const tajweedSections: TajweedTrackerSection[] = tajweedSectionRows
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((section) => ({
      id: section.id,
      title: locale === "de" ? section.title_de : section.title_tr,
      sortOrder: section.sort_order,
      topics: tajweedTopicRows
        .filter((topic) => topic.section_id === section.id)
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((topic) => {
          const progress = tajweedProgressByTopicId.get(topic.id);
          const learningContent = tajweedContentByTopicId.get(topic.id);
          return {
            id: topic.id,
            title: locale === "de" ? topic.title_de : topic.title_tr,
            sourcePageStart: topic.source_page_start,
            sourcePageEnd: topic.source_page_end,
            difficultyLevel: topic.difficulty_level,
            sortOrder: topic.sort_order,
            content: learningContent
              ? {
                  shortDescription: learningContent.short_description,
                  explanation: learningContent.explanation,
                  ruleLetters: learningContent.rule_letters,
                  exampleArabic: learningContent.example_arabic,
                  exampleTransliteration:
                    learningContent.example_transliteration,
                  exampleExplanation: learningContent.example_explanation,
                  teachingTip: learningContent.teaching_tip,
                  visualKey: learningContent.visual_key,
                }
              : null,
            progress: {
              status:
                progress?.status === "completed"
                  ? "completed"
                  : progress?.status === "learning"
                    ? "learning"
                    : "",
              teacherNote: progress?.teacher_note ?? "",
              startedAtLabel: formatDate(progress?.started_at ?? null, locale),
              completedAtLabel: formatDate(
                progress?.completed_at ?? null,
                locale,
              ),
              lastReviewedAtLabel: formatDate(
                progress?.last_reviewed_at ?? null,
                locale,
              ),
              assessedByName: progress?.assessed_by_user_id
                ? evaluatorNameById.get(progress.assessed_by_user_id) ??
                  t("fallbacks.formerUser")
                : null,
              assessedAtLabel: formatDateTime(
                progress?.assessed_at ?? null,
                locale,
              ),
            },
          };
        }),
    }));

  const tajweedTopicCount = tajweedSections.reduce(
    (total, section) => total + section.topics.length,
    0,
  );

  const readingProfile: QuranReadingProfile = {
    quranStartedAt: readingProfileRow?.quran_started_at ?? "",
    currentJuz: readingProfileRow?.current_juz?.toString() ?? "",
    currentPage: readingProfileRow?.current_page?.toString() ?? "",
    currentSurah: readingProfileRow?.current_surah ?? "",
    lastReadingDate: readingProfileRow?.last_reading_date ?? "",
    readingLevel: readingProfileRow?.reading_level ?? "",
    teacherNote: readingProfileRow?.teacher_note ?? "",
    assessedByName: readingProfileRow?.assessed_by_user_id
      ? evaluatorNameById.get(readingProfileRow.assessed_by_user_id) ??
        t("fallbacks.formerUser")
      : null,
    assessedAtLabel: formatDateTime(readingProfileRow?.assessed_at ?? null, locale),
  };

  const readingLogs: QuranReadingLog[] = readingLogsRows.map((log) => ({
    id: log.id,
    lessonDateLabel: formatDate(log.lesson_date, locale) ?? log.lesson_date,
    className: log.class_name_snapshot,
    juzNumber: log.juz_number,
    pageNumber: log.page_number,
    surahName: log.surah_name,
    readingLevel: log.reading_level,
    teacherNote: log.teacher_note,
    assessedByName: log.assessed_by_user_id
      ? evaluatorNameById.get(log.assessed_by_user_id) ?? t("fallbacks.formerUser")
      : t("fallbacks.formerUser"),
  }));

  const canManage =
    student.is_active &&
    (hasPermission(currentUser.role, "education.quranTracking.manageAll") ||
      hasPermission(currentUser.role, "education.quranTracking.manageAssigned"));
  const isAdmin = currentUser.role === "admin";
  const studentFullName = `${student.first_name} ${student.last_name}`.trim();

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
    "stages-saved": {
      title: t("toast.stagesSaved.title"),
      description: t("toast.stagesSaved.description"),
    },
    "no-stage-changes": {
      title: t("toast.noStageChanges.title"),
      description: t("toast.noStageChanges.description"),
    },
    "reading-profile-saved": {
      title: t("toast.readingProfileSaved.title"),
      description: t("toast.readingProfileSaved.description"),
    },
    "reading-log-saved": {
      title: t("toast.readingLogSaved.title"),
      description: t("toast.readingLogSaved.description"),
    },
    "no-reading-changes": {
      title: t("toast.noReadingChanges.title"),
      description: t("toast.noReadingChanges.description"),
    },
    "tajweed-saved": {
      title: t("toast.tajweedSaved.title"),
      description: t("toast.tajweedSaved.description"),
    },
    "no-tajweed-changes": {
      title: t("toast.noTajweedChanges.title"),
      description: t("toast.noTajweedChanges.description"),
    },
  };
  const successMessage = query.success
    ? successMessages[query.success] ?? null
    : null;

  const errorCodes = [
    "invalidPayload",
    "studentNotFound",
    "inactiveStudent",
    "catalogLoadFailed",
    "progressLoadFailed",
    "invalidCatalogItem",
    "saveFailed",
    "clearFailed",
    "invalidStagePayload",
    "stageCatalogLoadFailed",
    "stageProgressLoadFailed",
    "invalidStageItem",
    "stageSaveFailed",
    "stageClearFailed",
    "invalidReadingPayload",
    "readingLogFieldsRequired",
    "readingProfileLoadFailed",
    "readingProfileSaveFailed",
    "readingLogSaveFailed",
    "invalidTajweedPayload",
    "tajweedCatalogLoadFailed",
    "tajweedProgressLoadFailed",
    "invalidTajweedItem",
    "tajweedSaveFailed",
    "tajweedClearFailed",
  ] as const;
  const codeMap = new Map(
    errorCodes.map((key) => [
      key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`),
      t(`errors.codes.${key}`),
    ]),
  );
  const errorMessage = query.error ? codeMap.get(query.error) ?? null : null;
  const databaseError = Boolean(
    catalogResponse.error ||
      progressResponse.error ||
      stagesResponse.error ||
      stageProgressResponse.error ||
      tajweedSectionsResponse.error ||
      tajweedTopicsResponse.error ||
      tajweedProgressResponse.error ||
      tajweedContentResponse.error ||
      readingProfileResponse.error ||
      readingLogsResponse.error,
  );

  return (
    <StudentQuranTrackingWorkspace
      locale={locale}
      activeTab={activeTab}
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
      canManage={canManage}
      successKey={query.success ?? null}
      successMessage={successMessage}
      errorMessage={errorMessage}
      databaseError={databaseError}
      trackerItems={trackerItems}
      quranStageItems={quranStageItems}
      readingProfile={readingProfile}
      readingLogs={readingLogs}
      tajweedSections={tajweedSections}
      tajweedTopicCount={tajweedTopicCount}
    />
  );
}
