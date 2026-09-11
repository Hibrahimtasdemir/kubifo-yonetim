import Link from "next/link";
import { getTranslations } from "next-intl/server";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import ToastNotification from "@/components/ui/ToastNotification";
import StudentMemorizationTracker, {
  type MemorizationTrackerItem,
} from "@/components/quran/StudentMemorizationTracker";
import StudentQuranLearningTracker, {
  type QuranReadingLog,
  type QuranReadingProfile,
  type QuranStageTrackerItem,
} from "@/components/quran/StudentQuranLearningTracker";
import StudentTajweedTracker, {
  type TajweedTrackerSection,
} from "@/components/quran/StudentTajweedTracker";

type ActiveTab = "memorization" | "quran" | "tajweed";

type Props = {
  locale: string;
  activeTab: ActiveTab;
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
  canManage: boolean;
  successKey: string | null;
  successMessage: { title: string; description: string } | null;
  errorMessage: string | null;
  databaseError: boolean;
  trackerItems: MemorizationTrackerItem[];
  quranStageItems: QuranStageTrackerItem[];
  readingProfile: QuranReadingProfile;
  readingLogs: QuranReadingLog[];
  tajweedSections: TajweedTrackerSection[];
  tajweedTopicCount: number;
};

function TabIcon({ type }: { type: ActiveTab }) {
  const props = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: "h-5 w-5",
    "aria-hidden": true,
  };

  if (type === "memorization") {
    return (
      <svg {...props}>
        <path d="m9 11 2 2 4-4" />
        <path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
        <path d="M8 3v3M16 3v3" />
      </svg>
    );
  }

  if (type === "quran") {
    return (
      <svg {...props}>
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v17H6.5A2.5 2.5 0 0 0 4 22Z" />
        <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13v17h4.5A2.5 2.5 0 0 1 20 22Z" />
      </svg>
    );
  }

  return (
    <svg {...props}>
      <path d="M4 7h16M6 12h12M8 17h8" />
      <path d="M7 4v3M17 4v3" />
    </svg>
  );
}

function tabClass(activeTab: ActiveTab, tab: ActiveTab) {
  if (activeTab !== tab) {
    return "border-transparent bg-transparent text-slate-600 hover:border-slate-200 hover:bg-slate-50 hover:text-slate-900";
  }

  if (tab === "quran") {
    return "border-emerald-600 bg-emerald-600 text-white shadow-sm";
  }

  if (tab === "tajweed") {
    return "border-amber-600 bg-amber-600 text-white shadow-sm";
  }

  return "border-[#264253] bg-[#264253] text-white shadow-sm";
}

export default async function StudentQuranTrackingWorkspace({
  locale,
  activeTab,
  student,
  enrollment,
  isAdmin,
  canManage,
  successKey,
  successMessage,
  errorMessage,
  databaseError,
  trackerItems,
  quranStageItems,
  readingProfile,
  readingLogs,
  tajweedSections,
  tajweedTopicCount,
}: Props) {
  const t = await getTranslations("StudentMemorizationTracking");
  const secondaryAction =
    "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/10";

  return (
    <main
      lang={locale}
      className="min-h-screen overflow-x-clip bg-transparent p-4 text-slate-900 sm:p-6 md:p-8"
    >
      <div className="mx-auto max-w-[1320px]">
        <PageHeader
          eyebrow={t("header.eyebrow")}
          title={t("header.title", { name: student.fullName })}
          description={t("header.description")}
          actions={
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
              <Link
                href={`/ogrenciler/${student.id}/gelisim-pasaportu`}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#264253]/25 bg-[#edf4f7] px-4 py-3 text-sm font-black text-[#264253] shadow-sm transition hover:border-[#264253]/40 hover:bg-[#dfecef]"
              >
                <span aria-hidden="true">↗</span>
                {locale === "de" ? "Entwicklungspass" : "Gelişim Pasaportu"}
              </Link>
              {isAdmin && (
                <Link href={`/ogrenciler/${student.id}`} className={secondaryAction}>
                  {t("actions.backToProfile")}
                </Link>
              )}
              {enrollment.classId && (
                <Link href={`/siniflar/${enrollment.classId}`} className={secondaryAction}>
                  {t("actions.backToClass", {
                    className: enrollment.className ?? t("fallbacks.class"),
                  })}
                </Link>
              )}
              <Link href="/" className={secondaryAction}>
                {t("actions.backToDashboard")}
              </Link>
            </div>
          }
        />

        {successMessage && (
          <ToastNotification
            key={successKey ?? "success"}
            type="success"
            title={successMessage.title}
            description={successMessage.description}
          />
        )}
        {(errorMessage || databaseError) && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-800 shadow-sm"
          >
            <p className="font-black">{t("errors.title")}</p>
            <p className="mt-1 text-sm leading-6">
              {errorMessage ?? t("errors.database")}
            </p>
          </div>
        )}
        {!student.isActive && (
          <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900 shadow-sm">
            <p className="font-black">{t("inactive.title")}</p>
            <p className="mt-1 text-sm leading-6">{t("inactive.description")}</p>
          </div>
        )}

        <nav
          className="mb-6 grid gap-2 rounded-2xl border border-slate-300 bg-white p-2 shadow-sm sm:grid-cols-3"
          aria-label={t("tabs.label")}
        >
          {([
            ["memorization", t("tabs.memorization")],
            ["quran", t("tabs.quran")],
            ["tajweed", t("tabs.tajweed")],
          ] as const).map(([tab, label]) => (
            <Link
              key={tab}
              href={`/ogrenciler/${student.id}/ezber-kuran?tab=${tab}`}
              aria-current={activeTab === tab ? "page" : undefined}
              className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-black transition ${tabClass(
                activeTab,
                tab,
              )}`}
            >
              <TabIcon type={tab} />
              {label}
            </Link>
          ))}
        </nav>

        {activeTab === "memorization" ? (
          <SectionCard
            eyebrow={t("intro.eyebrow")}
            title={t("intro.title")}
            description={t("intro.description")}
            actions={
              <span className="inline-flex items-center gap-2 rounded-full border border-[#9fb2bc] bg-[#edf4f7] px-4 py-2 text-xs font-black text-[#264253]">
                <TabIcon type="memorization" />
                {t("intro.catalogCount", { count: trackerItems.length })}
              </span>
            }
          >
            {trackerItems.length > 0 ? (
              <StudentMemorizationTracker
                studentId={student.id}
                items={trackerItems}
                canManage={canManage}
                labels={{
                  categories: {
                    general_dua: t("categories.generalDua"),
                    prayer_dua: t("categories.prayerDua"),
                    quran_memorization: t("categories.quranMemorization"),
                  },
                  categoryProgress: t("categoryProgress", {
                    completed: "{completed}",
                    total: "{total}",
                  }),
                  openCategory: t("accordion.open"),
                  closeCategory: t("accordion.close"),
                  statuses: {
                    notStarted: t("statuses.notStarted"),
                    learning: t("statuses.learning"),
                    memorized: t("statuses.memorized"),
                  },
                  summary: {
                    total: t("summary.total"),
                    memorized: t("summary.memorized"),
                    learning: t("summary.learning"),
                    notStarted: t("summary.notStarted"),
                  },
                  recommendation: {
                    eyebrow: t("recommendation.eyebrow"),
                    title: t("recommendation.title", { item: "{item}" }),
                    completed: t("recommendation.completed"),
                    continueLearning: t("recommendation.continueLearning"),
                    nextItem: t("recommendation.nextItem"),
                  },
                  item: {
                    source: t("item.source"),
                    difficulty: t("item.difficulty"),
                    details: t("item.details"),
                    teacherNote: t("item.teacherNote"),
                    teacherNotePlaceholder: t("item.teacherNotePlaceholder"),
                    startedAt: t("item.startedAt"),
                    memorizedAt: t("item.memorizedAt"),
                    lastReviewedAt: t("item.lastReviewedAt"),
                    assessedBy: t("item.assessedBy"),
                    assessedAt: t("item.assessedAt"),
                    noValue: t("item.noValue"),
                    recommended: t("item.recommended"),
                  },
                  actions: {
                    save: t("actions.save"),
                    saving: t("actions.saving"),
                    noChanges: t("actions.noChanges"),
                    changesPending: t("actions.changesPending"),
                    readOnly: t("actions.readOnly"),
                  },
                }}
              />
            ) : (
              <EmptyState
                title={t("empty.title")}
                description={t("empty.description")}
              />
            )}
          </SectionCard>
        ) : activeTab === "quran" ? (
          <SectionCard
            eyebrow={t("quranIntro.eyebrow")}
            title={t("quranIntro.title")}
            description={t("quranIntro.description")}
            actions={
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-black text-emerald-700">
                <TabIcon type="quran" />
                {t("quranIntro.stageCount", { count: quranStageItems.length })}
              </span>
            }
          >
            {quranStageItems.length > 0 ? (
              <StudentQuranLearningTracker
                studentId={student.id}
                stages={quranStageItems}
                readingProfile={readingProfile}
                readingLogs={readingLogs}
                canManage={canManage}
                labels={{
                  groups: {
                    letters: t("quran.groups.letters"),
                    vowels: t("quran.groups.vowels"),
                    reading_signs: t("quran.groups.readingSigns"),
                    advanced_elifba: t("quran.groups.advancedElifba"),
                    quran_transition: t("quran.groups.quranTransition"),
                  },
                  statuses: { completed: t("quran.statuses.completed") },
                  summary: { completed: t("quran.summary.completed") },
                  stage: {
                    progress: t("quran.stage.progress", {
                      completed: "{completed}",
                      total: "{total}",
                    }),
                    details: t("quran.stage.details"),
                    quickComplete: t("quran.stage.quickComplete"),
                    completeGroup: t("quran.stage.completeGroup"),
                    completeAll: t("quran.stage.completeAll"),
                    teacherNote: t("quran.stage.teacherNote"),
                    teacherNotePlaceholder: t("quran.stage.teacherNotePlaceholder"),
                    startedAt: t("quran.stage.startedAt"),
                    completedAt: t("quran.stage.completedAt"),
                    lastReviewedAt: t("quran.stage.lastReviewedAt"),
                    assessedBy: t("quran.stage.assessedBy"),
                    assessedAt: t("quran.stage.assessedAt"),
                    noValue: t("quran.stage.noValue"),
                  },
                  actions: {
                    saveStages: t("quran.actions.saveStages"),
                    saveProfile: t("quran.actions.saveProfile"),
                    saveAndLog: t("quran.actions.saveAndLog"),
                    saving: t("quran.actions.saving"),
                    noChanges: t("quran.actions.noChanges"),
                    pendingChanges: t("quran.actions.pendingChanges"),
                    readOnly: t("quran.actions.readOnly"),
                  },
                  reading: {
                    eyebrow: t("quran.reading.eyebrow"),
                    title: t("quran.reading.title"),
                    description: t("quran.reading.description"),
                    quranStartedAt: t("quran.reading.quranStartedAt"),
                    currentJuz: t("quran.reading.currentJuz"),
                    currentPage: t("quran.reading.currentPage"),
                    currentSurah: t("quran.reading.currentSurah"),
                    lastReadingDate: t("quran.reading.lastReadingDate"),
                    readingLevel: t("quran.reading.readingLevel"),
                    teacherNote: t("quran.reading.teacherNote"),
                    teacherNotePlaceholder: t("quran.reading.teacherNotePlaceholder"),
                    lastAssessment: t("quran.reading.lastAssessment"),
                    assessedBy: t("quran.reading.assessedBy"),
                    levels: {
                      letter_by_letter: t("quran.reading.levels.letterByLetter"),
                      syllabic: t("quran.reading.levels.syllabic"),
                      slow_accurate: t("quran.reading.levels.slowAccurate"),
                      fluent: t("quran.reading.levels.fluent"),
                      basic_tajweed: t("quran.reading.levels.basicTajweed"),
                      fluent_tajweed: t("quran.reading.levels.fluentTajweed"),
                    },
                    logTitle: t("quran.reading.logTitle"),
                    logDescription: t("quran.reading.logDescription"),
                    noLogs: t("quran.reading.noLogs"),
                    position: t("quran.reading.position"),
                  },
                }}
              />
            ) : (
              <EmptyState
                title={t("quran.empty.title")}
                description={t("quran.empty.description")}
              />
            )}
          </SectionCard>
        ) : (
          <SectionCard
            eyebrow={t("tajweedIntro.eyebrow")}
            title={t("tajweedIntro.title")}
            description={t("tajweedIntro.description")}
            actions={
              <span className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-black text-amber-800">
                <TabIcon type="tajweed" />
                {t("tajweedIntro.topicCount", { count: tajweedTopicCount })}
              </span>
            }
          >
            {tajweedTopicCount > 0 ? (
              <StudentTajweedTracker
                studentId={student.id}
                sections={tajweedSections}
                canManage={canManage}
                labels={{
                  statuses: {
                    notStarted: t("tajweed.statuses.notStarted"),
                    learning: t("tajweed.statuses.learning"),
                    completed: t("tajweed.statuses.completed"),
                  },
                  summary: {
                    total: t("tajweed.summary.total"),
                    completed: t("tajweed.summary.completed"),
                    learning: t("tajweed.summary.learning"),
                    notStarted: t("tajweed.summary.notStarted"),
                  },
                  section: {
                    progress: t("tajweed.section.progress", {
                      completed: "{completed}",
                      total: "{total}",
                    }),
                    open: t("tajweed.section.open"),
                    close: t("tajweed.section.close"),
                  },
                  recommendation: {
                    eyebrow: t("tajweed.recommendation.eyebrow"),
                    title: t("tajweed.recommendation.title", { item: "{item}" }),
                    completed: t("tajweed.recommendation.completed"),
                    continueLearning: t("tajweed.recommendation.continueLearning"),
                    nextTopic: t("tajweed.recommendation.nextTopic"),
                  },
                  learningContent: {
                    ruleTitle: t("tajweed.learningContent.ruleTitle"),
                    explanationTitle: t("tajweed.learningContent.explanationTitle"),
                    ruleLetters: t("tajweed.learningContent.ruleLetters"),
                    exampleTitle: t("tajweed.learningContent.exampleTitle"),
                    pronunciation: t("tajweed.learningContent.pronunciation"),
                    exampleExplanation: t("tajweed.learningContent.exampleExplanation"),
                    teacherTip: t("tajweed.learningContent.teacherTip"),
                    comingSoon: t("tajweed.learningContent.comingSoon"),
                  },
                  item: {
                    sourcePage: t("tajweed.item.sourcePage", { pages: "{pages}" }),
                    difficulty: t("tajweed.item.difficulty"),
                    details: t("tajweed.item.details"),
                    teacherNote: t("tajweed.item.teacherNote"),
                    teacherNotePlaceholder: t("tajweed.item.teacherNotePlaceholder"),
                    startedAt: t("tajweed.item.startedAt"),
                    completedAt: t("tajweed.item.completedAt"),
                    lastReviewedAt: t("tajweed.item.lastReviewedAt"),
                    assessedBy: t("tajweed.item.assessedBy"),
                    assessedAt: t("tajweed.item.assessedAt"),
                    noValue: t("tajweed.item.noValue"),
                    recommended: t("tajweed.item.recommended"),
                  },
                  actions: {
                    save: t("tajweed.actions.save"),
                    saving: t("tajweed.actions.saving"),
                    noChanges: t("tajweed.actions.noChanges"),
                    changesPending: t("tajweed.actions.changesPending"),
                    readOnly: t("tajweed.actions.readOnly"),
                  },
                }}
              />
            ) : (
              <EmptyState
                title={t("tajweed.empty.title")}
                description={t("tajweed.empty.description")}
              />
            )}
          </SectionCard>
        )}

        <p className="mt-6 text-center text-xs font-semibold text-slate-400">
          {t("privacyNotice")}
        </p>
      </div>
    </main>
  );
}
