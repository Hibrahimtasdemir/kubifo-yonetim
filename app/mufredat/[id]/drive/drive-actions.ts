"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAuditLog } from "@/lib/audit";
import { requireAnyRole } from "@/lib/auth";
import {
  normalizeDriveFolderUrl,
  parseBulkDriveMappings,
} from "@/lib/curriculum/drive-links";
import { supabaseAdmin } from "@/lib/supabase/admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getField(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function getManagementPath(programId: string) {
  return "/mufredat/" + programId + "/drive";
}

function getStatusPath(
  managementPath: string,
  status: string,
  weekId?: string,
) {
  const noticeId = Date.now().toString(36);
  const fragment = weekId ? "#week-" + weekId : "";

  return (
    managementPath +
    "?status=" +
    encodeURIComponent(status) +
    "&notice=" +
    noticeId +
    fragment
  );
}

function revalidateDrivePages(programId: string) {
  revalidatePath("/mufredat/" + programId);
  revalidatePath(getManagementPath(programId));
  revalidatePath(
    "/siniflar/[id]/mufredat/[weekId]/ders-hazirligi",
    "page",
  );
}

async function getWeek(programId: string, weekId: string) {
  return supabaseAdmin
    .from("curriculum_weeks")
    .select("id, week_number, drive_folder_id")
    .eq("id", weekId)
    .eq("curriculum_program_id", programId)
    .maybeSingle();
}

export async function saveCurriculumWeekDriveLink(formData: FormData) {
  const currentUser = await requireAnyRole("admin");
  const programId = getField(formData, "programId");
  const weekId = getField(formData, "weekId");
  const rawUrl = getField(formData, "driveFolderUrl");

  if (!UUID_PATTERN.test(programId) || !UUID_PATTERN.test(weekId)) {
    redirect("/mufredat");
  }

  const managementPath = getManagementPath(programId);
  const normalized = normalizeDriveFolderUrl(rawUrl);

  if (!normalized) {
    redirect(getStatusPath(managementPath, "invalid-url", weekId));
  }

  const weekResponse = await getWeek(programId, weekId);

  if (weekResponse.error || !weekResponse.data) {
    console.error("[Drive hafta bağlantısı için müfredat haftası bulunamadı]", {
      programId,
      weekId,
      code: weekResponse.error?.code,
      message: weekResponse.error?.message,
    });
    redirect(getStatusPath(managementPath, "context-error"));
  }

  const { data: updatedWeek, error } = await supabaseAdmin
    .from("curriculum_weeks")
    .update({
      drive_folder_url: normalized.folderUrl,
      drive_folder_id: normalized.folderId,
      drive_folder_updated_by_user_id: currentUser.id,
      drive_folder_updated_at: new Date().toISOString(),
    })
    .eq("id", weekId)
    .eq("curriculum_program_id", programId)
    .select("id")
    .maybeSingle();

  if (error || !updatedWeek) {
    console.error("[Drive hafta bağlantısı kaydedilemedi]", {
      programId,
      weekId,
      code: error?.code,
      message: error?.message,
    });
    redirect(getStatusPath(managementPath, "save-error", weekId));
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "curriculum_drive_folder_linked",
    entityType: "curriculum_week",
    entityId: weekId,
    summary: "Müfredat haftasına resmî Drive klasörü bağlandı.",
    metadata: {
      curriculum_program_id: programId,
      week_number: weekResponse.data.week_number,
      drive_folder_changed:
        weekResponse.data.drive_folder_id !== normalized.folderId,
    },
  });

  revalidateDrivePages(programId);
  redirect(getStatusPath(managementPath, "saved", weekId));
}

export async function saveBulkCurriculumWeekDriveLinks(formData: FormData) {
  const currentUser = await requireAnyRole("admin");
  const programId = getField(formData, "programId");
  const rawMappings = getField(formData, "bulkMappings");

  if (!UUID_PATTERN.test(programId)) {
    redirect("/mufredat");
  }

  const managementPath = getManagementPath(programId);
  const weeksResponse = await supabaseAdmin
    .from("curriculum_weeks")
    .select(
      "id, curriculum_program_id, week_number, main_theme, itikat_content, siyer_content, ahlak_content, ibadet_content, weekly_hadith, atlasia_content, editorial_completion_fields, editorial_notes, source_reference, created_at, drive_folder_id",
    )
    .eq("curriculum_program_id", programId)
    .order("week_number");

  if (weeksResponse.error || !weeksResponse.data) {
    console.error("[Toplu Drive eşleştirmesi için haftalar alınamadı]", {
      programId,
      code: weeksResponse.error?.code,
      message: weeksResponse.error?.message,
    });
    redirect(getStatusPath(managementPath, "bulk-save-error"));
  }

  const parsed = parseBulkDriveMappings(
    rawMappings,
    weeksResponse.data.map((week) => week.week_number),
  );

  if (parsed.errors.length > 0 || parsed.rows.length === 0) {
    redirect(getStatusPath(managementPath, "bulk-invalid"));
  }

  const weekByNumber = new Map(
    weeksResponse.data.map((week) => [week.week_number, week]),
  );
  const updatedAt = new Date().toISOString();
  const updateRows = parsed.rows.map((mapping) => {
    const week = weekByNumber.get(mapping.weekNumber);

    if (!week) {
      return null;
    }

    return {
      id: week.id,
      curriculum_program_id: week.curriculum_program_id,
      week_number: week.week_number,
      main_theme: week.main_theme,
      itikat_content: week.itikat_content,
      siyer_content: week.siyer_content,
      ahlak_content: week.ahlak_content,
      ibadet_content: week.ibadet_content,
      weekly_hadith: week.weekly_hadith,
      atlasia_content: week.atlasia_content,
      editorial_completion_fields: week.editorial_completion_fields,
      editorial_notes: week.editorial_notes,
      source_reference: week.source_reference,
      created_at: week.created_at,
      drive_folder_url: mapping.folderUrl,
      drive_folder_id: mapping.folderId,
      drive_folder_updated_by_user_id: currentUser.id,
      drive_folder_updated_at: updatedAt,
    };
  });

  if (updateRows.some((row) => row === null)) {
    redirect(getStatusPath(managementPath, "bulk-invalid"));
  }

  const rowsToSave = updateRows.filter(
    (row): row is NonNullable<typeof row> => row !== null,
  );
  const { data: updatedWeeks, error } = await supabaseAdmin
    .from("curriculum_weeks")
    .upsert(rowsToSave, { onConflict: "id" })
    .select("id");

  if (error || !updatedWeeks || updatedWeeks.length !== rowsToSave.length) {
    console.error("[Drive hafta bağlantıları toplu kaydedilemedi]", {
      programId,
      requestedCount: rowsToSave.length,
      updatedCount: updatedWeeks?.length ?? 0,
      code: error?.code,
      message: error?.message,
    });
    redirect(getStatusPath(managementPath, "bulk-save-error"));
  }

  const changedCount = parsed.rows.filter((mapping) => {
    const week = weekByNumber.get(mapping.weekNumber);
    return week?.drive_folder_id !== mapping.folderId;
  }).length;

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "curriculum_drive_folders_bulk_linked",
    entityType: "curriculum_program",
    entityId: programId,
    summary:
      "Müfredat haftalarının resmî Drive klasörleri toplu olarak bağlandı.",
    metadata: {
      mapped_week_count: parsed.rows.length,
      changed_week_count: changedCount,
      week_numbers: parsed.rows.map((mapping) => mapping.weekNumber),
    },
  });

  revalidateDrivePages(programId);
  redirect(getStatusPath(managementPath, "bulk-saved"));
}

export async function removeCurriculumWeekDriveLink(formData: FormData) {
  const currentUser = await requireAnyRole("admin");
  const programId = getField(formData, "programId");
  const weekId = getField(formData, "weekId");

  if (!UUID_PATTERN.test(programId) || !UUID_PATTERN.test(weekId)) {
    redirect("/mufredat");
  }

  const managementPath = getManagementPath(programId);
  const weekResponse = await getWeek(programId, weekId);

  if (weekResponse.error || !weekResponse.data) {
    console.error("[Drive hafta bağlantısı için müfredat haftası bulunamadı]", {
      programId,
      weekId,
      code: weekResponse.error?.code,
      message: weekResponse.error?.message,
    });
    redirect(getStatusPath(managementPath, "context-error"));
  }

  const { data: updatedWeek, error } = await supabaseAdmin
    .from("curriculum_weeks")
    .update({
      drive_folder_url: null,
      drive_folder_id: null,
      drive_folder_updated_by_user_id: null,
      drive_folder_updated_at: null,
    })
    .eq("id", weekId)
    .eq("curriculum_program_id", programId)
    .select("id")
    .maybeSingle();

  if (error || !updatedWeek) {
    console.error("[Drive hafta bağlantısı kaldırılamadı]", {
      programId,
      weekId,
      code: error?.code,
      message: error?.message,
    });
    redirect(getStatusPath(managementPath, "remove-error", weekId));
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "curriculum_drive_folder_removed",
    entityType: "curriculum_week",
    entityId: weekId,
    summary: "Müfredat haftasının resmî Drive klasörü kaldırıldı.",
    metadata: {
      curriculum_program_id: programId,
      week_number: weekResponse.data.week_number,
      had_drive_folder: Boolean(weekResponse.data.drive_folder_id),
    },
  });

  revalidateDrivePages(programId);
  redirect(getStatusPath(managementPath, "removed", weekId));
}
