"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import {
  ACCEPTED_EDUCATION_RESOURCE_MIME_TYPES,
  EDUCATION_RESOURCE_BUCKET,
  MAX_EDUCATION_RESOURCE_BYTES,
  isEducationResourceCategory,
  isEducationResourceSubjectArea,
} from "@/lib/education/resources";
import {
  canManageEducationResource,
  canReviewEducationResources,
  canSubmitEducationResource,
  getEducationResourceById,
  getEducationResourceStoragePrefix,
  isEducationResourceStoragePathAllowed,
} from "@/lib/education/resource-library";
import { inferLessonResourceType } from "@/lib/curriculum/lesson-preparation";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";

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

type ResourceActionResult =
  | { ok: true; id?: string }
  | { ok: false; code: string };

type UploadTicketResult =
  | {
      ok: true;
      path: string;
      token: string;
      contentType: string;
    }
  | { ok: false; code: string };

type ResourceInput = {
  title: string;
  description: string;
  resourceCategory: string;
  subjectArea: string;
  ageMin: number | null;
  ageMax: number | null;
  usageNote: string;
  tags?: string[];
};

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

function normalizeFileMimeType(
  mimeType: string,
  fileName: string,
) {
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

function normalizeAge(value: number | null) {
  if (value === null) return null;
  if (!Number.isInteger(value) || value < 3 || value > 25) {
    return undefined;
  }
  return value;
}

function validateResourceInput(input: ResourceInput) {
  const title = input.title.trim();
  const description = input.description.trim();
  const usageNote = input.usageNote.trim();
  const ageMin = normalizeAge(input.ageMin);
  const ageMax = normalizeAge(input.ageMax);

  if (!title || title.length > 250) {
    return { ok: false as const, code: "invalid-title" };
  }

  if (description.length > 5000) {
    return { ok: false as const, code: "description-too-long" };
  }

  if (usageNote.length > 3000) {
    return { ok: false as const, code: "note-too-long" };
  }

  if (!isEducationResourceCategory(input.resourceCategory)) {
    return { ok: false as const, code: "invalid-category" };
  }

  if (!isEducationResourceSubjectArea(input.subjectArea)) {
    return { ok: false as const, code: "invalid-subject" };
  }

  if (ageMin === undefined || ageMax === undefined) {
    return { ok: false as const, code: "invalid-age" };
  }

  if (ageMin !== null && ageMax !== null && ageMax < ageMin) {
    return { ok: false as const, code: "invalid-age-range" };
  }

  return {
    ok: true as const,
    value: {
      title,
      description: normalizeNullableText(description),
      usageNote: normalizeNullableText(usageNote),
      resourceCategory: input.resourceCategory,
      subjectArea: input.subjectArea,
      ageMin,
      ageMax,
    },
  };
}

function normalizeTags(tags: string[] | undefined) {
  return Array.from(
    new Set(
      (tags ?? [])
        .map((tag) => tag.trim())
        .filter(Boolean)
        .map((tag) => tag.slice(0, 80)),
    ),
  ).slice(0, 20);
}

async function syncTags(
  resourceId: string,
  tags: string[] | undefined,
) {
  const normalizedTags = normalizeTags(tags);

  const deleteResponse = await supabaseAdmin
    .from("education_resource_tag_links")
    .delete()
    .eq("resource_id", resourceId);

  if (deleteResponse.error) {
    throw deleteResponse.error;
  }

  if (normalizedTags.length === 0) {
    return;
  }

  const tagIds: string[] = [];

  for (const tagName of normalizedTags) {
    const normalizedName = tagName.toLocaleLowerCase("tr-TR");

    const upsertResponse = await supabaseAdmin
      .from("education_resource_tags")
      .upsert(
        {
          name: tagName,
          normalized_name: normalizedName,
        },
        {
          onConflict: "normalized_name",
        },
      )
      .select("id")
      .single();

    if (upsertResponse.error || !upsertResponse.data) {
      throw upsertResponse.error ?? new Error("Tag create failed");
    }

    tagIds.push(upsertResponse.data.id);
  }

  const insertResponse = await supabaseAdmin
    .from("education_resource_tag_links")
    .insert(
      tagIds.map((tagId) => ({
        resource_id: resourceId,
        tag_id: tagId,
      })),
    );

  if (insertResponse.error) {
    throw insertResponse.error;
  }
}

function revalidateResourceLibrary() {
  revalidatePath("/kaynaklar");
  revalidatePath("/dashboard");
}

export async function createEducationResourceUploadTicket(input: {
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
}): Promise<UploadTicketResult> {
  const currentUser = await requirePermission(
    "education.resources.manageOwn",
  );

  const fileName = input.fileName.trim();

  if (!fileName || fileName.length > 255) {
    return { ok: false, code: "invalid-file-name" };
  }

  if (
    !Number.isInteger(input.fileSizeBytes) ||
    input.fileSizeBytes < 1 ||
    input.fileSizeBytes > MAX_EDUCATION_RESOURCE_BYTES
  ) {
    return { ok: false, code: "invalid-file-size" };
  }

  const normalizedMimeType = normalizeFileMimeType(
    input.mimeType,
    fileName,
  );

  if (
    !ACCEPTED_EDUCATION_RESOURCE_MIME_TYPES.includes(
      normalizedMimeType as
        (typeof ACCEPTED_EDUCATION_RESOURCE_MIME_TYPES)[number],
    )
  ) {
    return { ok: false, code: "unsupported-file-type" };
  }

  const storagePath = [
    getEducationResourceStoragePrefix(currentUser.id),
    `${randomUUID()}-${sanitizeFileName(fileName)}`,
  ].join("/");

  const signedUploadResponse = await supabaseAdmin.storage
    .from(EDUCATION_RESOURCE_BUCKET)
    .createSignedUploadUrl(storagePath, { upsert: false });

  if (
    signedUploadResponse.error ||
    !signedUploadResponse.data?.token ||
    !signedUploadResponse.data.path
  ) {
    console.error("[Kaynak kütüphanesi upload ticket oluşturulamadı]", {
      userId: currentUser.id,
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

export async function finalizeEducationResourceUpload(input: ResourceInput & {
  storagePath: string;
  originalFileName: string;
  mimeType: string;
  fileSizeBytes: number;
}): Promise<ResourceActionResult> {
  const currentUser = await requirePermission(
    "education.resources.manageOwn",
  );

  const createAsCentral = hasPermission(
    currentUser.role,
    "education.resources.manageAll",
  );

  const validated = validateResourceInput(input);

  if (!validated.ok) {
    return validated;
  }

  const originalFileName = input.originalFileName.trim();
  const normalizedMimeType = normalizeFileMimeType(
    input.mimeType,
    originalFileName,
  );

  if (
    !originalFileName ||
    originalFileName.length > 255 ||
    !Number.isInteger(input.fileSizeBytes) ||
    input.fileSizeBytes < 1 ||
    input.fileSizeBytes > MAX_EDUCATION_RESOURCE_BYTES ||
    !ACCEPTED_EDUCATION_RESOURCE_MIME_TYPES.includes(
      normalizedMimeType as
        (typeof ACCEPTED_EDUCATION_RESOURCE_MIME_TYPES)[number],
    )
  ) {
    return { ok: false, code: "invalid-file" };
  }

  if (
    !isEducationResourceStoragePathAllowed(
      currentUser,
      input.storagePath,
    )
  ) {
    return { ok: false, code: "invalid-storage-path" };
  }

  const resourceType = inferLessonResourceType(
    normalizedMimeType,
    originalFileName,
  );

  const insertResponse = await supabaseAdmin
    .from("education_resources")
    .insert({
      title: validated.value.title,
      description: validated.value.description,
      resource_type: resourceType,
      resource_category: validated.value.resourceCategory,
      subject_area: validated.value.subjectArea,
      age_min: validated.value.ageMin,
      age_max: validated.value.ageMax,
      external_url: null,
      storage_bucket: EDUCATION_RESOURCE_BUCKET,
      storage_path: input.storagePath,
      original_file_name: originalFileName,
      mime_type: normalizedMimeType,
      file_size_bytes: input.fileSizeBytes,
      usage_note: validated.value.usageNote,
      owner_user_id: currentUser.id,
      visibility: createAsCentral ? "central" : "private",
      approval_status: createAsCentral ? "approved" : "draft",
      status: "active",
      source_origin: "manual",
      created_by_user_id: currentUser.id,
      updated_by_user_id: currentUser.id,
    })
    .select("id")
    .single();

  if (insertResponse.error || !insertResponse.data) {
    await supabaseAdmin.storage
      .from(EDUCATION_RESOURCE_BUCKET)
      .remove([input.storagePath]);

    console.error("[Kaynak metadata kaydedilemedi]", {
      userId: currentUser.id,
      message: insertResponse.error?.message,
      code: insertResponse.error?.code,
    });

    return { ok: false, code: "metadata-save-failed" };
  }

  try {
    await syncTags(insertResponse.data.id, input.tags);
  } catch (error) {
    console.error("[Kaynak etiketleri kaydedilemedi]", error);
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    entityType: "education_resource",
    entityId: insertResponse.data.id,
    action: "create",
    summary: `Kaynak oluşturuldu: ${validated.value.title}`,
    metadata: {
      ownerUserId: currentUser.id,
      resourceType,
      source: "file",
    },
  });

  revalidateResourceLibrary();

  return {
    ok: true,
    id: insertResponse.data.id,
  };
}

export async function createEducationLinkResource(
  input: ResourceInput & {
    resourceType: "website" | "youtube";
    externalUrl: string;
  },
): Promise<ResourceActionResult> {
  const currentUser = await requirePermission(
    "education.resources.manageOwn",
  );

  const createAsCentral = hasPermission(
    currentUser.role,
    "education.resources.manageAll",
  );

  const validated = validateResourceInput(input);

  if (!validated.ok) {
    return validated;
  }

  const externalUrl = input.externalUrl.trim();

  if (
    !isValidExternalUrl(externalUrl) ||
    (input.resourceType === "youtube" && !isYouTubeUrl(externalUrl))
  ) {
    return { ok: false, code: "invalid-url" };
  }

  const insertResponse = await supabaseAdmin
    .from("education_resources")
    .insert({
      title: validated.value.title,
      description: validated.value.description,
      resource_type: input.resourceType,
      resource_category: validated.value.resourceCategory,
      subject_area: validated.value.subjectArea,
      age_min: validated.value.ageMin,
      age_max: validated.value.ageMax,
      external_url: externalUrl,
      storage_bucket: null,
      storage_path: null,
      original_file_name: null,
      mime_type: null,
      file_size_bytes: null,
      usage_note: validated.value.usageNote,
      owner_user_id: currentUser.id,
      visibility: createAsCentral ? "central" : "private",
      approval_status: createAsCentral ? "approved" : "draft",
      status: "active",
      source_origin: "manual",
      created_by_user_id: currentUser.id,
      updated_by_user_id: currentUser.id,
    })
    .select("id")
    .single();

  if (insertResponse.error || !insertResponse.data) {
    return { ok: false, code: "metadata-save-failed" };
  }

  try {
    await syncTags(insertResponse.data.id, input.tags);
  } catch (error) {
    console.error("[Link kaynağı etiketleri kaydedilemedi]", error);
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    entityType: "education_resource",
    entityId: insertResponse.data.id,
    action: "create",
    summary: `Link kaynağı oluşturuldu: ${validated.value.title}`,
    metadata: {
      ownerUserId: currentUser.id,
      resourceType: input.resourceType,
      source: "link",
    },
  });

  revalidateResourceLibrary();

  return {
    ok: true,
    id: insertResponse.data.id,
  };
}

export async function updateEducationResource(
  resourceId: string,
  input: ResourceInput,
): Promise<ResourceActionResult> {
  if (!isValidUuid(resourceId)) {
    return { ok: false, code: "invalid-resource" };
  }

  const currentUser = await requirePermission(
    "education.resources.view",
  );

  const existing = await getEducationResourceById(
    currentUser,
    resourceId,
  );

  if (!existing) {
    return { ok: false, code: "resource-not-found" };
  }

  const manageable = canManageEducationResource(currentUser, {
    owner_user_id: existing.ownerUserId,
    visibility: existing.visibility,
    approval_status: existing.approvalStatus,
  });

  if (!manageable) {
    return { ok: false, code: "not-allowed" };
  }

  const validated = validateResourceInput(input);

  if (!validated.ok) {
    return validated;
  }

  const updatePayload: Record<string, unknown> = {
    title: validated.value.title,
    description: validated.value.description,
    resource_category: validated.value.resourceCategory,
    subject_area: validated.value.subjectArea,
    age_min: validated.value.ageMin,
    age_max: validated.value.ageMax,
    usage_note: validated.value.usageNote,
    updated_by_user_id: currentUser.id,
  };

  if (
    existing.approvalStatus === "rejected" &&
    !hasPermission(currentUser.role, "education.resources.manageAll")
  ) {
    updatePayload.approval_status = "draft";
    updatePayload.review_note = null;
    updatePayload.reviewed_at = null;
    updatePayload.reviewed_by_user_id = null;
  }

  const updateResponse = await supabaseAdmin
    .from("education_resources")
    .update(updatePayload)
    .eq("id", resourceId);

  if (updateResponse.error) {
    return { ok: false, code: "update-failed" };
  }

  try {
    await syncTags(resourceId, input.tags);
  } catch (error) {
    console.error("[Kaynak etiketleri güncellenemedi]", error);
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    entityType: "education_resource",
    entityId: resourceId,
    action: "update",
    summary: `Kaynak güncellendi: ${validated.value.title}`,
    metadata: {
      updatedByUserId: currentUser.id,
    },
  });

  revalidateResourceLibrary();

  return { ok: true };
}

export async function submitEducationResourceForApproval(
  resourceId: string,
): Promise<ResourceActionResult> {
  if (!isValidUuid(resourceId)) {
    return { ok: false, code: "invalid-resource" };
  }

  const currentUser = await requirePermission(
    "education.resources.manageOwn",
  );

  const existing = await getEducationResourceById(
    currentUser,
    resourceId,
  );

  if (!existing) {
    return { ok: false, code: "resource-not-found" };
  }

  if (
    !canSubmitEducationResource(currentUser, {
      owner_user_id: existing.ownerUserId,
      visibility: existing.visibility,
      approval_status: existing.approvalStatus,
      status: existing.status,
    })
  ) {
    return { ok: false, code: "not-allowed" };
  }

  const updateResponse = await supabaseAdmin
    .from("education_resources")
    .update({
      approval_status: "pending",
      submitted_at: new Date().toISOString(),
      reviewed_at: null,
      reviewed_by_user_id: null,
      review_note: null,
      updated_by_user_id: currentUser.id,
    })
    .eq("id", resourceId);

  if (updateResponse.error) {
    return { ok: false, code: "submit-failed" };
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    entityType: "education_resource",
    entityId: resourceId,
    action: "submit_for_approval",
    summary: `Kaynak ortak kütüphane onayına gönderildi: ${existing.title}`,
    metadata: {
      submittedByUserId: currentUser.id,
    },
  });

  revalidateResourceLibrary();

  return { ok: true };
}

export async function reviewEducationResource(input: {
  resourceId: string;
  decision: "approve" | "reject";
  reviewNote?: string;
}): Promise<ResourceActionResult> {
  if (!isValidUuid(input.resourceId)) {
    return { ok: false, code: "invalid-resource" };
  }

  const currentUser = await requirePermission(
    "education.resources.approve",
  );

  if (!canReviewEducationResources(currentUser)) {
    return { ok: false, code: "not-allowed" };
  }

  const existing = await getEducationResourceById(
    currentUser,
    input.resourceId,
  );

  if (!existing) {
    return { ok: false, code: "resource-not-found" };
  }

  if (existing.approvalStatus !== "pending") {
    return { ok: false, code: "not-pending" };
  }

  const reviewNote = input.reviewNote?.trim() ?? "";

  if (reviewNote.length > 2000) {
    return { ok: false, code: "review-note-too-long" };
  }

  const approved = input.decision === "approve";

  const updateResponse = await supabaseAdmin
    .from("education_resources")
    .update({
      approval_status: approved ? "approved" : "rejected",
      visibility: approved ? "central" : "private",
      reviewed_at: new Date().toISOString(),
      reviewed_by_user_id: currentUser.id,
      review_note: reviewNote || null,
      updated_by_user_id: currentUser.id,
    })
    .eq("id", input.resourceId);

  if (updateResponse.error) {
    return { ok: false, code: "review-failed" };
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    entityType: "education_resource",
    entityId: input.resourceId,
    action: approved ? "approve" : "reject",
    summary: approved
      ? `Kaynak ortak kütüphaneye onaylandı: ${existing.title}`
      : `Kaynak önerisi reddedildi: ${existing.title}`,
    metadata: {
      reviewedByUserId: currentUser.id,
    },
  });

  revalidateResourceLibrary();

  return { ok: true };
}

export async function deleteEducationResource(
  resourceId: string,
): Promise<ResourceActionResult> {
  if (!isValidUuid(resourceId)) {
    return { ok: false, code: "invalid-resource" };
  }

  const currentUser = await requirePermission(
    "education.resources.view",
  );

  const existing = await getEducationResourceById(
    currentUser,
    resourceId,
  );

  if (!existing) {
    return { ok: false, code: "resource-not-found" };
  }

  const canDelete =
    hasPermission(
      currentUser.role,
      "education.resources.manageAll",
    ) ||
    (
      hasPermission(
        currentUser.role,
        "education.resources.manageOwn",
      ) &&
      existing.ownerUserId === currentUser.id &&
      existing.visibility === "private"
    );

  if (!canDelete) {
    return { ok: false, code: "not-allowed" };
  }

  const storageResponse = await supabaseAdmin
    .from("education_resources")
    .select("storage_bucket, storage_path")
    .eq("id", resourceId)
    .maybeSingle();

  if (storageResponse.error) {
    console.error("[Silinecek kaynak storage bilgisi alınamadı]", {
      resourceId,
      message: storageResponse.error.message,
      code: storageResponse.error.code,
    });

    return { ok: false, code: "resource-read-failed" };
  }

  const deleteResponse = await supabaseAdmin
    .from("education_resources")
    .delete()
    .eq("id", resourceId);

  if (deleteResponse.error) {
    console.error("[Kaynak silinemedi]", {
      resourceId,
      message: deleteResponse.error.message,
      code: deleteResponse.error.code,
    });

    return { ok: false, code: "delete-failed" };
  }

  const storageBucket =
    storageResponse.data?.storage_bucket ?? null;
  const storagePath =
    storageResponse.data?.storage_path ?? null;

  if (storageBucket && storagePath) {
    const removeResponse = await supabaseAdmin.storage
      .from(storageBucket)
      .remove([storagePath]);

    if (removeResponse.error) {
      console.error(
        "[Kaynak silindi ancak Storage dosyası temizlenemedi]",
        {
          resourceId,
          storageBucket,
          storagePath,
          message: removeResponse.error.message,
        },
      );
    }
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    entityType: "education_resource",
    entityId: resourceId,
    action: "delete",
    summary: `Kaynak silindi: ${existing.title}`,
    metadata: {
      ownerUserId: existing.ownerUserId,
      visibility: existing.visibility,
      approvalStatus: existing.approvalStatus,
      resourceType: existing.resourceType,
    },
  });

  revalidateResourceLibrary();

  return { ok: true };
}

export async function setEducationResourceActiveState(
  resourceId: string,
  isActive: boolean,
): Promise<ResourceActionResult> {
  if (!isValidUuid(resourceId)) {
    return { ok: false, code: "invalid-resource" };
  }

  const currentUser = await requirePermission(
    "education.resources.view",
  );

  const existing = await getEducationResourceById(
    currentUser,
    resourceId,
  );

  if (!existing) {
    return { ok: false, code: "resource-not-found" };
  }

  const manageable = canManageEducationResource(currentUser, {
    owner_user_id: existing.ownerUserId,
    visibility: existing.visibility,
    approval_status: existing.approvalStatus,
  });

  if (!manageable) {
    return { ok: false, code: "not-allowed" };
  }

  const updateResponse = await supabaseAdmin
    .from("education_resources")
    .update({
      status: isActive ? "active" : "inactive",
      updated_by_user_id: currentUser.id,
    })
    .eq("id", resourceId);

  if (updateResponse.error) {
    return { ok: false, code: "state-update-failed" };
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    entityType: "education_resource",
    entityId: resourceId,
    action: isActive ? "activate" : "deactivate",
    summary: isActive
      ? `Kaynak aktifleştirildi: ${existing.title}`
      : `Kaynak pasife alındı: ${existing.title}`,
    metadata: {
      changedByUserId: currentUser.id,
    },
  });

  revalidateResourceLibrary();

  return { ok: true };
}