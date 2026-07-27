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
  atlasia_reference_academic_year: string | null;
  atlasia_uses_previous_year: boolean;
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
  atlasia_content: string;
  editorial_completion_fields: string[];
  editorial_notes: string | null;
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

export default async function CurriculumDetailPage({
  params,
}: CurriculumDetailPageProps) {
  await requireAnyRole("admin");

  const [{ id }, locale, t] = await Promise.all([
    params,
    getLocale(),
    getTranslations("Curriculum"),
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
        atlasia_reference_academic_year,
        atlasia_uses_previous_year,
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
      `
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
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-black text-slate-700 transition hover:bg-slate-50"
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
          atlasia_content,
          editorial_completion_fields,
          editorial_notes,
          source_reference
        `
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
      description: ageLabel ?? program.age_group_label ?? t("common.unspecified"),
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

  const subjectCards = [
    {
      key: "itikat",
      label: t("subjects.itikat"),
      contentKey: "itikat_content" as const,
      className: "border-sky-200 bg-sky-50",
      labelClassName: "text-sky-800",
    },
    {
      key: "siyer",
      label: t("subjects.siyer"),
      contentKey: "siyer_content" as const,
      className: "border-emerald-200 bg-emerald-50",
      labelClassName: "text-emerald-800",
    },
    {
      key: "ahlak",
      label: t("subjects.ahlak"),
      contentKey: "ahlak_content" as const,
      className: "border-amber-200 bg-amber-50",
      labelClassName: "text-amber-800",
    },
    {
      key: "ibadet",
      label: t("subjects.ibadet"),
      contentKey: "ibadet_content" as const,
      className: "border-violet-200 bg-violet-50",
      labelClassName: "text-violet-800",
    },
  ];

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow={t("detail.header.eyebrow")}
          title={
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="min-w-0 break-words">{program.title}</span>
              <StatusPill tone={statusTone(program.status)}>
                {t(`status.${program.status}`)}
              </StatusPill>
            </div>
          }
          description={t("detail.header.description")}
          actions={
            <Link
              href="/mufredat"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-black text-slate-700 transition hover:border-[#264253]/30 hover:bg-slate-50 hover:text-[#264253]"
            >
              {t("detail.actions.back")}
            </Link>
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
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-black tracking-[0.12em] text-slate-500">
                    {t("detail.calendar.startDate")}
                  </p>
                  <p className="mt-2 text-lg font-black text-slate-950">
                    {formatDate(academicYear.association_start_date, locale)}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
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
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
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
            <div className="space-y-5">
              {weeks.map((week) => {
                const editorialLabels = subjectCards
                  .filter((subject) =>
                    week.editorial_completion_fields.includes(subject.key)
                  )
                  .map((subject) => subject.label)
                  .join(", ");

                return (
                  <article
                    key={week.id}
                    className="overflow-hidden rounded-3xl border border-slate-200 bg-slate-50"
                  >
                    <div className="border-b border-slate-200 bg-white p-5 sm:p-6">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <p className="text-xs font-black tracking-[0.14em] text-[#264253]">
                            {t("detail.weeks.weekNumber", {
                              number: week.week_number,
                            })}
                          </p>
                          <h2 className="mt-2 break-words text-xl font-black text-slate-950 sm:text-2xl">
                            {week.main_theme}
                          </h2>
                        </div>

                        {editorialLabels && (
                          <StatusPill tone="warning">
                            {t("detail.weeks.editorialBadge")}
                          </StatusPill>
                        )}
                      </div>

                      {week.source_reference && (
                        <p className="mt-3 text-xs font-semibold leading-5 text-slate-500">
                          {t("detail.weeks.source")}: {week.source_reference}
                        </p>
                      )}
                    </div>

                    <div className="p-5 sm:p-6">
                      <div className="grid gap-4 md:grid-cols-2">
                        {subjectCards.map((subject) => (
                          <section
                            key={subject.key}
                            className={`rounded-2xl border p-4 sm:p-5 ${subject.className}`}
                          >
                            <h3
                              className={`text-sm font-black tracking-[0.1em] ${subject.labelClassName}`}
                            >
                              {subject.label}
                            </h3>
                            <p className="mt-3 whitespace-pre-line text-sm font-semibold leading-7 text-slate-800">
                              {week[subject.contentKey]}
                            </p>
                          </section>
                        ))}
                      </div>

                      <section className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:p-5">
                        <h3 className="text-sm font-black tracking-[0.1em] text-rose-800">
                          {t("detail.weeks.weeklyHadith")}
                        </h3>
                        <p className="mt-3 text-sm font-semibold leading-7 text-slate-800">
                          {week.weekly_hadith ?? t("common.unspecified")}
                        </p>
                      </section>

                      <details className="mt-4 rounded-2xl border border-slate-200 bg-white">
                        <summary className="cursor-pointer list-none px-4 py-4 text-sm font-black text-slate-700 transition hover:bg-slate-50 sm:px-5">
                          <span className="flex items-center justify-between gap-3">
                            <span>{t("detail.weeks.auxiliaryResources")}</span>
                            <span aria-hidden="true" className="text-xs">
                              ▼
                            </span>
                          </span>
                        </summary>

                        <div className="border-t border-slate-100 px-4 py-4 sm:px-5">
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <h3 className="text-xs font-black tracking-[0.1em] text-slate-500">
                              {t("detail.weeks.atlasia")}
                            </h3>
                            {program.atlasia_uses_previous_year && (
                              <StatusPill tone="violet">
                                {t("detail.weeks.previousYearAtlasia")}
                              </StatusPill>
                            )}
                          </div>
                          <p className="mt-3 text-sm font-semibold leading-7 text-slate-700">
                            {week.atlasia_content}
                          </p>
                        </div>
                      </details>

                      {editorialLabels && (
                        <section className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
                          <h3 className="text-sm font-black text-amber-900">
                            {t("detail.weeks.editorialTitle", {
                              subjects: editorialLabels,
                            })}
                          </h3>
                          <p className="mt-2 text-sm leading-6 text-amber-900/80">
                            {week.editorial_notes ??
                              t("detail.weeks.editorialDescription")}
                          </p>
                        </section>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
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