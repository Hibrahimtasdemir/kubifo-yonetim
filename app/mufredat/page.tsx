import { getActivePortalRole } from "@/lib/active-portal-view";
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

function getProgressPercentage(definedWeeks: number, totalWeeks: number) {
  if (totalWeeks <= 0) {
    return 0;
  }

  return Math.min(Math.round((definedWeeks / totalWeeks) * 100), 100);
}

export default async function CurriculumListPage() {
  const currentUser = await requireAnyPermission(
    "education.curriculum.manageAll",
    "education.curriculum.manageAssigned",
  );

  const activeRole = await getActivePortalRole(currentUser);

  if (activeRole === "teacher") {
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
        `,
      )
      .order("created_at", { ascending: false }),
    supabaseAdmin.from("curriculum_weeks").select("curriculum_program_id"),
  ]);

  const databaseError = programsResponse.error || weeksResponse.error;

  if (databaseError) {
    console.error("[Müfredat listesi alınamadı]", {
      programsError: programsResponse.error,
      weeksError: weeksResponse.error,
    });
  }

  const programs = (programsResponse.data ??
    []) as unknown as CurriculumProgram[];
  const weekReferences = (weeksResponse.data ?? []) as CurriculumWeekReference[];
  const weekCounts = new Map<string, number>();

  weekReferences.forEach((week) => {
    weekCounts.set(
      week.curriculum_program_id,
      (weekCounts.get(week.curriculum_program_id) ?? 0) + 1,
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

  const draftCount = programs.filter(
    (program) => program.status === "draft",
  ).length;
  const publishedCount = programs.filter(
    (program) => program.status === "published",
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
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#264253]/25 bg-[#edf4f7] px-4 py-2.5 text-sm font-black text-[#264253] transition hover:border-[#264253]/40 hover:bg-[#dfecef] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15"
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
            <div className="grid gap-5 lg:grid-cols-2">
              {sortedPrograms.map((program) => {
                const educationLevel = firstRelation(program.education_levels);
                const academicYear = firstRelation(program.academic_years);
                const definedWeeks = weekCounts.get(program.id) ?? 0;
                const progressPercentage = getProgressPercentage(
                  definedWeeks,
                  program.total_weeks,
                );
                const isComplete =
                  program.total_weeks > 0 &&
                  definedWeeks >= program.total_weeks;
                const levelName =
                  locale === "de"
                    ? educationLevel?.name_de
                    : educationLevel?.name_tr;
                return (
                  <article
                    key={program.id}
                    className="group flex min-w-0 flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:border-[#264253]/25 hover:shadow-md"
                  >
                    <div className="flex flex-1 flex-col p-5 sm:p-6">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex rounded-full border border-[#264253]/15 bg-[#edf4f7] px-2.5 py-1 text-[11px] font-black tracking-[0.1em] text-[#264253]">
                              {levelName ?? t("common.unspecified")}
                            </span>

                          </div>

                          <h2 className="mt-3 break-words text-xl font-black leading-tight text-slate-950 sm:text-2xl">
                            {program.title}
                          </h2>
                        </div>

                        <StatusPill
                          tone={statusTone(program.status)}
                          className="shrink-0 self-start whitespace-nowrap"
                        >
                          {t(`status.${program.status}`)}
                        </StatusPill>
                      </div>

                      <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                        <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                          <dt className="text-[11px] font-black tracking-[0.12em] text-slate-500">
                            {t("list.card.academicYear")}
                          </dt>
                          <dd className="mt-2 text-lg font-black text-slate-950">
                            {academicYear?.label ?? t("common.unspecified")}
                          </dd>
                        </div>

                        <div
                          className={`rounded-2xl border p-4 ${
                            isComplete
                              ? "border-emerald-200 bg-emerald-50/70"
                              : "border-amber-200 bg-amber-50/70"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <dt
                                className={`text-[11px] font-black tracking-[0.12em] ${
                                  isComplete
                                    ? "text-emerald-700"
                                    : "text-amber-700"
                                }`}
                              >
                                {t("list.card.weekProgress")}
                              </dt>
                              <dd
                                className={`mt-2 text-lg font-black ${
                                  isComplete
                                    ? "text-emerald-950"
                                    : "text-amber-950"
                                }`}
                              >
                                {definedWeeks}/{program.total_weeks}
                              </dd>
                            </div>

                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-black ${
                                isComplete
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              %{progressPercentage}
                            </span>
                          </div>

                          <div
                            className={`mt-3 h-2 overflow-hidden rounded-full ${
                              isComplete ? "bg-emerald-100" : "bg-amber-100"
                            }`}
                            role="progressbar"
                            aria-valuemin={0}
                            aria-valuemax={program.total_weeks}
                            aria-valuenow={Math.min(
                              definedWeeks,
                              program.total_weeks,
                            )}
                            aria-label={t("list.card.weekProgress")}
                          >
                            <div
                              className={`h-full rounded-full transition-all ${
                                isComplete
                                  ? "bg-emerald-500"
                                  : "bg-amber-500"
                              }`}
                              style={{ width: `${progressPercentage}%` }}
                            />
                          </div>
                        </div>
                      </dl>
                    </div>

                    <div className="border-t border-slate-200 bg-slate-50/70 px-5 py-4 sm:px-6">
                      <Link
                        href={`/mufredat/${program.id}`}
                        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#264253] px-4 py-2.5 text-sm font-black text-white transition hover:bg-[#1f3644] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/20 sm:w-auto"
                      >
                        {t("list.card.open")}
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M5 12h14" />
                          <path d="m13 6 6 6-6 6" />
                        </svg>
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
