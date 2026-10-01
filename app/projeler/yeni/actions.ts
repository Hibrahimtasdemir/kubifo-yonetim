"use server";

import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { supabaseAdmin } from "@/lib/supabase/admin";

function getString(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim() : "";
}

function nullable(value: string) {
  return value || null;
}

function redirectWithError(code: "validation" | "save"): never {
  redirect(`/projeler/yeni?error=${code}`);
}

export async function createProject(formData: FormData) {
  const currentUser = await requirePermission(
    "association.projects.create",
  );

  const title = getString(formData.get("title"));
  const titleDe = getString(formData.get("titleDe"));

  const projectType = getString(formData.get("projectType"));
  const projectTypeDe = getString(formData.get("projectTypeDe"));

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
  const lead = getString(formData.get("lead"));

  if (
    !title ||
    title.length > 180 ||
    titleDe.length > 180
  ) {
    redirectWithError("validation");
  }

  if (
    startDate &&
    endDate &&
    new Date(`${endDate}T00:00:00Z`) <
      new Date(`${startDate}T00:00:00Z`)
  ) {
    redirectWithError("validation");
  }

  let leadUserId: string | null = null;
  let leadAssociationMemberId: string | null = null;

  if (lead.startsWith("user:")) {
    leadUserId = lead.slice("user:".length);

    const { data: profile } = await supabaseAdmin
      .from("user_profiles")
      .select("id, role, is_active")
      .eq("id", leadUserId)
      .maybeSingle();

    if (
      !profile ||
      !profile.is_active ||
      !["admin", "finance", "teacher"].includes(profile.role)
    ) {
      redirectWithError("validation");
    }
  } else if (lead.startsWith("member:")) {
    leadAssociationMemberId = lead.slice("member:".length);

    const { data: member } = await supabaseAdmin
      .from("association_members")
      .select("id")
      .eq("id", leadAssociationMemberId)
      .eq("status", "active")
      .is("deleted_at", null)
      .maybeSingle();

    if (!member) {
      redirectWithError("validation");
    }
  } else if (lead) {
    redirectWithError("validation");
  }

  const { data: project, error: projectError } =
    await supabaseAdmin
      .from("projects")
      .insert({
        title,
        title_de: nullable(titleDe),

        project_type: nullable(projectType),
        project_type_de: nullable(projectTypeDe),

        status: "draft",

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

        project_lead_user_id: leadUserId,
        project_lead_association_member_id:
          leadAssociationMemberId,
        created_by_user_id: currentUser.id,
      })
      .select("id")
      .single();

  if (projectError || !project) {
    console.error("[Proje oluşturulamadı]", {
      message: projectError?.message,
      code: projectError?.code,
    });

    redirectWithError("save");
  }

  type ProjectMemberInsert = {
    project_id: string;
    user_id: string | null;
    association_member_id: string | null;
    project_role: "owner" | "manager";
    responsibility: string | null;
    is_active: boolean;
    added_by_user_id: string;
  };

  const memberRows: ProjectMemberInsert[] = [
    {
      project_id: project.id,
      user_id: currentUser.id,
      association_member_id: null,
      project_role: "owner",
      responsibility: null,
      is_active: true,
      added_by_user_id: currentUser.id,
    },
  ];

  if (leadUserId && leadUserId !== currentUser.id) {
    memberRows.push({
      project_id: project.id,
      user_id: leadUserId,
      association_member_id: null,
      project_role: "manager",
      responsibility: null,
      is_active: true,
      added_by_user_id: currentUser.id,
    });
  }

  if (leadAssociationMemberId) {
    memberRows.push({
      project_id: project.id,
      user_id: null,
      association_member_id: leadAssociationMemberId,
      project_role: "manager",
      responsibility: null,
      is_active: true,
      added_by_user_id: currentUser.id,
    });
  }

  const membersError = await supabaseAdmin
    .from("project_members")
    .insert(memberRows);

  if (membersError.error) {
    await supabaseAdmin
      .from("projects")
      .delete()
      .eq("id", project.id);

    console.error("[Proje ekibi oluşturulamadı]", {
      message: membersError.error.message,
      code: membersError.error.code,
    });

    redirectWithError("save");
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "association_project_created",
    entityType: "project",
    entityId: project.id,
    summary: "Proje oluşturuldu.",
    metadata: {
      status: "draft",
      leadType: leadUserId
        ? "user"
        : leadAssociationMemberId
          ? "association_member"
          : "none",
    },
  });

  redirect("/projeler");
}