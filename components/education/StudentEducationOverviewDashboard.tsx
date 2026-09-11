import Link from "next/link";
import { getTranslations } from "next-intl/server";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import EmptyState from "@/components/ui/EmptyState";

type SubjectArea = "itikat" | "siyer" | "ahlak" | "ibadet";
type AssessmentStatus = "developing" | "achieved" | "review_needed";
type MemorizationCategory =
  | "general_dua"
  | "prayer_dua"
  | "quran_memorization";

type SubjectAssessment = {
  subjectArea: SubjectArea;
  assessment: {
    status: AssessmentStatus;
    topicSnapshot: string;
    weekNumber: number;
  } | null;
};

type MemorizationCategorySummary = {
  category: MemorizationCategory;
  completed: number;
  total: number;
};

type Props = {
  locale: string;
  student: {
    id: string;
    fullName: string;
    isActive: boolean;
  };
  enrollment: {
    classId: string | null;
    className: string | null;
  };
  isAdmin: boolean;
  relatedDataError: boolean;
  learning: {
    assessedSubjectCount: number;
    totalSubjectCount: number;
    latestAssessmentDateLabel: string | null;
    achievedCount: number;
    developingCount: number;
    reviewNeededCount: number;
    subjects: SubjectAssessment[];
  };
  memorization: {
    memorizedCount: number;
    totalCount: number;
    learningCount: number;
    nextTarget: string | null;
    categories: MemorizationCategorySummary[];
  };
  quran: {
    completedStageCount: number;
    totalStageCount: number;
    nextStage: string | null;
    started: boolean;
    readingLevelLabel: string;
    readingOverdue: boolean;
    readingPosition: string | null;
    lastReadingDateLabel: string | null;
  };
};

function progressPercent(completed: number, total: number) {
  if (total <= 0) return 0;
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

function SummaryIcon({
  type,
}: {
  type: "learning" | "memorization" | "elifba" | "quran";
}) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: "h-5 w-5",
    "aria-hidden": true,
  };

  if (type === "learning") {
    return (
      <svg {...common}>
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
        <path d="M8 7h7" />
        <path d="M8 11h5" />
      </svg>
    );
  }

  if (type === "memorization") {
    return (
      <svg {...common}>
        <path d="M9 11l2 2 4-4" />
        <path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
        <path d="M8 3v3" />
        <path d="M16 3v3" />
      </svg>
    );
  }

  if (type === "elifba") {
    return (
      <svg {...common}>
        <path d="M6 4h12" />
        <path d="M8 8h8" />
        <path d="M10 12h4" />
        <path d="M7 20h10" />
        <path d="M12 12v8" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v17H6.5A2.5 2.5 0 0 0 4 22Z" />
      <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13v17h4.5A2.5 2.5 0 0 1 20 22Z" />
      <path d="M8 7h1" />
      <path d="M15 7h1" />
    </svg>
  );
}

function SectionTitleIcon({ type }: { type: "learning" | "memorization" | "quran" }) {
  return (
    <span
      aria-hidden="true"
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border shadow-sm ${
        type === "quran"
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : type === "memorization"
            ? "border-[#264253]/20 bg-[#edf4f7] text-[#264253]"
            : "border-sky-200 bg-sky-50 text-sky-700"
      }`}
    >
      <SummaryIcon type={type === "quran" ? "quran" : type === "memorization" ? "memorization" : "learning"} />
    </span>
  );
}

export default async function StudentEducationOverviewDashboard({
  locale,
  student,
  enrollment,
  isAdmin,
  relatedDataError,
  learning,
  memorization,
  quran,
}: Props) {
  const t = await getTranslations("StudentEducationOverview");
  const memorizationPercent = progressPercent(
    memorization.memorizedCount,
    memorization.totalCount,
  );
  const quranPercent = progressPercent(
    quran.completedStageCount,
    quran.totalStageCount,
  );
  const assessmentStatusLabels: Record<AssessmentStatus, string> = {
    achieved: t("statuses.achieved"),
    developing: t("statuses.developing"),
    review_needed: t("statuses.reviewNeeded"),
  };

  return (
    <main className="min-h-screen overflow-x-clip bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1320px]">
        <PageHeader
          eyebrow={t("header.eyebrow")}
          title={t("header.title", { name: student.fullName })}
          description={t("header.description")}
          actions={
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
              {enrollment.classId && (
                <Link
                  href={`/siniflar/${enrollment.classId}/ezber-kuran`}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#264253]/25 bg-[#edf4f7] px-4 py-3 text-sm font-black text-[#264253] shadow-sm transition hover:border-[#264253]/40 hover:bg-[#dfecef] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15"
                >
                  <span aria-hidden="true">←</span>
                  {t("actions.backToClassOverview", {
                    className: enrollment.className ?? t("fallbacks.class"),
                  })}
                </Link>
              )}
              {isAdmin && (
                <Link
                  href={`/ogrenciler/${student.id}`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/10"
                >
                  {t("actions.openStudentProfile")}
                </Link>
              )}
              <Link
                href="/"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/10"
              >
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

        {!student.isActive && (
          <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900 shadow-sm">
            <p className="font-black">{t("inactive.title")}</p>
            <p className="mt-1 text-sm leading-6">{t("inactive.description")}</p>
          </div>
        )}

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title={t("summary.learning.title")}
            value={`${learning.assessedSubjectCount} / ${learning.totalSubjectCount}`}
            description={t("summary.learning.description")}
            tone="blue"
            icon={<SummaryIcon type="learning" />}
          />
          <StatCard
            title={t("summary.memorization.title")}
            value={`${memorization.memorizedCount} / ${memorization.totalCount}`}
            description={
              memorization.learningCount > 0
                ? t("summary.memorization.learning", {
                    count: memorization.learningCount,
                  })
                : t("summary.memorization.description")
            }
            tone="brand"
            icon={<SummaryIcon type="memorization" />}
          />
          <StatCard
            title={t("summary.elifba.title")}
            value={`${quran.completedStageCount} / ${quran.totalStageCount}`}
            description={
              quran.completedStageCount >= quran.totalStageCount &&
              quran.totalStageCount > 0
                ? t("summary.elifba.completed")
                : t("summary.elifba.description")
            }
            tone="emerald"
            icon={<SummaryIcon type="elifba" />}
          />
          <StatCard
            title={t("summary.quran.title")}
            value={quran.readingLevelLabel}
            description={
              quran.readingOverdue
                ? t("summary.quran.followUpNeeded")
                : t("summary.quran.description")
            }
            tone={quran.readingOverdue ? "amber" : "brand"}
            icon={<SummaryIcon type="quran" />}
          />
        </section>

        <SectionCard
          className="mb-6"
          eyebrow={t("learning.eyebrow")}
          title={t("learning.title")}
          description={
            learning.latestAssessmentDateLabel
              ? t("learning.descriptionWithDate", {
                  date: learning.latestAssessmentDateLabel,
                })
              : t("learning.description")
          }
          actions={
            <Link
              href={`/ogrenciler/${student.id}/gelisim`}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-black text-sky-700 shadow-sm transition hover:border-sky-300 hover:bg-sky-100"
            >
              <SummaryIcon type="learning" />
              {t("actions.openLearningHistory")}
            </Link>
          }
        >
          <div className="mb-5 flex items-center gap-3">
            <SectionTitleIcon type="learning" />
            <div className="min-w-0">
              <p className="text-sm font-black text-slate-950">{t("learning.title")}</p>
              <p className="mt-0.5 text-xs font-semibold text-slate-500">
                {t("summary.learning.description")}
              </p>
            </div>
          </div>

          {learning.subjects.some((item) => item.assessment) ? (
            <>
              <div className="mb-4 flex flex-wrap gap-2 text-xs font-black">
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-emerald-800">
                  {t("statuses.achieved")}: {learning.achievedCount}
                </span>
                <span className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-sky-800">
                  {t("statuses.developing")}: {learning.developingCount}
                </span>
                <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-amber-800">
                  {t("statuses.reviewNeeded")}: {learning.reviewNeededCount}
                </span>
              </div>

              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                {learning.subjects.map(({ subjectArea, assessment }) => (
                  <article
                    key={subjectArea}
                    className="relative overflow-hidden rounded-2xl border border-slate-300 bg-white p-4 shadow-sm"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-0 h-full w-1 bg-[#264253]/70"
                    />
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
                          {assessment.topicSnapshot}
                        </p>
                        <p className="mt-3 text-xs font-semibold text-slate-500">
                          {t("learning.week", { number: assessment.weekNumber })}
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

        <div className="mb-6 grid items-stretch gap-6 xl:grid-cols-2">
          <SectionCard
            className="h-full"
            eyebrow={t("memorization.eyebrow")}
            title={t("memorization.title")}
            description={t("memorization.description")}
            actions={
              <Link
                href={`/ogrenciler/${student.id}/ezber-kuran?tab=memorization`}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#264253]/25 bg-[#edf4f7] px-4 py-3 text-sm font-black text-[#264253] shadow-sm transition hover:border-[#264253]/40 hover:bg-[#dfecef]"
              >
                <SummaryIcon type="memorization" />
                {t("actions.openMemorization")}
              </Link>
            }
          >
            <div className="mb-4 flex items-center gap-3">
              <SectionTitleIcon type="memorization" />
              <div>
                <p className="text-sm font-black text-slate-950">{t("memorization.title")}</p>
                <p className="mt-0.5 text-xs font-semibold text-slate-500">
                  {t("memorization.description")}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#264253]/20 bg-[#edf4f7] p-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-black tracking-[0.08em] text-[#264253]">
                    {t("memorization.completed")}
                  </p>
                  <p className="mt-1 text-3xl font-black text-[#1d3542]">
                    {memorization.memorizedCount} / {memorization.totalCount}
                  </p>
                </div>
                <span className="rounded-full border border-[#264253]/15 bg-white px-3 py-1.5 text-xs font-black text-[#264253]">
                  %{memorizationPercent}
                </span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#264253]/10">
                <div
                  className="h-full rounded-full bg-[#264253]"
                  style={{ width: `${memorizationPercent}%` }}
                />
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {memorization.categories.map((summary) => (
                <div
                  key={summary.category}
                  className="rounded-xl border border-slate-300 bg-white p-3 shadow-sm"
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

            <div className="mt-4 rounded-xl border border-slate-300 bg-white p-4 shadow-sm">
              <p className="text-xs font-black tracking-[0.08em] text-slate-500">
                {t("memorization.nextTarget")}
              </p>
              <p className="mt-2 font-black text-slate-900">
                {memorization.nextTarget ?? t("memorization.allCompleted")}
              </p>
              {memorization.learningCount > 0 && (
                <p className="mt-2 text-xs font-semibold text-slate-500">
                  {t("memorization.learningCount", {
                    count: memorization.learningCount,
                  })}
                </p>
              )}
            </div>
          </SectionCard>

          <SectionCard
            className="h-full"
            eyebrow={t("quran.eyebrow")}
            title={t("quran.title")}
            description={t("quran.description")}
            actions={
              <Link
                href={`/ogrenciler/${student.id}/ezber-kuran?tab=quran`}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-black text-emerald-700 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-100"
              >
                <SummaryIcon type="quran" />
                {t("actions.openQuranTracking")}
              </Link>
            }
          >
            <div className="mb-4 flex items-center gap-3">
              <SectionTitleIcon type="quran" />
              <div>
                <p className="text-sm font-black text-slate-950">{t("quran.title")}</p>
                <p className="mt-0.5 text-xs font-semibold text-slate-500">
                  {t("quran.description")}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-black tracking-[0.08em] text-emerald-700">
                    {t("quran.elifbaProgress")}
                  </p>
                  <p className="mt-1 text-3xl font-black text-emerald-950">
                    {quran.completedStageCount} / {quran.totalStageCount}
                  </p>
                </div>
                <span className="rounded-full border border-emerald-200 bg-white px-3 py-1.5 text-xs font-black text-emerald-800">
                  %{quranPercent}
                </span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-emerald-100">
                <div
                  className="h-full rounded-full bg-emerald-600"
                  style={{ width: `${quranPercent}%` }}
                />
              </div>
              <p className="mt-3 text-sm font-semibold text-emerald-950">
                {quran.nextStage
                  ? t("quran.nextStage", { stage: quran.nextStage })
                  : t("quran.elifbaCompleted")}
              </p>
            </div>

            <div
              className={`mt-4 rounded-2xl border p-4 shadow-sm ${
                quran.readingOverdue
                  ? "border-amber-300 bg-amber-50"
                  : "border-slate-300 bg-white"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-black tracking-[0.08em] text-slate-500">
                    {t("quran.readingProfile")}
                  </p>
                  <p className="mt-2 text-lg font-black text-slate-950">
                    {quran.readingLevelLabel}
                  </p>
                </div>
                {quran.readingOverdue && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-white px-3 py-1 text-xs font-black text-amber-800">
                    <span aria-hidden="true">!</span>
                    {t("quran.followUpNeeded")}
                  </span>
                )}
              </div>

              {quran.started ? (
                <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <dt className="text-xs font-black text-slate-500">
                      {t("quran.position")}
                    </dt>
                    <dd className="mt-1 font-bold text-slate-900">
                      {quran.readingPosition ?? t("quran.positionMissing")}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <dt className="text-xs font-black text-slate-500">
                      {t("quran.lastReading")}
                    </dt>
                    <dd className="mt-1 font-bold text-slate-900">
                      {quran.lastReadingDateLabel ?? t("quran.noReadingDate")}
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
