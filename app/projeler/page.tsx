import { getLocale, getTranslations } from "next-intl/server";
import { requireAnyPermission } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import Link from "next/link";

type ProjectStatus =
  | "draft"
  | "planned"
  | "active"
  | "completed"
  | "archived"
  | "cancelled";

type ProjectRow = {
  id: string;
  title: string;
  title_de: string | null;
  project_type_de: string | null;
  short_description_de: string | null;
  project_type: string | null;
  status: ProjectStatus;
  short_description: string | null;
  start_date: string | null;
  end_date: string | null;
  project_lead_user_id: string | null;
  project_lead_association_member_id: string | null;
  created_at: string;
};

type UserProfileRow = {
  id: string;
  full_name: string | null;
};

type AssociationMemberRow = {
  id: string;
  first_name: string;
  last_name: string;
};

function formatDate(value: string | null, locale: string) {
  if (!value) {
    return null;
  }

  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      dateStyle: "medium",
      timeZone: "Europe/Berlin",
    },
  ).format(new Date(`${value}T12:00:00`));
}

function localizeProjectContent(
  project: ProjectRow,
  locale: string,
): ProjectRow {
  if (locale !== "de") {
    return project;
  }

  return {
    ...project,
    title: project.title_de?.trim() || project.title,
    project_type:
      project.project_type_de?.trim() || project.project_type,
    short_description:
      project.short_description_de?.trim() ||
      project.short_description,
  };
}

function statusClassName(status: ProjectStatus) {
  if (status === "active") {
    return "border-emerald-200 bg-emerald-100 text-emerald-800";
  }

  if (status === "completed") {
    return "border-blue-200 bg-blue-100 text-blue-800";
  }

  if (status === "cancelled") {
    return "border-rose-200 bg-rose-100 text-rose-800";
  }

  if (status === "archived") {
    return "border-slate-200 bg-slate-100 text-slate-700";
  }

  return "border-amber-200 bg-amber-100 text-amber-800";
}

export default async function ProjectsPage() {
  const [currentUser, locale, t] = await Promise.all([
    requireAnyPermission(
      "association.projects.viewAll",
      "association.projects.viewAssigned",
    ),
    getLocale(),
    getTranslations("ProjectsPage"),
  ]);

  const canViewAll = hasPermission(
    currentUser.role,
    "association.projects.viewAll",
  );
  const canCreate = hasPermission(
  currentUser.role,
  "association.projects.create",
);

  let projects: ProjectRow[] = [];

  if (canViewAll) {
    const projectsResponse = await supabaseAdmin
      .from("projects")
      .select(
        "id, title, title_de, project_type, project_type_de, status, short_description, short_description_de, start_date, end_date, project_lead_user_id, project_lead_association_member_id, created_at",
      )
      .order("created_at", { ascending: false });

    if (projectsResponse.error) {
      console.error("[Projeler alÄ±namadÄ±]", {
        message: projectsResponse.error.message,
        code: projectsResponse.error.code,
      });
    } else {
      projects = (projectsResponse.data ?? []) as ProjectRow[];
    }
  } else {
    const membershipResponse = await supabaseAdmin
      .from("project_members")
      .select("project_id")
      .eq("user_id", currentUser.id)
      .eq("is_active", true);

    if (membershipResponse.error) {
      console.error("[Proje atamalarÄ± alÄ±namadÄ±]", {
        message: membershipResponse.error.message,
        code: membershipResponse.error.code,
      });
    } else {
      const projectIds = Array.from(
        new Set(
          (membershipResponse.data ?? []).map(
            (membership) => membership.project_id,
          ),
        ),
      );

      if (projectIds.length > 0) {
        const projectsResponse = await supabaseAdmin
          .from("projects")
          .select(
            "id, title, title_de, project_type, project_type_de, status, short_description, short_description_de, start_date, end_date, project_lead_user_id, project_lead_association_member_id, created_at",
          )
          .in("id", projectIds)
          .order("created_at", { ascending: false });

        if (projectsResponse.error) {
          console.error("[AtanmÄ±ÅŸ projeler alÄ±namadÄ±]", {
            message: projectsResponse.error.message,
            code: projectsResponse.error.code,
          });
        } else {
          projects = (projectsResponse.data ?? []) as ProjectRow[];
        }
      }
    }
  }

  projects = projects.map((project) =>
    localizeProjectContent(project, locale),
  );

  const leadUserIds = Array.from(
    new Set(
      projects
        .map((project) => project.project_lead_user_id)
        .filter((value): value is string => Boolean(value)),
    ),
  );

  const leadMemberIds = Array.from(
    new Set(
      projects
        .map((project) => project.project_lead_association_member_id)
        .filter((value): value is string => Boolean(value)),
    ),
  );

  const [profilesResponse, membersResponse] = await Promise.all([
    leadUserIds.length > 0
      ? supabaseAdmin
          .from("user_profiles")
          .select("id, full_name")
          .in("id", leadUserIds)
      : Promise.resolve({ data: [], error: null }),

    leadMemberIds.length > 0
      ? supabaseAdmin
          .from("association_members")
          .select("id, first_name, last_name")
          .in("id", leadMemberIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const leadUserNames = new Map(
    ((profilesResponse.data ?? []) as UserProfileRow[]).map(
      (profile) => [
        profile.id,
        profile.full_name?.trim() || t("unassigned"),
      ],
    ),
  );

  const leadMemberNames = new Map(
    ((membersResponse.data ?? []) as AssociationMemberRow[]).map(
      (member) => [
        member.id,
        `${member.first_name} ${member.last_name}`.trim(),
      ],
    ),
  );

  const statusLabels: Record<ProjectStatus, string> = {
    draft: t("statuses.draft"),
    planned: t("statuses.planned"),
    active: t("statuses.active"),
    completed: t("statuses.completed"),
    archived: t("statuses.archived"),
    cancelled: t("statuses.cancelled"),
  };

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
  eyebrow={t("eyebrow")}
  title={t("title")}
  description={
    canViewAll
      ? t("descriptionAll")
      : t("descriptionAssigned")
  }
  actions={
    canCreate ? (
      <Link
        href="/projeler/yeni"
        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#1b3140]"
      >
        {t("createButton")}
      </Link>
    ) : undefined
  }
/>
        <SectionCard
          eyebrow={t("listEyebrow")}
          title={t("listTitle")}
          description={t("listDescription", {
            count: projects.length,
          })}
        >
          {projects.length === 0 ? (
            <EmptyState
              title={t("emptyTitle")}
              description={t("emptyDescription")}
            />
          ) : (
            <div className="grid gap-4 xl:grid-cols-2">
              {projects.map((project) => {
                const startDate = formatDate(
                  project.start_date,
                  locale,
                );
                const endDate = formatDate(
                  project.end_date,
                  locale,
                );

                const leadName = project.project_lead_user_id
                  ? leadUserNames.get(
                      project.project_lead_user_id,
                    )
                  : project.project_lead_association_member_id
                    ? leadMemberNames.get(
                        project.project_lead_association_member_id,
                      )
                    : null;

                return (
                  <article
                    key={project.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <h2 className="break-words text-lg font-black text-slate-950">
                          {project.title}
                        </h2>

                        <p className="mt-1 text-sm font-semibold text-slate-500">
                          {project.project_type ||
                            t("typeFallback")}
                        </p>
                      </div>

                      <span
                        className={`inline-flex w-fit shrink-0 rounded-full border px-3 py-1 text-xs font-black ${statusClassName(
                          project.status,
                        )}`}
                      >
                        {statusLabels[project.status]}
                      </span>
                    </div>

                    <p className="mt-4 whitespace-pre-line text-sm leading-6 text-slate-600">
                      {project.short_description ||
                        t("noDescription")}
                    </p>

                    <dl className="mt-5 grid gap-4 border-t border-slate-200 pt-4 text-sm sm:grid-cols-2">
                      <div>
                        <dt className="font-black text-slate-500">
                          {t("leadLabel")}
                        </dt>
                        <dd className="mt-1 font-bold text-slate-800">
                          {leadName || t("unassigned")}
                        </dd>
                      </div>

                      <div>
                        <dt className="font-black text-slate-500">
                          {t("periodLabel")}
                        </dt>
                        <dd className="mt-1 font-bold text-slate-800">
                          {startDate || endDate
                            ? t("dateRange", {
                                start:
                                  startDate ||
                                  t("unknownDate"),
                                end:
                                  endDate ||
                                  t("unknownDate"),
                              })
                            : t("unknownDate")}
                        </dd>
                      </div>
                    </dl>
                    <Link
  href={`/projeler/${project.id}`}
  className="mt-5 inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
>
  {t("detailsButton")}
</Link>
                  </article>
                );
              })}
            </div>
          )}
        </SectionCard>
      </div>
    </main>
  );
}

