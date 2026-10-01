"use server";

import { redirect } from "next/navigation";
import { requireAnyPermission } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const PROJECT_STATUSES = [
  "draft",
  "planned",
  "active",
  "completed",
  "archived",
  "cancelled",
] as const;

type ProjectStatus = (typeof PROJECT_STATUSES)[number];

function getString(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim() : "";
}

function nullable(value: string) {
  return value || null;
}

function redirectWithError(
  projectId: string,
  code: "validation" | "save",
): never {
  redirect(`/projeler/${projectId}/duzenle?error=${code}`);
}

export async function updateProject(formData: FormData) {
  const currentUser = await requireAnyPermission(
    "association.projects.manageAll",
    "association.projects.manageAssigned",
  );

  const projectId = getString(formData.get("projectId"));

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

  const title = getString(formData.get("title"));
  const titleDe = getString(formData.get("titleDe"));

  const projectType = getString(formData.get("projectType"));
  const projectTypeDe = getString(formData.get("projectTypeDe"));

  const status = getString(formData.get("status"));

  const shortDescription = getString(
    formData.get("shortDescription"),
  );
  const shortDescriptionDe = getString(
    formData.get("shortDescriptionDe"),
  );

  const description = getString(formData.get("description"));
  const descriptionDe = getString(formData.get("descriptionDe"));

  const objectives = getString(formData.get("objectives"));
  const objectivesDe = getString(formData.get("objectivesDe"));

  const targetGroup = getString(formData.get("targetGroup"));
  const targetGroupDe = getString(formData.get("targetGroupDe"));

  const location = getString(formData.get("location"));
  const locationDe = getString(formData.get("locationDe"));

  const partnerOrganizations = getString(
    formData.get("partnerOrganizations"),
  );
  const partnerOrganizationsDe = getString(
    formData.get("partnerOrganizationsDe"),
  );

  const startDate = getString(formData.get("startDate"));
  const endDate = getString(formData.get("endDate"));

  if (
    !title ||
    title.length > 180 ||
    titleDe.length > 180 ||
    !PROJECT_STATUSES.includes(status as ProjectStatus)
  ) {
    redirectWithError(projectId, "validation");
  }

  if (
    startDate &&
    endDate &&
    new Date(`${endDate}T00:00:00Z`) <
      new Date(`${startDate}T00:00:00Z`)
  ) {
    redirectWithError(projectId, "validation");
  }

  const { error } = await supabaseAdmin
    .from("projects")
    .update({
      title,
      title_de: nullable(titleDe),

      project_type: nullable(projectType),
      project_type_de: nullable(projectTypeDe),

      status,

      short_description: nullable(shortDescription),
      short_description_de: nullable(shortDescriptionDe),

      description: nullable(description),
      description_de: nullable(descriptionDe),

      objectives: nullable(objectives),
      objectives_de: nullable(objectivesDe),

      target_group: nullable(targetGroup),
      target_group_de: nullable(targetGroupDe),

      location: nullable(location),
      location_de: nullable(locationDe),

      partner_organizations: nullable(partnerOrganizations),
      partner_organizations_de: nullable(partnerOrganizationsDe),

      start_date: nullable(startDate),
      end_date: nullable(endDate),
    })
    .eq("id", projectId);

  if (error) {
    console.error("[Proje güncellenemedi]", {
      message: error.message,
      code: error.code,
    });

    redirectWithError(projectId, "save");
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "association_project_updated",
    entityType: "project",
    entityId: projectId,
    summary: "Proje güncellendi.",
    metadata: {
      status,
    },
  });

  redirect(`/projeler/${projectId}`);
}