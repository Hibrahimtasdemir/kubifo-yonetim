import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireClassQuranTrackingViewAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";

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

type StudentOverview = {
  student: StudentRow;
  memorizedCount: number;
  learningCount: number;
  nextTarget: string | null;
  elifbaCompletedCount: number;
  quranStarted: boolean;
  readingLevel: ReadingLevel | null;
  currentJuz: number | null;
  currentPage: number | null;
  currentSurah: string | null;
  lastReadingDate: string | null;
  readingOverdue: boolean;
};

function isOverviewFilter(value: string | undefined): value is OverviewFilter {
  return FILTERS.includes(value as OverviewFilter);
}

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

function readingLevelTone(level: ReadingLevel | null) {
  if (level === "fluent_tajweed" || level === "basic_tajweed") {
    return "border-emerald-200 bg-emerald-50 text-emerald-800";
  }

  if (level === "fluent" || level === "slow_accurate") {
    return "border-sky-200 bg-sky-50 text-sky-800";
  }

  return "border-slate-200 bg-slate-50 text-slate-700";
}

export default async function ClassQuranProgressOverviewPage({
  params,
  searchParams,
}: Props) {
  const [{ id }, query, locale, t] = await Promise.all([
    params,
    searchParams,
    getLocale(),
    getTranslations("ClassQuranProgressOverview"),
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

  const progressByStudent = new Map<string, Map<string, "learning" | "memorized">>();
  for (const progress of memorizationProgress) {
    const studentProgress = progressByStudent.get(progress.student_id) ?? new Map();
    studentProgress.set(progress.memorization_item_id, progress.status);
    progressByStudent.set(progress.student_id, studentProgress);
  }

  const completedStagesByStudent = new Map<string, Set<string>>();
  for (const progress of stageProgress) {
    const completedStages = completedStagesByStudent.get(progress.student_id) ?? new Set();
    completedStages.add(progress.quran_learning_stage_id);
    completedStagesByStudent.set(progress.student_id, completedStages);
  }

  const readingProfileByStudent = new Map(
    readingProfiles.map((profile) => [profile.student_id, profile]),
  );

  const overdueCutoff = getBerlinDateString(-30);
  const totalMemorizationCount = orderedCatalog.length;
  const totalElifbaStageCount = stages.length;

  const overviewRows: StudentOverview[] = students.map((student) => {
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
      student,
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

  const readingLevelLabels: Record<ReadingLevel, string> = {
    letter_by_letter: t("readingLevels.letterByLetter"),
    syllabic: t("readingLevels.syllabic"),
    slow_accurate: t("readingLevels.slowAccurate"),
    fluent: t("readingLevels.fluent"),
    basic_tajweed: t("readingLevels.basicTajweed"),
    fluent_tajweed: t("readingLevels.fluentTajweed"),
  };

  function readingSummary(row: StudentOverview) {
    if (!row.quranStarted) {
      return t("table.elifbaInProgress");
    }

    if (row.readingLevel) {
      return readingLevelLabels[row.readingLevel];
    }

    return t("table.quranStarted");
  }

  function readingPosition(row: StudentOverview) {
    const parts: string[] = [];

    if (row.currentJuz) {
      parts.push(t("table.juz", { value: row.currentJuz }));
    }

    if (row.currentPage) {
      parts.push(t("table.page", { value: row.currentPage }));
    }

    if (row.currentSurah) {
      parts.push(row.currentSurah);
    }

    return parts.length > 0 ? parts.join(" · ") : t("table.positionMissing");
  }

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8 lg:p-10">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow={t("header.eyebrow")}
          title={t("header.title", { className: classRoom.name })}
          description={t("header.description", {
            academicYear: classRoom.academic_year,
          })}
          actions={
            <div className="flex flex-col gap-2 sm:flex-row">
              <Link
                href={`/siniflar/${classRoom.id}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-black text-emerald-700 transition hover:bg-emerald-100"
              >
                {t("actions.backToClass")}
              </Link>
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

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title={t("summary.activeStudents.title")}
            value={String(overviewRows.length)}
            description={t("summary.activeStudents.description")}
            tone="brand"
          />
          <StatCard
            title={t("summary.elifbaCompleted.title")}
            value={String(elifbaCompletedStudentCount)}
            description={t("summary.elifbaCompleted.description", {
              total: totalElifbaStageCount,
            })}
            tone="emerald"
          />
          <StatCard
            title={t("summary.quranStarted.title")}
            value={String(quranStartedStudentCount)}
            description={t("summary.quranStarted.description")}
            tone="blue"
          />
          <StatCard
            title={t("summary.memorizationAverage.title")}
            value={`${averageMemorizedLabel} / ${totalMemorizationCount}`}
            description={t("summary.memorizationAverage.description")}
            tone="violet"
          />
        </section>

        <SectionCard
          className="mb-6"
          eyebrow={t("filters.eyebrow")}
          title={t("filters.title")}
          description={t("filters.description")}
        >
          <div className="flex flex-wrap gap-2">
            {FILTERS.map((filter) => (
              <Link
                key={filter}
                href={
                  filter === "all"
                    ? `/siniflar/${classRoom.id}/ezber-kuran`
                    : `/siniflar/${classRoom.id}/ezber-kuran?filter=${filter}`
                }
                className={`inline-flex min-h-10 items-center justify-center rounded-xl border px-4 py-2 text-sm font-black transition ${
                  activeFilter === filter
                    ? "border-[#264253] bg-[#264253] text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {t(`filters.options.${filter}`)}
              </Link>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          eyebrow={t("students.eyebrow")}
          title={t("students.title")}
          description={t("students.description", {
            shown: filteredRows.length,
            total: overviewRows.length,
          })}
        >
          {filteredRows.length > 0 ? (
            <>
              <div className="grid gap-4 lg:hidden">
                {filteredRows.map((row) => {
                  const memorizationPercent = progressPercent(
                    row.memorizedCount,
                    totalMemorizationCount,
                  );
                  const elifbaPercent = progressPercent(
                    row.elifbaCompletedCount,
                    totalElifbaStageCount,
                  );

                  return (
                    <article
                      key={row.student.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <Link
                            href={`/ogrenciler/${row.student.id}/egitim-ozeti`}
                            className="break-words text-lg font-black text-slate-950 transition hover:text-[#264253] hover:underline"
                          >
                            {row.student.first_name} {row.student.last_name}
                          </Link>
                          <p className="mt-1 text-sm font-semibold text-slate-500">
                            {row.nextTarget
                              ? t("table.nextTargetValue", {
                                  target: row.nextTarget,
                                })
                              : t("table.memorizationCompleted")}
                          </p>
                        </div>

                        {row.readingOverdue && (
                          <span className="inline-flex w-fit rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-black text-amber-800">
                            {t("table.followUpNeeded")}
                          </span>
                        )}
                      </div>

                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <div className="rounded-xl border border-violet-100 bg-violet-50 p-3">
                          <p className="text-xs font-black tracking-[0.08em] text-violet-700">
                            {t("table.memorization")}
                          </p>
                          <p className="mt-1 text-xl font-black text-violet-950">
                            {row.memorizedCount} / {totalMemorizationCount}
                          </p>
                          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-violet-100">
                            <div
                              className="h-full rounded-full bg-violet-600"
                              style={{ width: `${memorizationPercent}%` }}
                            />
                          </div>
                        </div>

                        <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3">
                          <p className="text-xs font-black tracking-[0.08em] text-emerald-700">
                            {t("table.elifba")}
                          </p>
                          <p className="mt-1 text-xl font-black text-emerald-950">
                            {row.elifbaCompletedCount} / {totalElifbaStageCount}
                          </p>
                          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-emerald-100">
                            <div
                              className="h-full rounded-full bg-emerald-600"
                              style={{ width: `${elifbaPercent}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-black tracking-[0.08em] text-slate-500">
                              {t("table.quran")}
                            </p>
                            <p className="mt-1 font-black text-slate-900">
                              {readingSummary(row)}
                            </p>
                          </div>

                          {row.quranStarted && (
                            <span
                              className={`rounded-full border px-3 py-1 text-xs font-black ${readingLevelTone(
                                row.readingLevel,
                              )}`}
                            >
                              {readingPosition(row)}
                            </span>
                          )}
                        </div>

                        <p className="mt-2 text-xs font-semibold text-slate-500">
                          {row.lastReadingDate
                            ? t("table.lastReadingValue", {
                                date:
                                  formatDate(row.lastReadingDate, locale) ??
                                  row.lastReadingDate,
                              })
                            : t("table.lastReadingMissing")}
                        </p>
                      </div>

                      <Link
                        href={`/ogrenciler/${row.student.id}/egitim-ozeti`}
                        className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#264253] px-4 py-3 text-sm font-black text-white transition hover:bg-[#1f3745]"
                      >
                        {t("actions.openEducationOverview")}
                      </Link>
                    </article>
                  );
                })}
              </div>

              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full min-w-[1150px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-sm text-slate-500">
                      <th className="pb-3 font-semibold">{t("table.student")}</th>
                      <th className="pb-3 font-semibold">{t("table.memorization")}</th>
                      <th className="pb-3 font-semibold">{t("table.nextTarget")}</th>
                      <th className="pb-3 font-semibold">{t("table.elifba")}</th>
                      <th className="pb-3 font-semibold">{t("table.quran")}</th>
                      <th className="pb-3 font-semibold">{t("table.lastReading")}</th>
                      <th className="pb-3 font-semibold">{t("table.action")}</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredRows.map((row) => (
                      <tr
                        key={row.student.id}
                        className="border-b border-slate-100 align-top transition hover:bg-slate-50 last:border-0"
                      >
                        <td className="py-4 pr-4">
                          <Link
                            href={`/ogrenciler/${row.student.id}/egitim-ozeti`}
                            className="font-black text-slate-950 transition hover:text-[#264253] hover:underline"
                          >
                            {row.student.first_name} {row.student.last_name}
                          </Link>
                          {row.readingOverdue && (
                            <span className="mt-2 inline-flex rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-black text-amber-800">
                              {t("table.followUpNeeded")}
                            </span>
                          )}
                        </td>
                        <td className="py-4 pr-4">
                          <p className="font-black text-violet-800">
                            {row.memorizedCount} / {totalMemorizationCount}
                          </p>
                          {row.learningCount > 0 && (
                            <p className="mt-1 text-xs font-semibold text-slate-500">
                              {t("table.learningCount", {
                                count: row.learningCount,
                              })}
                            </p>
                          )}
                        </td>
                        <td className="max-w-[260px] py-4 pr-4">
                          <p className="break-words text-sm font-semibold text-slate-700">
                            {row.nextTarget ?? t("table.memorizationCompleted")}
                          </p>
                        </td>
                        <td className="py-4 pr-4">
                          <p className="font-black text-emerald-800">
                            {row.elifbaCompletedCount} / {totalElifbaStageCount}
                          </p>
                        </td>
                        <td className="py-4 pr-4">
                          <span
                            className={`inline-flex rounded-full border px-3 py-1 text-xs font-black ${readingLevelTone(
                              row.readingLevel,
                            )}`}
                          >
                            {readingSummary(row)}
                          </span>
                          {row.quranStarted && (
                            <p className="mt-2 text-xs font-semibold text-slate-500">
                              {readingPosition(row)}
                            </p>
                          )}
                        </td>
                        <td className="py-4 pr-4 text-sm font-semibold text-slate-600">
                          {row.lastReadingDate
                            ? formatDate(row.lastReadingDate, locale)
                            : "—"}
                        </td>
                        <td className="py-4">
                          <Link
                            href={`/ogrenciler/${row.student.id}/egitim-ozeti`}
                            className="font-black text-[#264253] hover:underline"
                          >
                            {t("actions.openEducationOverview")}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <EmptyState
              title={
                overviewRows.length === 0
                  ? t("empty.noStudents.title")
                  : t("empty.noFilterResult.title")
              }
              description={
                overviewRows.length === 0
                  ? t("empty.noStudents.description")
                  : t("empty.noFilterResult.description")
              }
              action={
                overviewRows.length > 0 && activeFilter !== "all" ? (
                  <Link
                    href={`/siniflar/${classRoom.id}/ezber-kuran`}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 font-black text-slate-700 transition hover:bg-slate-50"
                  >
                    {t("filters.clear")}
                  </Link>
                ) : undefined
              }
            />
          )}
        </SectionCard>

        <p className="mt-6 text-center text-xs font-semibold text-slate-400">
          {t("privacyNotice")}
        </p>
      </div>
    </main>
  );
}