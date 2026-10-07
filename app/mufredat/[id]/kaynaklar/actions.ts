"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAuditLog } from "@/lib/audit";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const SUBJECT_AREAS = [
  "general",
  "itikat",
  "siyer",
  "ahlak",
  "ibadet",
] as const;

type SubjectArea = (typeof SUBJECT_AREAS)[number];

function getField(formData: FormData, name: string) {
  const value = formData.get(name);

  return typeof value === "string" ? value.trim() : "";
}

function isValidUuid(value: string) {
  return UUID_PATTERN.test(value);
}

function isSubjectArea(value: string): value is SubjectArea {
  return SUBJECT_AREAS.includes(value as SubjectArea);
}

function parseSortOrder(value: string) {
  if (!/^\d{1,3}$/.test(value)) {
    return null;
  }

  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 999) {
    return null;
  }

  return parsed;
}

function getManagementPath(programId: string) {
  return `/mufredat/${programId}/kaynaklar`;
}

function getStatusPath(
  programId: string,
  weekId: string,
  status: string,
) {
  const notice = Date.now().toString(36);

  return `${getManagementPath(programId)}?week=${encodeURIComponent(
    weekId,
  )}&status=${encodeURIComponent(status)}&notice=${notice}#resource-mapping`;
}

function revalidateResourceMappingPages(programId: string) {
  revalidatePath(`/mufredat/${programId}`);
  revalidatePath(getManagementPath(programId));

  revalidatePath(
    "/siniflar/[id]/mufredat",
    "page",
  );

  revalidatePath(
    "/siniflar/[id]/mufredat/[weekId]/ders-hazirligi",
    "page",
  );
}

async function getWeekContext(
  programId: string,
  weekId: string,
) {
  return supabaseAdmin
    .from("curriculum_weeks")
    .select(
      "id, curriculum_program_id, week_number, main_theme",
    )
    .eq("id", weekId)
    .eq("curriculum_program_id", programId)
    .maybeSingle();
}

async function getCentralResource(resourceId: string) {
  return supabaseAdmin
    .from("education_resources")
    .select(
      "id, title, visibility, approval_status, status",
    )
    .eq("id", resourceId)
    .eq("visibility", "central")
    .eq("approval_status", "approved")
    .eq("status", "active")
    .maybeSingle();
}

export async function addCurriculumWeekResourceLink(
  formData: FormData,
) {
  const currentUser = await requireAnyRole("admin");

  const programId = getField(formData, "programId");
  const weekId = getField(formData, "weekId");
  const resourceId = getField(
    formData,
    "educationResourceId",
  );
  const subjectArea = getField(formData, "subjectArea");
  const usageNote = getField(formData, "usageNote");
  const sortOrderRaw = getField(formData, "sortOrder");

  if (
    !isValidUuid(programId) ||
    !isValidUuid(weekId) ||
    !isValidUuid(resourceId)
  ) {
    redirect("/mufredat");
  }

  if (!isSubjectArea(subjectArea)) {
    redirect(
      getStatusPath(
        programId,
        weekId,
        "invalid-subject",
      ),
    );
  }

  if (usageNote.length > 1500) {
    redirect(
      getStatusPath(
        programId,
        weekId,
        "note-too-long",
      ),
    );
  }

  const sortOrder = parseSortOrder(sortOrderRaw);

  if (sortOrder === null) {
    redirect(
      getStatusPath(
        programId,
        weekId,
        "invalid-sort-order",
      ),
    );
  }

  const [weekResponse, resourceResponse] =
    await Promise.all([
      getWeekContext(programId, weekId),
      getCentralResource(resourceId),
    ]);

  if (
    weekResponse.error ||
    !weekResponse.data
  ) {
    console.error(
      "[Müfredat kaynak eşleştirmesi için hafta bulunamadı]",
      {
        programId,
        weekId,
        code: weekResponse.error?.code,
        message: weekResponse.error?.message,
      },
    );

    redirect(
      getStatusPath(
        programId,
        weekId,
        "week-not-found",
      ),
    );
  }

  if (
    resourceResponse.error ||
    !resourceResponse.data
  ) {
    console.error(
      "[Müfredat kaynak eşleştirmesi için kaynak bulunamadı]",
      {
        resourceId,
        code: resourceResponse.error?.code,
        message: resourceResponse.error?.message,
      },
    );

    redirect(
      getStatusPath(
        programId,
        weekId,
        "resource-not-available",
      ),
    );
  }

  const insertResponse = await supabaseAdmin
    .from("curriculum_week_resource_links")
    .insert({
      curriculum_week_id: weekId,
      education_resource_id: resourceId,
      subject_area: subjectArea,
      usage_note: usageNote || null,
      sort_order: sortOrder,
      created_by_user_id: currentUser.id,
    })
    .select("id")
    .single();

  if (insertResponse.error) {
    if (insertResponse.error.code === "23505") {
      redirect(
        getStatusPath(
          programId,
          weekId,
          "already-linked",
        ),
      );
    }

    console.error(
      "[Müfredat kaynak eşleştirmesi kaydedilemedi]",
      {
        programId,
        weekId,
        resourceId,
        code: insertResponse.error.code,
        message: insertResponse.error.message,
        details: insertResponse.error.details,
      },
    );

    redirect(
      getStatusPath(
        programId,
        weekId,
        "save-failed",
      ),
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "curriculum_week_resource_linked",
    entityType: "curriculum_week_resource_link",
    entityId: insertResponse.data.id,
    summary: `${weekResponse.data.week_number}. haftaya merkezi kaynak bağlandı: ${resourceResponse.data.title}.`,
    metadata: {
      curriculum_program_id: programId,
      curriculum_week_id: weekId,
      week_number: weekResponse.data.week_number,
      education_resource_id: resourceId,
      subject_area: subjectArea,
      sort_order: sortOrder,
    },
  });

  revalidateResourceMappingPages(programId);

  redirect(
    getStatusPath(
      programId,
      weekId,
      "linked",
    ),
  );
}

export async function updateCurriculumWeekResourceLink(
  formData: FormData,
) {
  const currentUser = await requireAnyRole("admin");

  const programId = getField(formData, "programId");
  const weekId = getField(formData, "weekId");
  const linkId = getField(formData, "linkId");
  const subjectArea = getField(formData, "subjectArea");
  const usageNote = getField(formData, "usageNote");
  const sortOrder = parseSortOrder(
    getField(formData, "sortOrder"),
  );

  if (
    !isValidUuid(programId) ||
    !isValidUuid(weekId) ||
    !isValidUuid(linkId)
  ) {
    redirect("/mufredat");
  }

  if (!isSubjectArea(subjectArea)) {
    redirect(
      getStatusPath(
        programId,
        weekId,
        "invalid-subject",
      ),
    );
  }

  if (usageNote.length > 1500) {
    redirect(
      getStatusPath(
        programId,
        weekId,
        "note-too-long",
      ),
    );
  }

  if (sortOrder === null) {
    redirect(
      getStatusPath(
        programId,
        weekId,
        "invalid-sort-order",
      ),
    );
  }

  const [weekResponse, linkResponse] =
    await Promise.all([
      getWeekContext(programId, weekId),
      supabaseAdmin
        .from("curriculum_week_resource_links")
        .select(
          "id, curriculum_week_id, education_resource_id, subject_area, sort_order",
        )
        .eq("id", linkId)
        .eq("curriculum_week_id", weekId)
        .maybeSingle(),
    ]);

  if (
    weekResponse.error ||
    !weekResponse.data ||
    linkResponse.error ||
    !linkResponse.data
  ) {
    redirect(
      getStatusPath(
        programId,
        weekId,
        "mapping-not-found",
      ),
    );
  }

  const resourceResponse = await supabaseAdmin
    .from("education_resources")
    .select("id, title")
    .eq(
      "id",
      linkResponse.data.education_resource_id,
    )
    .maybeSingle();

  const updateResponse = await supabaseAdmin
    .from("curriculum_week_resource_links")
    .update({
      subject_area: subjectArea,
      usage_note: usageNote || null,
      sort_order: sortOrder,
    })
    .eq("id", linkId)
    .eq("curriculum_week_id", weekId);

  if (updateResponse.error) {
    if (updateResponse.error.code === "23505") {
      redirect(
        getStatusPath(
          programId,
          weekId,
          "already-linked",
        ),
      );
    }

    console.error(
      "[Müfredat kaynak eşleştirmesi güncellenemedi]",
      {
        linkId,
        code: updateResponse.error.code,
        message: updateResponse.error.message,
      },
    );

    redirect(
      getStatusPath(
        programId,
        weekId,
        "update-failed",
      ),
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "curriculum_week_resource_updated",
    entityType: "curriculum_week_resource_link",
    entityId: linkId,
    summary: `${weekResponse.data.week_number}. hafta kaynak eşleştirmesi güncellendi: ${
      resourceResponse.data?.title ?? "Kaynak"
    }.`,
    metadata: {
      curriculum_program_id: programId,
      curriculum_week_id: weekId,
      education_resource_id:
        linkResponse.data.education_resource_id,
      previous_subject_area:
        linkResponse.data.subject_area,
      subject_area: subjectArea,
      previous_sort_order:
        linkResponse.data.sort_order,
      sort_order: sortOrder,
    },
  });

  revalidateResourceMappingPages(programId);

  redirect(
    getStatusPath(
      programId,
      weekId,
      "updated",
    ),
  );
}

export async function removeCurriculumWeekResourceLink(
  formData: FormData,
) {
  const currentUser = await requireAnyRole("admin");

  const programId = getField(formData, "programId");
  const weekId = getField(formData, "weekId");
  const linkId = getField(formData, "linkId");

  if (
    !isValidUuid(programId) ||
    !isValidUuid(weekId) ||
    !isValidUuid(linkId)
  ) {
    redirect("/mufredat");
  }

  const [weekResponse, linkResponse] =
    await Promise.all([
      getWeekContext(programId, weekId),
      supabaseAdmin
        .from("curriculum_week_resource_links")
        .select(
          "id, curriculum_week_id, education_resource_id, subject_area",
        )
        .eq("id", linkId)
        .eq("curriculum_week_id", weekId)
        .maybeSingle(),
    ]);

  if (
    weekResponse.error ||
    !weekResponse.data ||
    linkResponse.error ||
    !linkResponse.data
  ) {
    redirect(
      getStatusPath(
        programId,
        weekId,
        "mapping-not-found",
      ),
    );
  }

  const resourceResponse = await supabaseAdmin
    .from("education_resources")
    .select("id, title")
    .eq(
      "id",
      linkResponse.data.education_resource_id,
    )
    .maybeSingle();

  const deleteResponse = await supabaseAdmin
    .from("curriculum_week_resource_links")
    .delete()
    .eq("id", linkId)
    .eq("curriculum_week_id", weekId);

  if (deleteResponse.error) {
    console.error(
      "[Müfredat kaynak eşleştirmesi kaldırılamadı]",
      {
        linkId,
        code: deleteResponse.error.code,
        message: deleteResponse.error.message,
      },
    );

    redirect(
      getStatusPath(
        programId,
        weekId,
        "remove-failed",
      ),
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "curriculum_week_resource_removed",
    entityType: "curriculum_week_resource_link",
    entityId: linkId,
    summary: `${weekResponse.data.week_number}. haftadan merkezi kaynak kaldırıldı: ${
      resourceResponse.data?.title ?? "Kaynak"
    }.`,
    metadata: {
      curriculum_program_id: programId,
      curriculum_week_id: weekId,
      week_number: weekResponse.data.week_number,
      education_resource_id:
        linkResponse.data.education_resource_id,
      subject_area: linkResponse.data.subject_area,
    },
  });

  revalidateResourceMappingPages(programId);

  redirect(
    getStatusPath(
      programId,
      weekId,
      "removed",
    ),
  );
}