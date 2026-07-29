"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireClassLessonPreparationAccess } from "@/lib/auth";
import {
  ACCEPTED_LESSON_RESOURCE_MIME_TYPES,
  LESSON_PLAN_MIME_TYPES,
  LESSON_RESOURCE_BUCKET,
  MAX_LESSON_RESOURCE_BYTES,
  inferLessonResourceType,
  isLessonResourceCategory,
  isLessonResourceTopicTag,
  type LessonResourceCategory,
} from "@/lib/curriculum/lesson-preparation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const FILE_MIME_BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
};

type LessonContext = {
  currentUser: Awaited<
    ReturnType<typeof requireClassLessonPreparationAccess>
  >;
  assignment: {
    id: string;
    class_id: string;
    curriculum_program_id: string;
  };
  week: {
    id: string;
    week_number: number;
  };
};

type ResourceActionResult =
  | { ok: true }
  | { ok: false; code: string };

type UploadTicketResult =
  | {
      ok: true;
      path: string;
      token: string;
      contentType: string;
    }
  | { ok: false; code: string };

function isValidUuid(value: string) {
  return UUID_PATTERN.test(value);
}

function normalizeNullableText(value: string) {
  const normalized = value.trim();

  return normalized || null;
}

function getFileExtension(fileName: string) {
  const parts = fileName.toLowerCase().split(".");

  return parts.length > 1 ? parts.pop() ?? "" : "";
}

function normalizeFileMimeType(mimeType: string, fileName: string) {
  const normalizedMime = mimeType.trim().toLowerCase();

  if (normalizedMime) {
    return normalizedMime;
  }

  return FILE_MIME_BY_EXTENSION[getFileExtension(fileName)] ?? "";
}

function sanitizeFileName(fileName: string) {
  const extension = getFileExtension(fileName);
  const withoutExtension = extension
    ? fileName.slice(0, -(extension.length + 1))
    : fileName;
  const safeBase = withoutExtension
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
  const fallbackBase = safeBase || "kaynak";

  return extension
    ? `${fallbackBase}.${extension.replace(/[^a-z0-9]/g, "").slice(0, 10)}`
    : fallbackBase;
}

function isValidExternalUrl(value: string) {
  try {
    const url = new URL(value);

    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function isYouTubeUrl(value: string) {
  try {
    const host = new URL(value).hostname.toLowerCase();

    return (
      host === "youtu.be" ||
      host === "youtube.com" ||
      host.endsWith(".youtube.com")
    );
  } catch {
    return false;
  }
}

function lessonPreparationPath(classId: string, weekId: string) {
  return `/siniflar/${classId}/mufredat/${weekId}/ders-hazirligi`;
}

function revalidateLessonPreparation(classId: string, weekId: string) {
  revalidatePath(lessonPreparationPath(classId, weekId));
  revalidatePath(`/siniflar/${classId}/mufredat`);
  revalidatePath("/dashboard");
}

async function getLessonContext(
  classId: string,
  weekId: string,
): Promise<LessonContext | null> {
  if (!isValidUuid(classId) || !isValidUuid(weekId)) {
    return null;
  }

  const currentUser = await requireClassLessonPreparationAccess(classId);

  const assignmentResponse = await supabaseAdmin
    .from("class_curriculum_assignments")
    .select("id, class_id, curriculum_program_id")
    .eq("class_id", classId)
    .eq("is_active", true)
    .maybeSingle();

  if (assignmentResponse.error || !assignmentResponse.data) {
    console.error("[Ders hazırlığı müfredat ataması bulunamadı]", {
      classId,
      message: assignmentResponse.error?.message,
      code: assignmentResponse.error?.code,
    });

    return null;
  }

  const weekResponse = await supabaseAdmin
    .from("curriculum_weeks")
    .select("id, week_number")
    .eq("id", weekId)
    .eq(
      "curriculum_program_id",
      assignmentResponse.data.curriculum_program_id,
    )
    .maybeSingle();

  if (weekResponse.error || !weekResponse.data) {
    console.error("[Ders hazırlığı müfredat haftası bulunamadı]", {
      classId,
      weekId,
      message: weekResponse.error?.message,
      code: weekResponse.error?.code,
    });

    return null;
  }

  return {
    currentUser,
    assignment: assignmentResponse.data,
    week: weekResponse.data,
  };
}

async function ensurePreparation(context: LessonContext) {
  const preparationResponse = await supabaseAdmin
    .from("class_curriculum_week_preparations")
    .select("id")
    .eq("class_curriculum_assignment_id", context.assignment.id)
    .eq("curriculum_week_id", context.week.id)
    .maybeSingle();

  if (preparationResponse.error) {
    throw preparationResponse.error;
  }

  if (preparationResponse.data) {
    return preparationResponse.data.id;
  }

  const insertResponse = await supabaseAdmin
    .from("class_curriculum_week_preparations")
    .insert({
      class_curriculum_assignment_id: context.assignment.id,
      curriculum_week_id: context.week.id,
      status: "draft",
      created_by_user_id: context.currentUser.id,
      last_updated_by_user_id: context.currentUser.id,
    })
    .select("id")
    .single();

  if (!insertResponse.error && insertResponse.data) {
    return insertResponse.data.id;
  }

  if (insertResponse.error?.code === "23505") {
    const concurrentResponse = await supabaseAdmin
      .from("class_curriculum_week_preparations")
      .select("id")
      .eq("class_curriculum_assignment_id", context.assignment.id)
      .eq("curriculum_week_id", context.week.id)
      .single();

    if (!concurrentResponse.error && concurrentResponse.data) {
      return concurrentResponse.data.id;
    }
  }

  throw insertResponse.error ?? new Error("Preparation create failed");
}

function isAcceptedMimeType(
  mimeType: string,
  resourceCategory: LessonResourceCategory,
) {
  if (resourceCategory === "lesson_plan") {
    return LESSON_PLAN_MIME_TYPES.includes(
      mimeType as (typeof LESSON_PLAN_MIME_TYPES)[number],
    );
  }

  return ACCEPTED_LESSON_RESOURCE_MIME_TYPES.includes(
    mimeType as (typeof ACCEPTED_LESSON_RESOURCE_MIME_TYPES)[number],
  );
}

export async function createLessonResourceUploadTicket(input: {
  classId: string;
  weekId: string;
  resourceCategory: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
}): Promise<UploadTicketResult> {
  const {
    classId,
    weekId,
    resourceCategory,
    fileName,
    mimeType,
    fileSizeBytes,
  } = input;

  if (
    !isValidUuid(classId) ||
    !isValidUuid(weekId) ||
    !isLessonResourceCategory(resourceCategory)
  ) {
    return { ok: false, code: "invalid-context" };
  }

  if (!fileName.trim() || fileName.length > 255) {
    return { ok: false, code: "invalid-file-name" };
  }

  if (
    !Number.isInteger(fileSizeBytes) ||
    fileSizeBytes < 1 ||
    fileSizeBytes > MAX_LESSON_RESOURCE_BYTES
  ) {
    return { ok: false, code: "invalid-file-size" };
  }

  const normalizedMimeType = normalizeFileMimeType(mimeType, fileName);

  if (!isAcceptedMimeType(normalizedMimeType, resourceCategory)) {
    return {
      ok: false,
      code:
        resourceCategory === "lesson_plan"
          ? "unsupported-plan-file-type"
          : "unsupported-file-type",
    };
  }

  const context = await getLessonContext(classId, weekId);

  if (!context) {
    return { ok: false, code: "context-missing" };
  }

  try {
    await ensurePreparation(context);
  } catch (error) {
    console.error("[Dosya yükleme hazırlığı oluşturulamadı]", error);
    return { ok: false, code: "preparation-create-failed" };
  }

  const storagePath = [
    classId,
    context.assignment.id,
    weekId,
    resourceCategory,
    `${randomUUID()}-${sanitizeFileName(fileName)}`,
  ].join("/");

  const signedUploadResponse = await supabaseAdmin.storage
    .from(LESSON_RESOURCE_BUCKET)
    .createSignedUploadUrl(storagePath, { upsert: false });

  if (
    signedUploadResponse.error ||
    !signedUploadResponse.data?.token ||
    !signedUploadResponse.data.path
  ) {
    console.error("[Ders kaynağı yükleme bileti oluşturulamadı]", {
      message: signedUploadResponse.error?.message,
      storagePath,
    });

    return { ok: false, code: "upload-ticket-failed" };
  }

  return {
    ok: true,
    path: signedUploadResponse.data.path,
    token: signedUploadResponse.data.token,
    contentType: normalizedMimeType,
  };
}

export async function finalizeLessonResourceUpload(input: {
  classId: string;
  weekId: string;
  resourceCategory: string;
  topicTag: string;
  storagePath: string;
  title: string;
  usageNote: string;
  originalFileName: string;
  mimeType: string;
  fileSizeBytes: number;
}): Promise<ResourceActionResult> {
  const {
    classId,
    weekId,
    resourceCategory,
    topicTag,
    storagePath,
    title,
    usageNote,
    originalFileName,
    mimeType,
    fileSizeBytes,
  } = input;

  if (
    !isValidUuid(classId) ||
    !isValidUuid(weekId) ||
    !isLessonResourceCategory(resourceCategory) ||
    !isLessonResourceTopicTag(topicTag)
  ) {
    return { ok: false, code: "invalid-context" };
  }

  const normalizedTitle = title.trim() || originalFileName.trim();
  const normalizedNote = usageNote.trim();
  const normalizedMimeType = normalizeFileMimeType(
    mimeType,
    originalFileName,
  );

  if (!normalizedTitle || normalizedTitle.length > 200) {
    return { ok: false, code: "invalid-title" };
  }

  if (normalizedNote.length > 1500) {
    return { ok: false, code: "note-too-long" };
  }

  if (
    !originalFileName.trim() ||
    originalFileName.length > 255 ||
    !Number.isInteger(fileSizeBytes) ||
    fileSizeBytes < 1 ||
    fileSizeBytes > MAX_LESSON_RESOURCE_BYTES ||
    !isAcceptedMimeType(normalizedMimeType, resourceCategory)
  ) {
    return { ok: false, code: "invalid-file" };
  }

  const context = await getLessonContext(classId, weekId);

  if (!context) {
    return { ok: false, code: "context-missing" };
  }

  const requiredPrefix = `${classId}/${context.assignment.id}/${weekId}/${resourceCategory}/`;

  if (!storagePath.startsWith(requiredPrefix)) {
    return { ok: false, code: "invalid-storage-path" };
  }

  let preparationId: string;

  try {
    preparationId = await ensurePreparation(context);
  } catch (error) {
    console.error("[Ders hazırlığı kaydı oluşturulamadı]", error);
    return { ok: false, code: "preparation-create-failed" };
  }

  const resourceType = inferLessonResourceType(
    normalizedMimeType,
    originalFileName,
  );

  if (
    resourceCategory === "lesson_plan" &&
    !["pdf", "word"].includes(resourceType)
  ) {
    return { ok: false, code: "unsupported-plan-file-type" };
  }

  let resourceId: string | null = null;
  let oldStoragePath: string | null = null;

  if (resourceCategory === "lesson_plan") {
    const existingPlanResponse = await supabaseAdmin
      .from("class_curriculum_week_preparation_resources")
      .select("id, storage_path")
      .eq("preparation_id", preparationId)
      .eq("resource_category", "lesson_plan")
      .maybeSingle();

    if (existingPlanResponse.error) {
      return { ok: false, code: "metadata-save-failed" };
    }

    if (existingPlanResponse.data) {
      oldStoragePath = existingPlanResponse.data.storage_path;
      resourceId = existingPlanResponse.data.id;

      const updateResponse = await supabaseAdmin
        .from("class_curriculum_week_preparation_resources")
        .update({
          section_id: null,
          resource_kind: "file",
          resource_type: resourceType,
          resource_category: "lesson_plan",
          topic_tag: "general",
          title: normalizedTitle,
          external_url: null,
          storage_bucket: LESSON_RESOURCE_BUCKET,
          storage_path: storagePath,
          original_file_name: originalFileName.trim(),
          mime_type: normalizedMimeType,
          file_size_bytes: fileSizeBytes,
          usage_note: null,
          created_by_user_id: context.currentUser.id,
        })
        .eq("id", resourceId);

      if (updateResponse.error) {
        await supabaseAdmin.storage
          .from(LESSON_RESOURCE_BUCKET)
          .remove([storagePath]);
        return { ok: false, code: "metadata-save-failed" };
      }
    }
  }

  if (!resourceId) {
    const insertResponse = await supabaseAdmin
      .from("class_curriculum_week_preparation_resources")
      .insert({
        preparation_id: preparationId,
        section_id: null,
        resource_kind: "file",
        resource_type: resourceType,
        resource_category: resourceCategory,
        topic_tag: resourceCategory === "lesson_plan" ? "general" : topicTag,
        title: normalizedTitle,
        storage_bucket: LESSON_RESOURCE_BUCKET,
        storage_path: storagePath,
        original_file_name: originalFileName.trim(),
        mime_type: normalizedMimeType,
        file_size_bytes: fileSizeBytes,
        usage_note:
          resourceCategory === "lesson_plan"
            ? null
            : normalizeNullableText(normalizedNote),
        created_by_user_id: context.currentUser.id,
      })
      .select("id")
      .single();

    if (insertResponse.error || !insertResponse.data) {
      console.error("[Yüklenen ders kaynağı kaydedilemedi]", {
        message: insertResponse.error?.message,
        code: insertResponse.error?.code,
        details: insertResponse.error?.details,
      });

      await supabaseAdmin.storage
        .from(LESSON_RESOURCE_BUCKET)
        .remove([storagePath]);

      return { ok: false, code: "metadata-save-failed" };
    }

    resourceId = insertResponse.data.id;
  }

  const preparationUpdate =
    resourceCategory === "lesson_plan"
      ? {
          status: "completed",
          last_updated_by_user_id: context.currentUser.id,
          completed_by_user_id: context.currentUser.id,
          completed_at: new Date().toISOString(),
        }
      : {
          last_updated_by_user_id: context.currentUser.id,
        };

  const preparationUpdateResponse = await supabaseAdmin
    .from("class_curriculum_week_preparations")
    .update(preparationUpdate)
    .eq("id", preparationId);

  if (preparationUpdateResponse.error) {
    console.error("[Ders hazırlığı durumu güncellenemedi]", {
      message: preparationUpdateResponse.error.message,
      code: preparationUpdateResponse.error.code,
    });
  }

  if (oldStoragePath && oldStoragePath !== storagePath) {
    const oldFileDeleteResponse = await supabaseAdmin.storage
      .from(LESSON_RESOURCE_BUCKET)
      .remove([oldStoragePath]);

    if (oldFileDeleteResponse.error) {
      console.error("[Eski ders planı dosyası silinemedi]", {
        path: oldStoragePath,
        message: oldFileDeleteResponse.error.message,
      });
    }
  }

  await createAuditLog({
    actorUserId: context.currentUser.id,
    action:
      resourceCategory === "lesson_plan"
        ? "curriculum_lesson_preparation_saved"
        : "curriculum_lesson_resource_added",
    entityType:
      resourceCategory === "lesson_plan"
        ? "curriculum_lesson_preparation"
        : "curriculum_lesson_resource",
    entityId: resourceId,
    summary:
      resourceCategory === "lesson_plan"
        ? `${context.week.week_number}. hafta ders planı yüklendi: ${normalizedTitle}.`
        : `${context.week.week_number}. haftaya yardımcı kaynak eklendi: ${normalizedTitle}.`,
    metadata: {
      classId,
      curriculumWeekId: weekId,
      weekNumber: context.week.week_number,
      resourceCategory,
      resourceType,
      topicTag,
      originalFileName: originalFileName.trim(),
      fileSizeBytes,
    },
  });

  revalidateLessonPreparation(classId, weekId);
  return { ok: true };
}

export async function addExternalLessonResource(input: {
  classId: string;
  weekId: string;
  resourceType: string;
  topicTag: string;
  title: string;
  url: string;
  usageNote: string;
}): Promise<ResourceActionResult> {
  const {
    classId,
    weekId,
    resourceType,
    topicTag,
    title,
    url,
    usageNote,
  } = input;

  if (
    !isValidUuid(classId) ||
    !isValidUuid(weekId) ||
    !isLessonResourceTopicTag(topicTag)
  ) {
    return { ok: false, code: "invalid-context" };
  }

  if (!["website", "youtube"].includes(resourceType)) {
    return { ok: false, code: "invalid-resource-type" };
  }

  const normalizedTitle = title.trim();
  const normalizedUrl = url.trim();
  const normalizedNote = usageNote.trim();

  if (!normalizedTitle || normalizedTitle.length > 200) {
    return { ok: false, code: "invalid-title" };
  }

  if (
    !isValidExternalUrl(normalizedUrl) ||
    normalizedUrl.length > 2000 ||
    (resourceType === "youtube" && !isYouTubeUrl(normalizedUrl))
  ) {
    return { ok: false, code: "invalid-url" };
  }

  if (normalizedNote.length > 1500) {
    return { ok: false, code: "note-too-long" };
  }

  const context = await getLessonContext(classId, weekId);

  if (!context) {
    return { ok: false, code: "context-missing" };
  }

  let preparationId: string;

  try {
    preparationId = await ensurePreparation(context);
  } catch (error) {
    console.error("[Bağlantı kaynağı hazırlığı oluşturulamadı]", error);
    return { ok: false, code: "preparation-create-failed" };
  }

  const insertResponse = await supabaseAdmin
    .from("class_curriculum_week_preparation_resources")
    .insert({
      preparation_id: preparationId,
      section_id: null,
      resource_kind: "external_link",
      resource_type: resourceType,
      resource_category: "supporting_resource",
      topic_tag: topicTag,
      title: normalizedTitle,
      external_url: normalizedUrl,
      usage_note: normalizeNullableText(normalizedNote),
      created_by_user_id: context.currentUser.id,
    })
    .select("id")
    .single();

  if (insertResponse.error || !insertResponse.data) {
    console.error("[Ders bağlantısı kaydedilemedi]", {
      message: insertResponse.error?.message,
      code: insertResponse.error?.code,
      details: insertResponse.error?.details,
    });

    return { ok: false, code: "metadata-save-failed" };
  }

  await supabaseAdmin
    .from("class_curriculum_week_preparations")
    .update({ last_updated_by_user_id: context.currentUser.id })
    .eq("id", preparationId);

  await createAuditLog({
    actorUserId: context.currentUser.id,
    action: "curriculum_lesson_resource_added",
    entityType: "curriculum_lesson_resource",
    entityId: insertResponse.data.id,
    summary: `${context.week.week_number}. haftaya bağlantı kaynağı eklendi: ${normalizedTitle}.`,
    metadata: {
      classId,
      curriculumWeekId: weekId,
      weekNumber: context.week.week_number,
      resourceType,
      topicTag,
      url: normalizedUrl,
    },
  });

  revalidateLessonPreparation(classId, weekId);
  return { ok: true };
}

export async function deleteLessonPreparationResource(input: {
  classId: string;
  weekId: string;
  resourceId: string;
}): Promise<ResourceActionResult> {
  const { classId, weekId, resourceId } = input;

  if (
    !isValidUuid(classId) ||
    !isValidUuid(weekId) ||
    !isValidUuid(resourceId)
  ) {
    return { ok: false, code: "invalid-context" };
  }

  const context = await getLessonContext(classId, weekId);

  if (!context) {
    return { ok: false, code: "context-missing" };
  }

  const resourceResponse = await supabaseAdmin
    .from("class_curriculum_week_preparation_resources")
    .select(
      "id, preparation_id, resource_category, resource_type, title, storage_bucket, storage_path",
    )
    .eq("id", resourceId)
    .maybeSingle();

  if (resourceResponse.error || !resourceResponse.data) {
    return { ok: false, code: "resource-not-found" };
  }

  const preparationResponse = await supabaseAdmin
    .from("class_curriculum_week_preparations")
    .select("id, class_curriculum_assignment_id, curriculum_week_id")
    .eq("id", resourceResponse.data.preparation_id)
    .maybeSingle();

  if (
    preparationResponse.error ||
    !preparationResponse.data ||
    preparationResponse.data.class_curriculum_assignment_id !==
      context.assignment.id ||
    preparationResponse.data.curriculum_week_id !== weekId
  ) {
    return { ok: false, code: "resource-not-found" };
  }

  const deleteResponse = await supabaseAdmin
    .from("class_curriculum_week_preparation_resources")
    .delete()
    .eq("id", resourceId);

  if (deleteResponse.error) {
    console.error("[Ders kaynağı silinemedi]", {
      message: deleteResponse.error.message,
      code: deleteResponse.error.code,
    });

    return { ok: false, code: "delete-failed" };
  }

  if (
    resourceResponse.data.storage_bucket === LESSON_RESOURCE_BUCKET &&
    resourceResponse.data.storage_path
  ) {
    const storageDeleteResponse = await supabaseAdmin.storage
      .from(LESSON_RESOURCE_BUCKET)
      .remove([resourceResponse.data.storage_path]);

    if (storageDeleteResponse.error) {
      console.error("[Ders kaynağı Storage nesnesi silinemedi]", {
        message: storageDeleteResponse.error.message,
        path: resourceResponse.data.storage_path,
      });
    }
  }

  const preparationUpdate =
    resourceResponse.data.resource_category === "lesson_plan"
      ? {
          status: "draft",
          last_updated_by_user_id: context.currentUser.id,
          completed_by_user_id: null,
          completed_at: null,
        }
      : {
          last_updated_by_user_id: context.currentUser.id,
        };

  await supabaseAdmin
    .from("class_curriculum_week_preparations")
    .update(preparationUpdate)
    .eq("id", preparationResponse.data.id);

  await createAuditLog({
    actorUserId: context.currentUser.id,
    action: "curriculum_lesson_resource_deleted",
    entityType: "curriculum_lesson_resource",
    entityId: resourceId,
    summary:
      resourceResponse.data.resource_category === "lesson_plan"
        ? `${context.week.week_number}. haftanın ders planı kaldırıldı: ${resourceResponse.data.title}.`
        : `${context.week.week_number}. haftadan yardımcı kaynak silindi: ${resourceResponse.data.title}.`,
    metadata: {
      classId,
      curriculumWeekId: weekId,
      weekNumber: context.week.week_number,
      resourceCategory: resourceResponse.data.resource_category,
      resourceType: resourceResponse.data.resource_type,
    },
  });

  revalidateLessonPreparation(classId, weekId);
  return { ok: true };
}
