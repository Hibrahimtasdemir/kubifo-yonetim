import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireAnyPermission } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type ProjectStatus =
  | "draft"
  | "planned"
  | "active"
  | "completed"
  | "archived"
  | "cancelled";

type ProjectRole =
  | "owner"
  | "manager"
  | "member"
  | "finance"
  | "reviewer"
  | "viewer";

type ProjectRow = {
  id: string;
  title: string;
  title_de: string | null;
  project_type_de: string | null;
  short_description_de: string | null;
  description_de: string | null;
  objectives_de: string | null;
  target_group_de: string | null;
  location_de: string | null;
  partner_organizations_de: string | null;
  project_type: string | null;
  status: ProjectStatus;
  short_description: string | null;
  description: string | null;
  objectives: string | null;
  target_group: string | null;
  location: string | null;
  partner_organizations: string | null;
  start_date: string | null;
  end_date: string | null;
  project_lead_user_id: string | null;
  project_lead_association_member_id: string | null;
  created_at: string;
};

type ProjectMemberRow = {
  id: string;
  user_id: string | null;
  association_member_id: string | null;
  project_role: ProjectRole;
  responsibility: string | null;
  is_active: boolean;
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

type Props = {
  params: Promise<{
    id: string;
  }>;
};

type InfoTileProps = {
  label: string;
  children: ReactNode;
};

function InfoTile({ label, children }: InfoTileProps) {
  return (
    <div className="min-w-0 rounded-2xl border border-slate-300 bg-white p-4 shadow-[0_4px_14px_rgba(38,66,83,0.07)] transition duration-200 hover:-translate-y-0.5 hover:border-[#8faab8] hover:shadow-[0_8px_22px_rgba(38,66,83,0.11)] motion-reduce:transform-none">
      <p className="break-words text-[11px] font-black uppercase tracking-[0.14em] text-[#5d7280]">
        {label}
      </p>

      <div className="mt-3 min-w-0 break-words text-[15px] font-black leading-6 text-[#1d3542]">
        {children}
      </div>
    </div>
  );
}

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
    description:
      project.description_de?.trim() || project.description,
    objectives:
      project.objectives_de?.trim() || project.objectives,
    target_group:
      project.target_group_de?.trim() || project.target_group,
    location:
      project.location_de?.trim() || project.location,
    partner_organizations:
      project.partner_organizations_de?.trim() ||
      project.partner_organizations,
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

export default async function ProjectDetailPage({ params }: Props) {
  const [{ id }, currentUser, locale, t] = await Promise.all([
    params,
    requireAnyPermission(
      "association.projects.viewAll",
      "association.projects.viewAssigned",
    ),
    getLocale(),
    getTranslations("ProjectsDetailPage"),
  ]);

  if (!UUID_PATTERN.test(id)) {
    notFound();
  }

  const canViewAll = hasPermission(
    currentUser.role,
    "association.projects.viewAll",
  );

  const projectResponse = await supabaseAdmin
    .from("projects")
    .select(
      "id, title, title_de, project_type, project_type_de, status, short_description, short_description_de, description, description_de, objectives, objectives_de, target_group, target_group_de, location, location_de, partner_organizations, partner_organizations_de, start_date, end_date, project_lead_user_id, project_lead_association_member_id, created_at",
    )
    .eq("id", id)
    .maybeSingle();

  if (projectResponse.error || !projectResponse.data) {
    notFound();
  }

  const project = localizeProjectContent(
    projectResponse.data as ProjectRow,
    locale,
  );

  if (!canViewAll) {
    const accessResponse = await supabaseAdmin
      .from("project_members")
      .select("id")
      .eq("project_id", id)
      .eq("user_id", currentUser.id)
      .eq("is_active", true)
      .maybeSingle();

    if (accessResponse.error || !accessResponse.data) {
      notFound();
    }
  }

  const membersResponse = await supabaseAdmin
    .from("project_members")
    .select(
      "id, user_id, association_member_id, project_role, responsibility, is_active",
    )
    .eq("project_id", id)
    .eq("is_active", true)
    .order("created_at", { ascending: true });

  if (membersResponse.error) {
    console.error("[Proje ekibi alÄ±namadÄ±]", {
      message: membersResponse.error.message,
      code: membersResponse.error.code,
    });
  }

  const members = (membersResponse.data ??
    []) as ProjectMemberRow[];

  const userIds = new Set<string>();
  const associationMemberIds = new Set<string>();

  if (project.project_lead_user_id) {
    userIds.add(project.project_lead_user_id);
  }

  if (project.project_lead_association_member_id) {
    associationMemberIds.add(
      project.project_lead_association_member_id,
    );
  }

  for (const member of members) {
    if (member.user_id) {
      userIds.add(member.user_id);
    }

    if (member.association_member_id) {
      associationMemberIds.add(member.association_member_id);
    }
  }

  let userProfiles: UserProfileRow[] = [];
  let associationMembers: AssociationMemberRow[] = [];

  if (userIds.size > 0) {
    const response = await supabaseAdmin
      .from("user_profiles")
      .select("id, full_name")
      .in("id", Array.from(userIds));

    userProfiles = (response.data ??
      []) as UserProfileRow[];
  }

  if (associationMemberIds.size > 0) {
    const response = await supabaseAdmin
      .from("association_members")
      .select("id, first_name, last_name")
      .in("id", Array.from(associationMemberIds));

    associationMembers = (response.data ??
      []) as AssociationMemberRow[];
  }

  const userNames = new Map(
    userProfiles.map((profile) => [
      profile.id,
      profile.full_name?.trim() || t("unnamedUser"),
    ]),
  );

  const associationMemberNames = new Map(
    associationMembers.map((member) => [
      member.id,
      `${member.first_name} ${member.last_name}`.trim(),
    ]),
  );

  const getMemberName = (member: ProjectMemberRow) => {
    if (member.user_id) {
      return userNames.get(member.user_id) ?? t("unnamedUser");
    }

    if (member.association_member_id) {
      return (
        associationMemberNames.get(member.association_member_id) ??
        t("unnamedMember")
      );
    }

    return t("unnamedMember");
  };

  const leadName = project.project_lead_user_id
    ? userNames.get(project.project_lead_user_id)
    : project.project_lead_association_member_id
      ? associationMemberNames.get(
          project.project_lead_association_member_id,
        )
      : null;

  const canEdit =
    hasPermission(
      currentUser.role,
      "association.projects.manageAll",
    ) ||
    (hasPermission(
      currentUser.role,
      "association.projects.manageAssigned",
    ) &&
      members.some(
        (member) =>
          member.user_id === currentUser.id &&
          ["owner", "manager"].includes(member.project_role),
      ));

  const statusLabels: Record<ProjectStatus, string> = {
    draft: t("statuses.draft"),
    planned: t("statuses.planned"),
    active: t("statuses.active"),
    completed: t("statuses.completed"),
    archived: t("statuses.archived"),
    cancelled: t("statuses.cancelled"),
  };

  const roleLabels: Record<ProjectRole, string> = {
    owner: t("memberRoles.owner"),
    manager: t("memberRoles.manager"),
    member: t("memberRoles.member"),
    finance: t("memberRoles.finance"),
    reviewer: t("memberRoles.reviewer"),
    viewer: t("memberRoles.viewer"),
  };

  const startDate = formatDate(project.start_date, locale);
  const endDate = formatDate(project.end_date, locale);

  const memberPreviewNames = members
    .map(getMemberName)
    .filter(Boolean)
    .slice(0, 3);

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
  eyebrow={t("eyebrow")}
  title={project.title}
  description={
    project.short_description || t("noShortDescription")
  }
  actionsWidthClassName="lg:max-w-none"
  actions={
    <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:justify-end">
      {canEdit && (
        <Link
          href={`/projeler/${project.id}/ekip`}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#00845f] px-4 py-3 text-center text-sm font-bold leading-5 text-white shadow-sm transition hover:bg-[#006b4d] hover:shadow-md sm:w-auto"
        >
          {t("manageTeamButton")}
        </Link>
      )}

      {canEdit && (
        <Link
          href={`/projeler/${project.id}/duzenle`}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#264253] px-4 py-3 text-center text-sm font-bold leading-5 text-white shadow-sm transition hover:bg-[#1b3140] hover:shadow-md sm:w-auto"
        >
          {t("editButton")}
        </Link>
      )}

      <Link
        href={`/projeler/${project.id}/belgeler`}
        className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#3f647a] px-4 py-3 text-center text-sm font-bold leading-5 text-white shadow-sm transition hover:bg-[#315267] hover:shadow-md sm:w-auto"
      >
        {t("documentsButton")}
      </Link>

      <Link
        href={`/projeler/${project.id}/cikti`}
        className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#d9695d] px-4 py-3 text-center text-sm font-bold leading-5 text-white shadow-sm transition hover:bg-[#bd574d] hover:shadow-md sm:w-auto"
      >
        {t("exportButton")}
      </Link>

      <Link
        href="/projeler"
        className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-[#9fb3bf] bg-white px-4 py-3 text-center text-sm font-black leading-5 text-[#264253] shadow-sm transition hover:border-[#264253] hover:bg-[#edf4f7] sm:w-auto"
      >
        {t("back")}
      </Link>
    </div>
  }
/>

        <div className="grid gap-6 lg:grid-cols-3">
          <SectionCard
            eyebrow={t("summaryEyebrow")}
            title={t("summaryTitle")}
            className="lg:col-span-2"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <InfoTile label={t("statusLabel")}>
                <span
                  className={`inline-flex rounded-full border px-3 py-1 text-xs font-black ${statusClassName(
                    project.status,
                  )}`}
                >
                  {statusLabels[project.status]}
                </span>
              </InfoTile>

              <InfoTile label={t("typeLabel")}>
                {project.project_type || t("notProvided")}
              </InfoTile>

              <InfoTile label={t("leadLabel")}>
                {leadName || t("unassigned")}
              </InfoTile>

              <InfoTile label={t("periodLabel")}>
                {startDate || endDate
                  ? t("dateRange", {
                      start: startDate || t("unknownDate"),
                      end: endDate || t("unknownDate"),
                    })
                  : t("unknownDate")}
              </InfoTile>
            </div>
          </SectionCard>

          <SectionCard
            eyebrow={t("teamEyebrow")}
            title={t("teamTitle")}
            description={t("teamDescription")}
          >
            <div className="flex flex-col gap-5">
              <div>
                <p className="text-5xl font-black tracking-tight text-[#264253]">
                  {members.length}
                </p>

                <p className="mt-1 text-sm font-semibold text-slate-500">
                  {t("teamCount", {
                    count: members.length,
                  })}
                </p>
              </div>

              {memberPreviewNames.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {memberPreviewNames.map((name, index) => (
                    <span
                      key={`${name}-${index}`}
                      className="max-w-full break-words rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700"
                    >
                      {name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </SectionCard>
        </div>

        <SectionCard
          className="mt-6"
          eyebrow={t("contentEyebrow")}
          title={t("contentTitle")}
          description={t("contentDescription")}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <h2 className="break-words text-sm font-black text-slate-700">
                {t("descriptionLabel")}
              </h2>

              <p className="mt-3 break-words whitespace-pre-line text-sm leading-7 text-slate-700">
                {project.description || t("notProvided")}
              </p>
            </div>

            <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <h2 className="break-words text-sm font-black text-slate-700">
                {t("objectivesLabel")}
              </h2>

              <p className="mt-3 break-words whitespace-pre-line text-sm leading-7 text-slate-700">
                {project.objectives || t("notProvided")}
              </p>
            </div>

            <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <h2 className="break-words text-sm font-black text-slate-700">
                {t("targetGroupLabel")}
              </h2>

              <p className="mt-3 break-words whitespace-pre-line text-sm leading-7 text-slate-700">
                {project.target_group || t("notProvided")}
              </p>
            </div>

            <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <h2 className="break-words text-sm font-black text-slate-700">
                {t("locationLabel")}
              </h2>

              <p className="mt-3 break-words whitespace-pre-line text-sm leading-7 text-slate-700">
                {project.location || t("notProvided")}
              </p>
            </div>

            <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:col-span-2">
              <h2 className="break-words text-sm font-black text-slate-700">
                {t("partnersLabel")}
              </h2>

              <p className="mt-3 break-words whitespace-pre-line text-sm leading-7 text-slate-700">
                {project.partner_organizations || t("notProvided")}
              </p>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          className="mt-6"
          eyebrow={t("membersEyebrow")}
          title={t("membersTitle")}
          description={t("membersDescription")}
        >
          {members.length === 0 ? (
            <EmptyState
              title={t("membersEmptyTitle")}
              description={t("membersEmptyDescription")}
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {members.map((member) => (
                <article
                  key={member.id}
                  className="min-w-0 rounded-2xl border border-slate-300 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-[#8faab8] hover:shadow-md motion-reduce:transform-none"
                >
                  <p className="break-words text-base font-black text-slate-950">
                    {getMemberName(member)}
                  </p>

                  <p className="mt-2 inline-flex max-w-full break-words rounded-full border border-[#cbd9df] bg-[#edf5f7] px-3 py-1 text-xs font-black text-[#264253]">
                    {roleLabels[member.project_role]}
                  </p>

                  {member.responsibility && (
                    <p className="mt-4 break-words whitespace-pre-line text-sm leading-6 text-slate-600">
                      {member.responsibility}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </main>
  );
}

