import Link from "next/link";
import { getTranslations } from "next-intl/server";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";

type ReadingLevel =
  | "letter_by_letter"
  | "syllabic"
  | "slow_accurate"
  | "fluent"
  | "basic_tajweed"
  | "fluent_tajweed";

type OverviewFilter = "all" | "elifba" | "quran" | "learning" | "overdue";

export type ClassQuranStudentOverview = {
  student: {
    id: string;
    first_name: string;
    last_name: string;
  };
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

type Props = {
  locale: "tr" | "de";
  classRoom: {
    id: string;
    name: string;
    academicYear: string;
  };
  activeFilter: OverviewFilter;
  relatedDataError: boolean;
  overviewRows: ClassQuranStudentOverview[];
  filteredRows: ClassQuranStudentOverview[];
  totalMemorizationCount: number;
  totalElifbaStageCount: number;
  elifbaCompletedStudentCount: number;
  quranStartedStudentCount: number;
  averageMemorizedLabel: string;
};

const FILTERS: OverviewFilter[] = [
  "all",
  "elifba",
  "quran",
  "learning",
  "overdue",
];

function formatDate(value: string | null, locale: "tr" | "de") {
  if (!value) {
    return null;
  }

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value.slice(0, 10)}T12:00:00`));
}

function progressPercent(completed: number, total: number) {
  if (total <= 0) {
    return 0;
  }

  return Math.round((completed / total) * 100);
}

function readingLevelTone(level: ReadingLevel | null) {
  if (level === "fluent_tajweed" || level === "basic_tajweed") {
    return "border-emerald-300 bg-emerald-50 text-emerald-800";
  }

  if (level === "fluent" || level === "slow_accurate") {
    return "border-sky-300 bg-sky-50 text-sky-800";
  }

  return "border-slate-300 bg-slate-50 text-slate-700";
}

function Icon({ name }: { name: "students" | "elifba" | "quran" | "memorization" | "filter" | "warning" | "arrow" }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  if (name === "students") {
    return (
      <svg {...common}>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    );
  }

  if (name === "elifba") {
    return (
      <svg {...common}>
        <path d="M9 11l3 3L22 4" />
        <path d="M21 12a9 9 0 1 1-5.3-8.2" />
      </svg>
    );
  }

  if (name === "quran") {
    return (
      <svg {...common}>
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H11V5H6.5A2.5 2.5 0 0 0 4 7.5z" />
        <path d="M20 19.5A2.5 2.5 0 0 0 17.5 17H13V5h4.5A2.5 2.5 0 0 1 20 7.5z" />
        <path d="M12 5v14" />
      </svg>
    );
  }

  if (name === "memorization") {
    return (
      <svg {...common}>
        <path d="M12 3v18" />
        <path d="M8 7h8" />
        <path d="M7 11h10" />
        <path d="M9 15h6" />
        <path d="M10 19h4" />
      </svg>
    );
  }

  if (name === "filter") {
    return (
      <svg {...common}>
        <path d="M4 5h16" />
        <path d="M7 12h10" />
        <path d="M10 19h4" />
      </svg>
    );
  }

  if (name === "warning") {
    return (
      <svg {...common}>
        <path d="M10.3 2.9 1.8 17a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 2.9a2 2 0 0 0-3.4 0Z" />
        <path d="M12 9v4" />
        <path d="M12 17h.01" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  );
}

export default async function ClassQuranProgressDashboard({
  locale,
  classRoom,
  activeFilter,
  relatedDataError,
  overviewRows,
  filteredRows,
  totalMemorizationCount,
  totalElifbaStageCount,
  elifbaCompletedStudentCount,
  quranStartedStudentCount,
  averageMemorizedLabel,
}: Props) {
  const t = await getTranslations("ClassQuranProgressOverview");

  const readingLevelLabels: Record<ReadingLevel, string> = {
    letter_by_letter: t("readingLevels.letterByLetter"),
    syllabic: t("readingLevels.syllabic"),
    slow_accurate: t("readingLevels.slowAccurate"),
    fluent: t("readingLevels.fluent"),
    basic_tajweed: t("readingLevels.basicTajweed"),
    fluent_tajweed: t("readingLevels.fluentTajweed"),
  };

  function readingSummary(row: ClassQuranStudentOverview) {
    if (!row.quranStarted) {
      return t("table.elifbaInProgress");
    }

    if (row.readingLevel) {
      return readingLevelLabels[row.readingLevel];
    }

    return t("table.quranStarted");
  }

  function readingPosition(row: ClassQuranStudentOverview) {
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

  const filterCounts: Record<OverviewFilter, number> = {
    all: overviewRows.length,
    elifba: overviewRows.filter((row) => !row.quranStarted).length,
    quran: quranStartedStudentCount,
    learning: overviewRows.filter((row) => row.learningCount > 0).length,
    overdue: overviewRows.filter((row) => row.readingOverdue).length,
  };

  const secondaryActionClassName =
    "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15";
  const brandSoftActionClassName =
    "inline-flex min-h-11 items-center justify-center rounded-xl border border-[#264253]/25 bg-[#edf4f7] px-4 py-3 text-sm font-black text-[#264253] shadow-sm transition hover:border-[#264253]/40 hover:bg-[#dfecef] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15";

  return (
    <main className="min-h-screen overflow-x-clip bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1320px]">
        <PageHeader
          eyebrow={t("header.eyebrow")}
          title={t("header.title", { className: classRoom.name })}
          description={t("header.description", {
            academicYear: classRoom.academicYear,
          })}
          actions={
            <div className="grid w-full gap-2 sm:flex sm:w-auto sm:flex-wrap sm:justify-end">
              <Link
                href={`/siniflar/${classRoom.id}`}
                className={brandSoftActionClassName}
              >
                {t("actions.backToClass")}
              </Link>
              <Link href="/" className={secondaryActionClassName}>
                {t("actions.backToDashboard")}
              </Link>
            </div>
          }
        />

        {relatedDataError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-800 shadow-sm"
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
            icon={<Icon name="students" />}
          />
          <StatCard
            title={t("summary.elifbaCompleted.title")}
            value={String(elifbaCompletedStudentCount)}
            description={t("summary.elifbaCompleted.description", {
              total: totalElifbaStageCount,
            })}
            tone="emerald"
            icon={<Icon name="elifba" />}
          />
          <StatCard
            title={t("summary.quranStarted.title")}
            value={String(quranStartedStudentCount)}
            description={t("summary.quranStarted.description")}
            tone="blue"
            icon={<Icon name="quran" />}
          />
          <StatCard
            title={t("summary.memorizationAverage.title")}
            value={`${averageMemorizedLabel} / ${totalMemorizationCount}`}
            description={t("summary.memorizationAverage.description")}
            tone="amber"
            icon={<Icon name="memorization" />}
          />
        </section>

        <SectionCard
          className="mb-6"
          eyebrow={t("filters.eyebrow")}
          title={t("filters.title")}
          description={t("filters.description")}
          actions={
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-[#264253]/15 bg-[#edf4f7] text-[#264253]">
              <Icon name="filter" />
            </span>
          }
        >
          <div className="flex flex-wrap gap-2">
            {FILTERS.map((filter) => {
              const active = activeFilter === filter;
              const warningFilter = filter === "overdue" && filterCounts.overdue > 0;

              return (
                <Link
                  key={filter}
                  href={
                    filter === "all"
                      ? `/siniflar/${classRoom.id}/ezber-kuran`
                      : `/siniflar/${classRoom.id}/ezber-kuran?filter=${filter}`
                  }
                  className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-4 py-2 text-sm font-black shadow-sm transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15 ${
                    active
                      ? "border-[#264253] bg-[#264253] text-white"
                      : warningFilter
                        ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                        : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                  }`}
                >
                  {warningFilter && <Icon name="warning" />}
                  <span>{t(`filters.options.${filter}`)}</span>
                  <span
                    className={`inline-flex min-w-6 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] ${
                      active ? "bg-white/15 text-white" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {filterCounts[filter]}
                  </span>
                </Link>
              );
            })}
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
                      className="rounded-2xl border border-slate-300 bg-white p-4 shadow-sm"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex min-w-0 items-start gap-3">
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[#264253] text-sm font-black text-white shadow-sm">
                            {row.student.first_name.slice(0, 1)}
                            {row.student.last_name.slice(0, 1)}
                          </span>
                          <div className="min-w-0">
                            <Link
                              href={`/ogrenciler/${row.student.id}/egitim-ozeti`}
                              className="break-words text-lg font-black text-[#264253] transition hover:underline"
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
                        </div>

                        {row.readingOverdue && (
                          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-black text-amber-800">
                            <Icon name="warning" />
                            {t("table.followUpNeeded")}
                          </span>
                        )}
                      </div>

                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <div className="rounded-xl border border-[#264253]/20 bg-[#edf4f7] p-3">
                          <div className="flex items-center gap-2 text-[#264253]">
                            <Icon name="memorization" />
                            <p className="text-xs font-black tracking-[0.08em]">
                              {t("table.memorization")}
                            </p>
                          </div>
                          <p className="mt-2 text-xl font-black text-[#264253]">
                            {row.memorizedCount} / {totalMemorizationCount}
                          </p>
                          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white">
                            <div
                              className="h-full rounded-full bg-[#264253]"
                              style={{ width: `${memorizationPercent}%` }}
                            />
                          </div>
                        </div>

                        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3">
                          <div className="flex items-center gap-2 text-emerald-700">
                            <Icon name="elifba" />
                            <p className="text-xs font-black tracking-[0.08em]">
                              {t("table.elifba")}
                            </p>
                          </div>
                          <p className="mt-2 text-xl font-black text-emerald-950">
                            {row.elifbaCompletedCount} / {totalElifbaStageCount}
                          </p>
                          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white">
                            <div
                              className="h-full rounded-full bg-emerald-600"
                              style={{ width: `${elifbaPercent}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 rounded-xl border border-sky-300 bg-sky-50/70 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 text-sky-800">
                              <Icon name="quran" />
                              <p className="text-xs font-black tracking-[0.08em]">
                                {t("table.quran")}
                              </p>
                            </div>
                            <p className="mt-2 font-black text-slate-900">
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
                        className="mt-4 inline-flex min-h-11 w-full items-center justify-between rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-4 py-3 text-sm font-black text-white shadow-sm transition hover:from-[#1d3542] hover:to-[#264253] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/20"
                      >
                        <span>{t("actions.openEducationOverview")}</span>
                        <Icon name="arrow" />
                      </Link>
                    </article>
                  );
                })}
              </div>

              <div className="hidden overflow-x-auto rounded-2xl border border-slate-300 bg-white lg:block">
                <table className="kubifo-sticky-action w-full min-w-[1150px] border-collapse text-left">
                  <thead className="bg-slate-50">
                    <tr className="border-b border-slate-300 text-xs font-black tracking-[0.06em] text-slate-500">
                      <th className="px-4 py-3">{t("table.student")}</th>
                      <th className="px-4 py-3">{t("table.memorization")}</th>
                      <th className="px-4 py-3">{t("table.nextTarget")}</th>
                      <th className="px-4 py-3">{t("table.elifba")}</th>
                      <th className="px-4 py-3">{t("table.quran")}</th>
                      <th className="px-4 py-3">{t("table.lastReading")}</th>
                      <th className="px-4 py-3">{t("table.action")}</th>
                    </tr>
                  </thead>

                  <tbody>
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
                        <tr
                          key={row.student.id}
                          className="border-b border-slate-200 align-top transition hover:bg-[#edf4f7]/55 last:border-0"
                        >
                          <td className="px-4 py-4">
                            <Link
                              href={`/ogrenciler/${row.student.id}/egitim-ozeti`}
                              className="font-black text-[#264253] transition hover:underline"
                            >
                              {row.student.first_name} {row.student.last_name}
                            </Link>
                            {row.readingOverdue && (
                              <span className="mt-2 flex w-fit items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-black text-amber-800">
                                <Icon name="warning" />
                                {t("table.followUpNeeded")}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-4">
                            <p className="font-black text-[#264253]">
                              {row.memorizedCount} / {totalMemorizationCount}
                            </p>
                            <div className="mt-2 h-1.5 w-24 overflow-hidden rounded-full bg-slate-200">
                              <div
                                className="h-full rounded-full bg-[#264253]"
                                style={{ width: `${memorizationPercent}%` }}
                              />
                            </div>
                            {row.learningCount > 0 && (
                              <p className="mt-1 text-xs font-semibold text-slate-500">
                                {t("table.learningCount", {
                                  count: row.learningCount,
                                })}
                              </p>
                            )}
                          </td>
                          <td className="max-w-[260px] px-4 py-4">
                            <p className="break-words text-sm font-semibold text-slate-700">
                              {row.nextTarget ?? t("table.memorizationCompleted")}
                            </p>
                          </td>
                          <td className="px-4 py-4">
                            <p className="font-black text-emerald-800">
                              {row.elifbaCompletedCount} / {totalElifbaStageCount}
                            </p>
                            <div className="mt-2 h-1.5 w-20 overflow-hidden rounded-full bg-emerald-100">
                              <div
                                className="h-full rounded-full bg-emerald-600"
                                style={{ width: `${elifbaPercent}%` }}
                              />
                            </div>
                          </td>
                          <td className="px-4 py-4">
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
                          <td className="px-4 py-4 text-sm font-semibold text-slate-600">
                            {row.lastReadingDate
                              ? formatDate(row.lastReadingDate, locale)
                              : "—"}
                          </td>
                          <td className="px-4 py-4">
                            <Link
                              href={`/ogrenciler/${row.student.id}/egitim-ozeti`}
                              className="inline-flex items-center gap-1.5 font-black text-[#264253] hover:underline"
                            >
                              {t("actions.openEducationOverview")}
                              <Icon name="arrow" />
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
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
                    className={secondaryActionClassName}
                  >
                    {t("filters.clear")}
                  </Link>
                ) : undefined
              }
            />
          )}
        </SectionCard>

        <p className="mt-6 text-center text-xs font-semibold text-slate-500">
          {t("privacyNotice")}
        </p>
      </div>
    </main>
  );
}
