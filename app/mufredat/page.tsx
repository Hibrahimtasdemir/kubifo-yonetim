import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { requireAnyPermission } from "@/lib/auth";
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
  sort_order: number;
};

type AcademicYear = {
  label: string;
};

type Relation<T> = T | T[] | null;

type CurriculumProgram = {
  id: string;
  title: string;
  status: ProgramStatus;
  total_weeks: number;
  atlasia_reference_academic_year: string | null;
  atlasia_uses_previous_year: boolean;
  education_levels: Relation<EducationLevel>;
  academic_years: Relation<AcademicYear>;
};

type CurriculumWeekReference = {
  curriculum_program_id: string;
};

type StatCardTone =
  | "slate"
  | "brand"
  | "blue"
  | "emerald"
  | "red"
  | "amber"
  | "violet";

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

export default async function CurriculumListPage() {
  const currentUser = await requireAnyPermission(
    "education.curriculum.manageAll",
    "education.curriculum.manageAssigned",
  );

  if (currentUser.role === "teacher") {
    redirect("/siniflar");
  }

  const [locale, t, programsResponse, weeksResponse] = await Promise.all([
    getLocale(),
    getTranslations("Curriculum"),
    supabaseAdmin
      .from("curriculum_programs")
      .select(
        `
          id,
          title,
          status,
          total_weeks,
          atlasia_reference_academic_year,
          atlasia_uses_previous_year,
          education_levels (
            code,
            name_tr,
            name_de,
            age_label_tr,
            age_label_de,
            sort_order
          ),
          academic_years (
            label
          )
        `
      )
      .order("created_at", { ascending: false }),
    supabaseAdmin
      .from("curriculum_weeks")
      .select("curriculum_program_id"),
  ]);

  const databaseError = programsResponse.error || weeksResponse.error;

  if (databaseError) {
    console.error("[Müfredat listesi alınamadı]", {
      programsError: programsResponse.error,
      weeksError: weeksResponse.error,
    });
  }

  const programs = (programsResponse.data ?? []) as unknown as CurriculumProgram[];
  const weekReferences = (weeksResponse.data ?? []) as CurriculumWeekReference[];

  const weekCounts = new Map<string, number>();

  weekReferences.forEach((week) => {
    weekCounts.set(
      week.curriculum_program_id,
      (weekCounts.get(week.curriculum_program_id) ?? 0) + 1
    );
  });

  const sortedPrograms = [...programs].sort((first, second) => {
    const firstYear = firstRelation(first.academic_years)?.label ?? "";
    const secondYear = firstRelation(second.academic_years)?.label ?? "";

    if (firstYear !== secondYear) {
      return secondYear.localeCompare(firstYear);
    }

    const firstOrder = firstRelation(first.education_levels)?.sort_order ?? 0;
    const secondOrder = firstRelation(second.education_levels)?.sort_order ?? 0;

    return firstOrder - secondOrder;
  });

  const draftCount = programs.filter((program) => program.status === "draft").length;
  const publishedCount = programs.filter(
    (program) => program.status === "published"
  ).length;
  const definedWeekCount = weekReferences.length;

  const summaryCards: {
    title: string;
    value: string;
    description: string;
    tone: StatCardTone;
  }[] = [
    {
      title: t("list.summary.programs.title"),
      value: programs.length.toString(),
      description: t("list.summary.programs.description"),
      tone: "brand",
    },
    {
      title: t("list.summary.drafts.title"),
      value: draftCount.toString(),
      description: t("list.summary.drafts.description"),
      tone: draftCount > 0 ? "amber" : "emerald",
    },
    {
      title: t("list.summary.published.title"),
      value: publishedCount.toString(),
      description: t("list.summary.published.description"),
      tone: publishedCount > 0 ? "emerald" : "slate",
    },
    {
      title: t("list.summary.weeks.title"),
      value: definedWeekCount.toString(),
      description: t("list.summary.weeks.description"),
      tone: "blue",
    },
  ];

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow={t("list.header.eyebrow")}
          title={t("list.header.title")}
          description={t("list.header.description")}
          actions={
            <Link
              href="/donem-yonetimi"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-black text-slate-700 transition hover:border-[#264253]/30 hover:bg-slate-50 hover:text-[#264253]"
            >
              {t("list.actions.termManagement")}
            </Link>
          }
        />

        {databaseError && (
          <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-black">{t("list.databaseError.title")}</p>
            <p className="mt-1 text-sm leading-6">
              {t("list.databaseError.description")}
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
          eyebrow={t("list.section.eyebrow")}
          title={t("list.section.title")}
          description={t("list.section.description")}
        >
          {sortedPrograms.length > 0 ? (
            <div className="grid gap-4 lg:grid-cols-2">
              {sortedPrograms.map((program) => {
                const educationLevel = firstRelation(program.education_levels);
                const academicYear = firstRelation(program.academic_years);
                const definedWeeks = weekCounts.get(program.id) ?? 0;
                const levelName =
                  locale === "de"
                    ? educationLevel?.name_de
                    : educationLevel?.name_tr;
                const ageLabel =
                  locale === "de"
                    ? educationLevel?.age_label_de
                    : educationLevel?.age_label_tr;

                return (
                  <article
                    key={program.id}
                    className="flex min-w-0 flex-col rounded-3xl border border-slate-200 bg-slate-50 p-5 sm:p-6"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <p className="text-xs font-black tracking-[0.14em] text-[#264253]">
                          {levelName ?? t("common.unspecified")}
                        </p>

                        <h2 className="mt-2 break-words text-xl font-black leading-tight text-slate-950 sm:text-2xl">
                          {program.title}
                        </h2>

                        {ageLabel && (
                          <p className="mt-2 text-sm font-semibold text-slate-500">
                            {ageLabel}
                          </p>
                        )}
                      </div>

                      <StatusPill tone={statusTone(program.status)}>
                        {t(`status.${program.status}`)}
                      </StatusPill>
                    </div>

                    <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-2xl border border-slate-200 bg-white p-4">
                        <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                          {t("list.card.academicYear")}
                        </dt>
                        <dd className="mt-2 text-base font-black text-slate-900">
                          {academicYear?.label ?? t("common.unspecified")}
                        </dd>
                      </div>

                      <div className="rounded-2xl border border-slate-200 bg-white p-4">
                        <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                          {t("list.card.weekProgress")}
                        </dt>
                        <dd className="mt-2 text-base font-black text-slate-900">
                          {definedWeeks}/{program.total_weeks}
                        </dd>
                      </div>

                      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:col-span-2">
                        <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                          {t("list.card.atlasiaReference")}
                        </dt>
                        <dd className="mt-2 text-sm font-bold leading-6 text-slate-800">
                          {program.atlasia_reference_academic_year ??
                            t("common.unspecified")}
                          {program.atlasia_uses_previous_year
                            ? ` · ${t("list.card.previousYear")}`
                            : ""}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-5 border-t border-slate-200 pt-5">
                      <Link
                        href={`/mufredat/${program.id}`}
                        className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#264253] px-4 py-2.5 text-sm font-black text-white transition hover:bg-[#1f3644] sm:w-auto"
                      >
                        {t("list.card.open")}
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title={t("list.empty.title")}
              description={t("list.empty.description")}
            />
          )}
        </SectionCard>
      </div>
    </main>
  );
}
