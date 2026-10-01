"use server";

import { redirect } from "next/navigation";
import { requireAnyPermission } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const PROJECT_MEMBER_ROLES = [
  "manager",
  "member",
  "finance",
  "reviewer",
  "viewer",
] as const;

type ProjectMemberRole = (typeof PROJECT_MEMBER_ROLES)[number];

function getString(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim() : "";
}

function redirectWithError(
  projectId: string,
  code: "validation" | "save" | "owner" | "duplicate",
): never {
  redirect(`/projeler/${projectId}/ekip?error=${code}`);
}

async function requireProjectTeamManager(projectId: string) {
  const currentUser = await requireAnyPermission(
    "association.projects.manageAll",
    "association.projects.manageAssigned",
  );

  if (!UUID_PATTERN.test(projectId)) {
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
      .eq("project_id", projectId)
      .eq("user_id", currentUser.id)
      .eq("is_active", true)
      .maybeSingle();

    const projectRole = accessResponse.data?.project_role;

    if (
      accessResponse.error ||
      !["owner", "manager"].includes(projectRole ?? "")
    ) {
      redirect("/yetkisiz");
    }
  }

  return {
    currentUser,
    canManageAll,
  };
}

export async function addProjectMember(formData: FormData) {
  const projectId = getString(formData.get("projectId"));
  const assignee = getString(formData.get("assignee"));
  const projectRole = getString(formData.get("projectRole"));
  const responsibility = getString(
    formData.get("responsibility"),
  );

  const { currentUser } = await requireProjectTeamManager(projectId);

  if (
    !UUID_PATTERN.test(projectId) ||
    !PROJECT_MEMBER_ROLES.includes(
      projectRole as ProjectMemberRole,
    )
  ) {
    redirectWithError(projectId, "validation");
  }

  const separatorIndex = assignee.indexOf(":");
  const assigneeType = assignee.slice(0, separatorIndex);
  const assigneeId = assignee.slice(separatorIndex + 1);

  if (
    !UUID_PATTERN.test(assigneeId) ||
    !["user", "member"].includes(assigneeType)
  ) {
    redirectWithError(projectId, "validation");
  }

  const existingResponse = await supabaseAdmin
    .from("project_members")
    .select("id, user_id, association_member_id")
    .eq("project_id", projectId)
    .eq("is_active", true);

  if (existingResponse.error) {
    redirectWithError(projectId, "save");
  }

  const duplicate = (existingResponse.data ?? []).some(
    (member) =>
      (assigneeType === "user" &&
        member.user_id === assigneeId) ||
      (assigneeType === "member" &&
        member.association_member_id === assigneeId),
  );

  if (duplicate) {
    redirectWithError(projectId, "duplicate");
  }

  if (assigneeType === "user") {
    const userResponse = await supabaseAdmin
      .from("user_profiles")
      .select("id")
      .eq("id", assigneeId)
      .eq("is_active", true)
      .in("role", ["admin", "finance", "teacher"])
      .maybeSingle();

    if (userResponse.error || !userResponse.data) {
      redirectWithError(projectId, "validation");
    }
  } else {
  const memberResponse = await supabaseAdmin
  .from("association_members")
  .select("id")
  .eq("id", assigneeId)
  .eq("status", "active")
  .is("deleted_at", null)
  .maybeSingle();

    if (memberResponse.error || !memberResponse.data) {
      redirectWithError(projectId, "validation");
    }
  }

  const { error } = await supabaseAdmin
    .from("project_members")
    .insert({
      project_id: projectId,
      user_id: assigneeType === "user" ? assigneeId : null,
      association_member_id:
        assigneeType === "member" ? assigneeId : null,
      project_role: projectRole,
      responsibility: responsibility || null,
      is_active: true,
      added_by_user_id: currentUser.id,
    });

  if (error) {
    console.error("[Proje ekip üyesi eklenemedi]", {
      message: error.message,
      code: error.code,
    });

    redirectWithError(projectId, "save");
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "association_project_member_added",
    entityType: "project_member",
    entityId: projectId,
    summary: "Proje ekip üyesi eklendi.",
    metadata: {
      projectRole,
      assigneeType,
    },
  });

  redirect(`/projeler/${projectId}/ekip?success=added`);
}

export async function deactivateProjectMember(formData: FormData) {
  const projectId = getString(formData.get("projectId"));
  const memberId = getString(formData.get("memberId"));

  const { currentUser, canManageAll } =
    await requireProjectTeamManager(projectId);

  if (
    !UUID_PATTERN.test(projectId) ||
    !UUID_PATTERN.test(memberId)
  ) {
    redirectWithError(projectId, "validation");
  }

  const memberResponse = await supabaseAdmin
    .from("project_members")
    .select("id, project_role, is_active")
    .eq("id", memberId)
    .eq("project_id", projectId)
    .maybeSingle();

  if (
    memberResponse.error ||
    !memberResponse.data ||
    !memberResponse.data.is_active
  ) {
    redirectWithError(projectId, "save");
  }

  const memberRole = memberResponse.data.project_role;

  if (memberRole === "owner") {
    redirectWithError(projectId, "owner");
  }

  if (!canManageAll && memberRole === "manager") {
    redirect("/yetkisiz");
  }

  const { error } = await supabaseAdmin
    .from("project_members")
    .update({ is_active: false })
    .eq("id", memberId)
    .eq("project_id", projectId)
    .eq("is_active", true);

  if (error) {
    console.error("[Proje ekip üyesi pasife alınamadı]", {
      message: error.message,
      code: error.code,
    });

    redirectWithError(projectId, "save");
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "association_project_member_deactivated",
    entityType: "project_member",
    entityId: memberId,
    summary: "Proje ekip üyesi pasife alındı.",
    metadata: {
      projectId,
      projectRole: memberRole,
    },
  });

  redirect(`/projeler/${projectId}/ekip?success=deactivated`);
}