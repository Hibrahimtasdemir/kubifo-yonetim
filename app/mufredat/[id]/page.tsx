import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";
import CurriculumContentAccordion from "@/components/curriculum/CurriculumContentAccordion";

type ProgramStatus = "draft" | "published" | "archived";

type EducationLevel = {
  code: string;
  name_tr: string;
  name_de: string;
  age_label_tr: string | null;
  age_label_de: string | null;
};

type AcademicYear = {
  id: string;
  label: string;
  association_start_date: string;
  association_end_date: string;
};

type Relation<T> = T | T[] | null;

type CurriculumProgram = {
  id: string;
  title: string;
  status: ProgramStatus;
  total_weeks: number;
  age_group_label: string | null;
  source_document_name: string | null;
  notes: string | null;
  education_levels: Relation<EducationLevel>;
  academic_years: Relation<AcademicYear>;
};

type CurriculumWeek = {
  id: string;
  week_number: number;
  main_theme: string;
  itikat_content: string;
  siyer_content: string;
  ahlak_content: string;
  ibadet_content: string;
  weekly_hadith: string | null;
  source_reference: string | null;
};

type SchoolBreak = {
  id: string;
  name_tr: string;
  name_de: string;
  starts_on: string;
  ends_on: string;
};

type CurriculumDetailPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    week?: string;
  }>;
};

type StatCardTone =
  | "slate"
  | "brand"
  | "blue"
  | "emerald"
  | "red"
  | "amber"
  | "violet";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function firstRelation<T>(value: Relation<T>) {
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }

  return value;
}

function statusTone(status: ProgramStatus) {
  if (status === "published") {
    return "success" as const;
  }

  if (status === "draft") {
    return "warning" as const;
  }

  return "neutral" as const;
}

function formatDate(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    dateStyle: "medium",
  }).format(new Date(`${value}T12:00:00`));
}
function parseRequestedWeek(
  value: string | undefined,
) {
  if (
    !value ||
    !/^\d{1,2}$/.test(value)
  ) {
    return null;
  }

  const weekNumber =
    Number(value);

  return (
    weekNumber >= 1 &&
    weekNumber <= 40
  )
    ? weekNumber
    : null;
}
export default async function CurriculumDetailPage({
  params,
  searchParams,
}: CurriculumDetailPageProps) {
  await requireAnyRole("admin");

  const [
  { id },
  searchParamsValue,
  locale,
  t,
] = await Promise.all([
  params,
  searchParams,
  getLocale(),
  getTranslations(
    "Curriculum",
  ),
]);

  if (!UUID_PATTERN.test(id)) {
    notFound();
  }

  const programResponse = await supabaseAdmin
    .from("curriculum_programs")
    .select(
      `
        id,
        title,
        status,
        total_weeks,
        age_group_label,
        source_document_name,
        notes,
        education_levels (
          code,
          name_tr,
          name_de,
          age_label_tr,
          age_label_de
        ),
        academic_years (
          id,
          label,
          association_start_date,
          association_end_date
        )
      `,
    )
    .eq("id", id)
    .maybeSingle();

  if (programResponse.error) {
    console.error("[Müfredat programı alınamadı]", {
      message: programResponse.error.message,
      code: programResponse.error.code,
    });

    return (
      <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
        <div className="mx-auto max-w-[1500px]">
          <PageHeader
            eyebrow={t("detail.header.eyebrow")}
            title={t("detail.databaseError.title")}
            description={t("detail.databaseError.description")}
            actions={
              <Link
                href="/mufredat"
                className="inline-flex h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-black text-slate-700 transition hover:bg-slate-50"
              >
                {t("detail.actions.back")}
              </Link>
            }
          />
        </div>
      </main>
    );
  }

  if (!programResponse.data) {
    notFound();
  }

  const program = programResponse.data as unknown as CurriculumProgram;
  const academicYear = firstRelation(program.academic_years);
  const educationLevel = firstRelation(program.education_levels);

  const [weeksResponse, breaksResponse] = await Promise.all([
    supabaseAdmin
      .from("curriculum_weeks")
      .select(
        `
          id,
          week_number,
          main_theme,
          itikat_content,
          siyer_content,
          ahlak_content,
          ibadet_content,
          weekly_hadith,
          source_reference
        `,
      )
      .eq("curriculum_program_id", program.id)
      .order("week_number"),
    academicYear
      ? supabaseAdmin
          .from("school_breaks")
          .select("id, name_tr, name_de, starts_on, ends_on")
          .eq("academic_year_id", academicYear.id)
          .eq("blocks_lessons", true)
          .order("starts_on")
      : Promise.resolve({ data: [], error: null }),
  ]);

  const databaseError = weeksResponse.error || breaksResponse.error;

  if (databaseError) {
    console.error("[Müfredat detay verileri alınamadı]", {
      weeksError: weeksResponse.error,
      breaksError: breaksResponse.error,
    });
  }

  const weeks = (weeksResponse.data ?? []) as CurriculumWeek[];
  const schoolBreaks = (breaksResponse.data ?? []) as SchoolBreak[];

  const educationLevelName =
    locale === "de" ? educationLevel?.name_de : educationLevel?.name_tr;
  const ageLabel =
    locale === "de"
      ? educationLevel?.age_label_de
      : educationLevel?.age_label_tr;

  const summaryCards: {
    title: string;
    value: string;
    description: string;
    tone: StatCardTone;
  }[] = [
    {
      title: t("detail.summary.educationLevel.title"),
      value: educationLevelName ?? t("common.unspecified"),
      description:
        ageLabel ?? program.age_group_label ?? t("common.unspecified"),
      tone: "brand",
    },
    {
      title: t("detail.summary.academicYear.title"),
      value: academicYear?.label ?? t("common.unspecified"),
      description: t("detail.summary.academicYear.description"),
      tone: "blue",
    },
    {
      title: t("detail.summary.weekProgress.title"),
      value: `${weeks.length}/${program.total_weeks}`,
      description: t("detail.summary.weekProgress.description"),
      tone: weeks.length === program.total_weeks ? "emerald" : "amber",
    },
    {
      title: t("detail.summary.coreSubjects.title"),
      value: "4",
      description: t("detail.summary.coreSubjects.description"),
      tone: "violet",
    },
  ];

  const accordionWeeks = weeks.map((week) => ({
    id: week.id,
    weekNumber: week.week_number,
    weekLabel: t("detail.weeks.weekNumber", {
      number: week.week_number,
    }),
    mainTheme: week.main_theme,
    itikatContent: week.itikat_content,
    siyerContent: week.siyer_content,
    ahlakContent: week.ahlak_content,
    ibadetContent: week.ibadet_content,
    weeklyHadith: week.weekly_hadith,
    sourceReference: week.source_reference,
  }));
const requestedWeekNumber =
  parseRequestedWeek(
    searchParamsValue.week,
  );

const requestedWeek =
  requestedWeekNumber
    ? weeks.find(
        (week) =>
          week.week_number ===
          requestedWeekNumber,
      )
    : null;

const initialOpenWeekId =
  requestedWeek?.id ??
  accordionWeeks[0]?.id ??
  null;
  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow={t("detail.header.eyebrow")}
          title={
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <span className="min-w-0 break-words">{program.title}</span>
              <StatusPill
                tone={statusTone(program.status)}
                className="shrink-0 whitespace-nowrap"
              >
                {t(`status.${program.status}`)}
              </StatusPill>
            </div>
          }
          description={t("detail.header.description")}
          actions={
  <div className="flex flex-wrap items-center gap-3">
    <Link
      href={`/mufredat/${id}/drive`}
      className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-4 py-2.5 text-sm font-black text-white transition hover:bg-[#1f3644] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/20"
    >
      {locale === "de" ? "Drive-Zuordnung" : "Drive Eşleştirme"}
    </Link>

    <Link
      href={`/mufredat/${id}/kaynaklar`}
      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-black text-blue-800 transition hover:border-blue-300 hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"
    >
      {locale === "de"
        ? "Materialzuordnung"
        : "Kaynak Eşleştirme"}
    </Link>

    <Link
      href={`/mufredat/${id}`}
      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#264253]/25 bg-[#edf4f7] px-4 py-2.5 text-sm font-black text-[#264253] transition hover:border-[#264253]/40 hover:bg-[#dfecef] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15"
    >
      {t("detail.actions.back")}
    </Link>
  </div>
}
        />

        {databaseError && (
          <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-black">{t("detail.databaseError.title")}</p>
            <p className="mt-1 text-sm leading-6">
              {t("detail.databaseError.description")}
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map((card) => (
            <StatCard
              key={card.title}
              title={card.title}
              value={card.value}
              description={card.description}
              tone={card.tone}
            />
          ))}
        </section>

        <SectionCard
          eyebrow={t("detail.calendar.eyebrow")}
          title={t("detail.calendar.title")}
          description={t("detail.calendar.description")}
          className="mb-8"
        >
          {academicYear ? (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                <div className="rounded-2xl border border-[#264253]/15 bg-[#edf4f7]/70 p-4">
                  <p className="text-xs font-black tracking-[0.12em] text-[#264253]">
                    {t("detail.calendar.startDate")}
                  </p>
                  <p className="mt-2 text-lg font-black text-slate-950">
                    {formatDate(academicYear.association_start_date, locale)}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-xs font-black tracking-[0.12em] text-slate-500">
                    {t("detail.calendar.endDate")}
                  </p>
                  <p className="mt-2 text-lg font-black text-slate-950">
                    {formatDate(academicYear.association_end_date, locale)}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="font-black text-slate-950">
                    {t("detail.calendar.breaksTitle")}
                  </p>

                  <StatusPill tone="info">
                    {t("detail.calendar.breakCount", {
                      count: schoolBreaks.length,
                    })}
                  </StatusPill>
                </div>

                {schoolBreaks.length > 0 ? (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {schoolBreaks.map((schoolBreak) => (
                      <div
                        key={schoolBreak.id}
                        className="rounded-xl border border-slate-200 bg-white p-3"
                      >
                        <p className="text-sm font-black text-slate-900">
                          {locale === "de"
                            ? schoolBreak.name_de
                            : schoolBreak.name_tr}
                        </p>

                        <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">
                          {formatDate(schoolBreak.starts_on, locale)} –{" "}
                          {formatDate(schoolBreak.ends_on, locale)}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 text-sm leading-6 text-slate-500">
                    {t("detail.calendar.noBreaks")}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <EmptyState
              title={t("detail.calendar.emptyTitle")}
              description={t("detail.calendar.emptyDescription")}
            />
          )}
        </SectionCard>

        <SectionCard
          eyebrow={t("detail.weeks.eyebrow")}
          title={t("detail.weeks.title")}
          description={t("detail.weeks.description", {
            defined: weeks.length,
            total: program.total_weeks,
          })}
        >
          {weeks.length > 0 ? (
            <CurriculumContentAccordion
              totalWeeks={program.total_weeks}
              initialOpenWeekId={initialOpenWeekId}
              weeks={accordionWeeks}
              labels={{
                navigatorEyebrow: t("detail.weeks.navigatorEyebrow"),
                navigatorTitle: t("detail.weeks.navigatorTitle"),
                navigatorDescription: t(
                  "detail.weeks.navigatorDescription",
                ),
                navigatorAriaLabel: t("detail.weeks.navigatorAriaLabel"),
                weekWord: t("detail.weeks.weekWord"),
                notDefined: t("detail.weeks.notDefined"),
                open: t("detail.weeks.open"),
                close: t("detail.weeks.close"),
                subjects: {
                  itikat: t("subjects.itikat"),
                  siyer: t("subjects.siyer"),
                  ahlak: t("subjects.ahlak"),
                  ibadet: t("subjects.ibadet"),
                },
                auxiliaryResources: t("detail.weeks.auxiliaryResources"),
                weeklyHadith: t("detail.weeks.weeklyHadith"),
                source: t("detail.weeks.source"),
                unspecified: t("common.unspecified"),
              }}
            />
          ) : (
            <EmptyState
              title={t("detail.weeks.emptyTitle")}
              description={t("detail.weeks.emptyDescription")}
            />
          )}
        </SectionCard>
      </div>
    </main>
  );
}