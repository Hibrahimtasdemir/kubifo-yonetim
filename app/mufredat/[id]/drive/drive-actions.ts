"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAuditLog } from "@/lib/audit";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DRIVE_FOLDER_PATH_PATTERN =
  /^\/drive(?:\/u\/\d+)?\/folders\/([A-Za-z0-9_-]+)\/?$/;

function getField(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function normalizeDriveFolderUrl(value: string) {
  try {
    const url = new URL(value);

    if (
      url.protocol !== "https:" ||
      url.hostname.toLowerCase() !== "drive.google.com"
    ) {
      return null;
    }

    const match = url.pathname.match(DRIVE_FOLDER_PATH_PATTERN);
    const folderId = match?.[1] ?? "";

    if (folderId.length < 10 || folderId.length > 200) {
      return null;
    }

    return {
      folderId,
      folderUrl: "https://drive.google.com/drive/folders/" + folderId,
    };
  } catch {
    return null;
  }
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
