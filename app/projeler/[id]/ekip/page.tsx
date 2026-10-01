import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireAnyPermission } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import SubmitButton from "@/components/ui/SubmitButton";
import ToastNotification from "@/components/ui/ToastNotification";
import {
  addProjectMember,
  deactivateProjectMember,
} from "./actions";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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
  role: string;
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
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

export default async function ProjectTeamPage({
  params,
  searchParams,
}: Props) {
  const [{ id }, query, currentUser, t] = await Promise.all([
    params,
    searchParams,
    requireAnyPermission(
      "association.projects.manageAll",
      "association.projects.manageAssigned",
    ),
    getTranslations("ProjectsTeamPage"),
  ]);

  if (!UUID_PATTERN.test(id)) {
    redirect("/projeler");
  }

  const canManageAll = hasPermission(
    currentUser.role,
    "association.projects.manageAll",
  );

  if (!canManageAll) {
    const accessResponse = await supabaseAdmin
      .from("project_members")
      .select("project_role")
      .eq("project_id", id)
      .eq("user_id", currentUser.id)
      .eq("is_active", true)
      .maybeSingle();

    if (
      accessResponse.error ||
      !accessResponse.data ||
      !["owner", "manager"].includes(
        accessResponse.data.project_role,
      )
    ) {
      redirect("/yetkisiz");
    }
  }

  const projectResponse = await supabaseAdmin
    .from("projects")
    .select("id, title")
    .eq("id", id)
    .maybeSingle();

  if (projectResponse.error || !projectResponse.data) {
    notFound();
  }

  const project = projectResponse.data as ProjectRow;

  const [
    membersResponse,
    usersResponse,
    associationMembersResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("project_members")
      .select(
        "id, user_id, association_member_id, project_role, responsibility, is_active",
      )
      .eq("project_id", id)
      .eq("is_active", true)
      .order("created_at", { ascending: true }),

    supabaseAdmin
      .from("user_profiles")
      .select("id, full_name, role")
      .eq("is_active", true)
      .in("role", ["admin", "finance", "teacher"])
      .order("full_name", { ascending: true }),

    supabaseAdmin
      .from("association_members")
      .select("id, first_name, last_name")
      .eq("status", "active")
      .is("deleted_at", null)
      .order("first_name", { ascending: true }),
  ]);

  if (membersResponse.error) {
    console.error("[Proje ekip üyeleri alınamadı]", {
      message: membersResponse.error.message,
      code: membersResponse.error.code,
    });
  }

  if (usersResponse.error) {
    console.error("[Proje kullanıcı adayları alınamadı]", {
      message: usersResponse.error.message,
      code: usersResponse.error.code,
    });
  }

  if (associationMembersResponse.error) {
    console.error("[Proje dernek üyesi adayları alınamadı]", {
      message: associationMembersResponse.error.message,
      code: associationMembersResponse.error.code,
    });
  }

  const members = (membersResponse.data ??
    []) as ProjectMemberRow[];

  const users = (usersResponse.data ??
    []) as UserProfileRow[];

  const associationMembers = (associationMembersResponse.data ??
    []) as AssociationMemberRow[];

  const assignedUserIds = new Set(
    members
      .map((member) => member.user_id)
      .filter((value): value is string => Boolean(value)),
  );

  const assignedAssociationMemberIds = new Set(
    members
      .map((member) => member.association_member_id)
      .filter((value): value is string => Boolean(value)),
  );

  const availableUsers = users.filter(
    (user) => !assignedUserIds.has(user.id),
  );

  const availableAssociationMembers =
    associationMembers.filter(
      (member) =>
        !assignedAssociationMemberIds.has(member.id),
    );

  const roleLabels: Record<ProjectRole, string> = {
    owner: t("roles.owner"),
    manager: t("roles.manager"),
    member: t("roles.member"),
    finance: t("roles.finance"),
    reviewer: t("roles.reviewer"),
    viewer: t("roles.viewer"),
  };

  const userNames = new Map(
    users.map((user) => [
      user.id,
      user.full_name?.trim() || t("unnamedUser"),
    ]),
  );

  const associationMemberNames = new Map(
    associationMembers.map((member) => [
      member.id,
      `${member.first_name} ${member.last_name}`.trim(),
    ]),
  );

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1300px]">
        <PageHeader
          eyebrow={t("eyebrow")}
          title={project.title}
          description={t("description")}
          actions={
            <Link
              href={`/projeler/${project.id}`}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-center text-sm font-bold text-slate-700 transition hover:bg-slate-50 sm:w-auto"
            >
              {t("back")}
            </Link>
          }
        />

        <div className="space-y-3">
          {query.success === "added" && (
            <ToastNotification
              type="success"
              title={t("toast.successTitle")}
              description={t("success.added")}
            />
          )}

          {query.success === "deactivated" && (
            <ToastNotification
              type="success"
              title={t("toast.successTitle")}
              description={t("success.deactivated")}
            />
          )}

          {query.error === "validation" && (
            <ToastNotification
              type="error"
              title={t("toast.errorTitle")}
              description={t("errors.validation")}
            />
          )}

          {query.error === "save" && (
            <ToastNotification
              type="error"
              title={t("toast.errorTitle")}
              description={t("errors.save")}
            />
          )}

          {query.error === "owner" && (
            <ToastNotification
              type="warning"
              title={t("toast.errorTitle")}
              description={t("errors.owner")}
            />
          )}

          {query.error === "duplicate" && (
            <ToastNotification
              type="warning"
              title={t("toast.errorTitle")}
              description={t("errors.duplicate")}
            />
          )}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <SectionCard
            eyebrow={t("addEyebrow")}
            title={t("addTitle")}
            description={t("addDescription")}
          >
            <form action={addProjectMember} className="space-y-5">
              <input
                type="hidden"
                name="projectId"
                value={project.id}
              />

              <div>
                <label
                  htmlFor="assignee"
                  className="block text-sm font-black text-slate-700"
                >
                  {t("assigneeLabel")}
                </label>

                <select
                  id="assignee"
                  name="assignee"
                  required
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                >
                  <option value="">
                    {t("selectAssignee")}
                  </option>

                  {availableUsers.length > 0 && (
                    <optgroup label={t("usersGroup")}>
                      {availableUsers.map((user) => (
                        <option
                          key={`user-${user.id}`}
                          value={`user:${user.id}`}
                        >
                          {user.full_name || t("unnamedUser")}
                        </option>
                      ))}
                    </optgroup>
                  )}

                  {availableAssociationMembers.length > 0 && (
                    <optgroup label={t("membersGroup")}>
                      {availableAssociationMembers.map(
                        (member) => (
                          <option
                            key={`member-${member.id}`}
                            value={`member:${member.id}`}
                          >
                            {member.first_name}{" "}
                            {member.last_name}
                          </option>
                        ),
                      )}
                    </optgroup>
                  )}
                </select>

                {availableUsers.length === 0 &&
                  availableAssociationMembers.length === 0 && (
                    <p className="mt-2 break-words text-sm font-semibold leading-6 text-slate-500">
                      {t("noCandidates")}
                    </p>
                  )}
              </div>

              <div>
                <label
                  htmlFor="projectRole"
                  className="block text-sm font-black text-slate-700"
                >
                  {t("roleLabel")}
                </label>

                <select
                  id="projectRole"
                  name="projectRole"
                  defaultValue="member"
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                >
                  <option value="manager">
                    {t("roles.manager")}
                  </option>
                  <option value="member">
                    {t("roles.member")}
                  </option>
                  <option value="finance">
                    {t("roles.finance")}
                  </option>
                  <option value="reviewer">
                    {t("roles.reviewer")}
                  </option>
                  <option value="viewer">
                    {t("roles.viewer")}
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="responsibility"
                  className="block text-sm font-black text-slate-700"
                >
                  {t("responsibilityLabel")}
                </label>

                <textarea
                  id="responsibility"
                  name="responsibility"
                  rows={4}
                  placeholder={t("responsibilityPlaceholder")}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-semibold leading-6 text-slate-800 outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                />
              </div>

              <SubmitButton
                fullWidth
                pendingText={t("addPending")}
                className="!bg-[#264253] !text-white hover:!bg-[#1b3140]"
              >
                {t("addButton")}
              </SubmitButton>
            </form>
          </SectionCard>

          <SectionCard
            eyebrow={t("teamEyebrow")}
            title={t("teamTitle")}
            description={t("teamDescription")}
          >
            {members.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm font-semibold leading-6 text-slate-500">
                {t("emptyTeam")}
              </p>
            ) : (
              <div className="space-y-3">
                {members.map((member) => {
                  const name = member.user_id
                    ? userNames.get(member.user_id)
                    : member.association_member_id
                      ? associationMemberNames.get(
                          member.association_member_id,
                        )
                      : t("unnamedMember");

                  return (
                    <article
                      key={member.id}
                      className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50 p-4 transition hover:-translate-y-0.5 hover:border-slate-300 hover:bg-white hover:shadow-md sm:p-5"
                    >
                      <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-base font-black text-slate-950">
                            {name}
                          </p>

                          <p className="mt-2 inline-flex max-w-full break-words rounded-full border border-[#cbd9df] bg-[#edf5f7] px-3 py-1 text-xs font-black text-[#264253]">
                            {roleLabels[member.project_role]}
                          </p>

                          {member.responsibility && (
                            <p className="mt-4 break-words whitespace-pre-line text-sm leading-6 text-slate-600">
                              {member.responsibility}
                            </p>
                          )}
                        </div>

                        {member.project_role === "owner" ? (
                          <span className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-xl bg-slate-200 px-3 py-2 text-center text-xs font-bold text-slate-600">
                            {t("ownerProtected")}
                          </span>
                        ) : (
                          <form
                            action={deactivateProjectMember}
                            className="w-full sm:w-auto"
                          >
                            <input
                              type="hidden"
                              name="projectId"
                              value={project.id}
                            />

                            <input
                              type="hidden"
                              name="memberId"
                              value={member.id}
                            />

                            <SubmitButton
                              variant="danger"
                              fullWidth
                              pendingText={t("deactivatePending")}
                            >
                              {t("deactivate")}
                            </SubmitButton>
                          </form>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </SectionCard>
        </div>
      </div>
    </main>
  );
}