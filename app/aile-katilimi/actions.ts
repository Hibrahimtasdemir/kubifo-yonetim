"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import {
  getTeacherAssignedClassIds,
  requireAnyPermission,
  requirePermission,
} from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import {
  FAMILY_PARTICIPATION_MAX_FILE_SIZE_BYTES,
  FAMILY_PARTICIPATION_STORAGE_BUCKET,
  isFamilyParticipationItemType,
} from "@/lib/family-participation/types";
import {
  canUserAccessFamilyParticipationItem,
  getFamilyParticipationStoragePrefix,
  isFamilyParticipationStoragePathAllowed,
} from "@/lib/family-participation/service";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { notifyFamilyParticipationPublished } from "@/lib/push/events";

const ACCEPTED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
] as const;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type Result =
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

type CommonInput = {
  itemType: string;
  titleTr: string;
  titleDe: string;
  descriptionTr: string;
  descriptionDe: string;
  instructionsTr: string;
  instructionsDe: string;
  targetType: "all_guardians" | "class";
  classIds: string[];
  availableFrom: string;
  dueDate: string;
  requiresAcknowledgement: boolean;
  publishNow: boolean;
  submitForApproval: boolean;
};

type ValidatedCommonInput = Extract<
  ReturnType<typeof validateCommonInput>,
  { ok: true }
>;

type TargetRow = {
  item_id: string;
  target_type: "all_guardians" | "class";
  class_id: string | null;
};

function normalizeText(value: string) {
  const normalized = value.trim();
  return normalized || null;
}

function isValidUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function sanitizeFileName(fileName: string) {
  const dotIndex = fileName.lastIndexOf(".");
  const extension = dotIndex >= 0 ? fileName.slice(dotIndex + 1) : "";
  const base = dotIndex >= 0 ? fileName.slice(0, dotIndex) : fileName;

  const safeBase =
    base
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 100) || "aile-katilimi";

  return extension
    ? `${safeBase}.${extension
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "")
        .slice(0, 10)}`
    : safeBase;
}

function validateCommonInput(input: CommonInput) {
  const titleTr = input.titleTr.trim();
  const titleDe = input.titleDe.trim();

  if (!isFamilyParticipationItemType(input.itemType)) {
    return { ok: false as const, code: "invalid-type" };
  }

  if (
    !titleTr ||
    !titleDe ||
    titleTr.length > 250 ||
    titleDe.length > 250
  ) {
    return { ok: false as const, code: "invalid-title" };
  }

  if (
    input.descriptionTr.length > 5000 ||
    input.descriptionDe.length > 5000 ||
    input.instructionsTr.length > 5000 ||
    input.instructionsDe.length > 5000
  ) {
    return { ok: false as const, code: "text-too-long" };
  }

  const classIds = Array.from(
    new Set(
      input.classIds
        .map((value) => value.trim())
        .filter((value) => UUID_PATTERN.test(value)),
    ),
  );

  if (
    input.targetType === "class" &&
    classIds.length === 0
  ) {
    return { ok: false as const, code: "class-required" };
  }

  if (
    input.availableFrom &&
    input.dueDate &&
    input.dueDate < input.availableFrom
  ) {
    return {
      ok: false as const,
      code: "invalid-date-range",
    };
  }

  return {
    ok: true as const,
    value: {
      itemType: input.itemType,
      titleTr,
      titleDe,
      descriptionTr: normalizeText(input.descriptionTr),
      descriptionDe: normalizeText(input.descriptionDe),
      instructionsTr: normalizeText(input.instructionsTr),
      instructionsDe: normalizeText(input.instructionsDe),
      targetType: input.targetType,
      classIds,
      availableFrom: normalizeText(input.availableFrom),
      dueDate: normalizeText(input.dueDate),
      requiresAcknowledgement:
        Boolean(input.requiresAcknowledgement),
      publishNow: Boolean(input.publishNow),
      submitForApproval: Boolean(input.submitForApproval),
    },
  };
}

async function validateTargetsForUser(
  user: Awaited<ReturnType<typeof requireAnyPermission>>,
  validated: ValidatedCommonInput,
) {
  const canManage = hasPermission(
    user.role,
    "communication.familyParticipation.manage",
  );

  if (canManage) {
    return { ok: true as const };
  }

  if (
    !hasPermission(
      user.role,
      "communication.familyParticipation.manageOwn",
    ) ||
    user.role !== "teacher"
  ) {
    return { ok: false as const, code: "not-allowed" };
  }

  if (validated.value.targetType !== "class") {
    return {
      ok: false as const,
      code: "teacher-class-target-required",
    };
  }

  const assignedClassIds = await getTeacherAssignedClassIds(user);
  const assignedSet = new Set(assignedClassIds);

  if (
    validated.value.classIds.length === 0 ||
    validated.value.classIds.some(
      (classId) => !assignedSet.has(classId),
    )
  ) {
    return {
      ok: false as const,
      code: "teacher-class-not-allowed",
    };
  }

  return { ok: true as const };
}

function getWorkflowValues(
  user: Awaited<ReturnType<typeof requireAnyPermission>>,
  validated: ValidatedCommonInput,
) {
  const canManage = hasPermission(
    user.role,
    "communication.familyParticipation.manage",
  );

  if (canManage) {
    return {
      status: validated.value.publishNow
        ? ("published" as const)
        : ("draft" as const),
      approvalStatus: validated.value.publishNow
        ? ("approved" as const)
        : ("draft" as const),
      publishedAt: validated.value.publishNow
        ? new Date().toISOString()
        : null,
      submittedAt: null,
    };
  }

  return {
    status: "draft" as const,
    approvalStatus: validated.value.submitForApproval
      ? ("pending" as const)
      : ("draft" as const),
    publishedAt: null,
    submittedAt: validated.value.submitForApproval
      ? new Date().toISOString()
      : null,
  };
}

async function insertContentsAndTargets(
  itemId: string,
  validated: ValidatedCommonInput,
) {
  const contentResponse = await supabaseAdmin
    .from("family_participation_contents")
    .insert([
      {
        item_id: itemId,
        locale: "tr",
        title: validated.value.titleTr,
        description: validated.value.descriptionTr,
        instructions: validated.value.instructionsTr,
      },
      {
        item_id: itemId,
        locale: "de",
        title: validated.value.titleDe,
        description: validated.value.descriptionDe,
        instructions: validated.value.instructionsDe,
      },
    ]);

  if (contentResponse.error) {
    throw contentResponse.error;
  }

  const targetRows: TargetRow[] =
    validated.value.targetType === "all_guardians"
      ? [
          {
            item_id: itemId,
            target_type: "all_guardians",
            class_id: null,
          },
        ]
      : validated.value.classIds.map((classId) => ({
          item_id: itemId,
          target_type: "class",
          class_id: classId,
        }));

  const targetResponse = await supabaseAdmin
    .from("family_participation_targets")
    .insert(targetRows);

  if (targetResponse.error) {
    throw targetResponse.error;
  }
}

function revalidateFamilyParticipation() {
  revalidatePath("/aile-katilimi");
  revalidatePath("/dashboard");
}

export async function createFamilyParticipationUploadTicket(input: {
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
}): Promise<UploadTicketResult> {
  const user = await requireAnyPermission(
    "communication.familyParticipation.manage",
    "communication.familyParticipation.manageOwn",
  );

  const fileName = input.fileName.trim();
  const mimeType = input.mimeType.trim().toLowerCase();

  if (
    !fileName ||
    fileName.length > 255 ||
    !Number.isInteger(input.fileSizeBytes) ||
    input.fileSizeBytes < 1 ||
    input.fileSizeBytes >
      FAMILY_PARTICIPATION_MAX_FILE_SIZE_BYTES ||
    !ACCEPTED_MIME_TYPES.includes(
      mimeType as (typeof ACCEPTED_MIME_TYPES)[number],
    )
  ) {
    return { ok: false, code: "invalid-file" };
  }

  const path = [
    getFamilyParticipationStoragePrefix(user.id),
    `${randomUUID()}-${sanitizeFileName(fileName)}`,
  ].join("/");

  const response = await supabaseAdmin.storage
    .from(FAMILY_PARTICIPATION_STORAGE_BUCKET)
    .createSignedUploadUrl(path, { upsert: false });

  if (
    response.error ||
    !response.data?.token ||
    !response.data.path
  ) {
    console.error(
      "[Aile Katılımı upload ticket oluşturulamadı]",
      response.error,
    );
    return {
      ok: false,
      code: "upload-ticket-failed",
    };
  }

  return {
    ok: true,
    path: response.data.path,
    token: response.data.token,
    contentType: mimeType,
  };
}

export async function createFamilyParticipationFile(
  input: CommonInput & {
    storagePath: string;
    originalFileName: string;
    mimeType: string;
    fileSizeBytes: number;
  },
): Promise<Result> {
  const user = await requireAnyPermission(
    "communication.familyParticipation.manage",
    "communication.familyParticipation.manageOwn",
  );
  const validated = validateCommonInput(input);

  if (!validated.ok) return validated;

  const targetValidation = await validateTargetsForUser(
    user,
    validated,
  );
  if (!targetValidation.ok) return targetValidation;

  if (
    !isFamilyParticipationStoragePathAllowed(
      user.id,
      input.storagePath,
    ) ||
    !input.originalFileName.trim() ||
    !ACCEPTED_MIME_TYPES.includes(
      input.mimeType
        .trim()
        .toLowerCase() as (typeof ACCEPTED_MIME_TYPES)[number],
    ) ||
    input.fileSizeBytes < 1 ||
    input.fileSizeBytes >
      FAMILY_PARTICIPATION_MAX_FILE_SIZE_BYTES
  ) {
    return { ok: false, code: "invalid-file" };
  }

  const workflow = getWorkflowValues(user, validated);

  const insertResponse = await supabaseAdmin
    .from("family_participation_items")
    .insert({
      item_type: validated.value.itemType,
      external_url: null,
      storage_bucket:
        FAMILY_PARTICIPATION_STORAGE_BUCKET,
      storage_path: input.storagePath,
      original_file_name: input.originalFileName.trim(),
      mime_type: input.mimeType.trim().toLowerCase(),
      file_size_bytes: input.fileSizeBytes,
      available_from: validated.value.availableFrom,
      due_date: validated.value.dueDate,
      requires_acknowledgement:
        validated.value.requiresAcknowledgement,
      status: workflow.status,
      approval_status: workflow.approvalStatus,
      submitted_at: workflow.submittedAt,
      published_at: workflow.publishedAt,
      source_origin: "manual",
      created_by_user_id: user.id,
      updated_by_user_id: user.id,
    })
    .select("id")
    .single();

  if (
    insertResponse.error ||
    !insertResponse.data
  ) {
    await supabaseAdmin.storage
      .from(FAMILY_PARTICIPATION_STORAGE_BUCKET)
      .remove([input.storagePath]);

    console.error(
      "[Aile Katılımı dosya içeriği oluşturulamadı]",
      insertResponse.error,
    );
    return { ok: false, code: "create-failed" };
  }

  try {
    await insertContentsAndTargets(
      insertResponse.data.id,
      validated,
    );
  } catch (error) {
    await supabaseAdmin
      .from("family_participation_items")
      .delete()
      .eq("id", insertResponse.data.id);

    await supabaseAdmin.storage
      .from(FAMILY_PARTICIPATION_STORAGE_BUCKET)
      .remove([input.storagePath]);

    console.error(
      "[Aile Katılımı ilişkileri kaydedilemedi]",
      error,
    );
    return { ok: false, code: "create-failed" };
  }

  await createAuditLog({
    actorUserId: user.id,
    entityType: "family_participation_item",
    entityId: insertResponse.data.id,
    action: workflow.approvalStatus === "pending"
      ? "submit_for_approval"
      : "create",
    summary:
      workflow.approvalStatus === "pending"
        ? `Aile katılım içeriği onaya gönderildi: ${validated.value.titleTr}`
        : `Aile katılım içeriği oluşturuldu: ${validated.value.titleTr}`,
    metadata: {
      source: "file",
      approvalStatus: workflow.approvalStatus,
      status: workflow.status,
    },
  });

  if (workflow.status === "published") {
    await notifyFamilyParticipationPublished(
      insertResponse.data.id,
    );
  }

  revalidateFamilyParticipation();
  return {
    ok: true,
    id: insertResponse.data.id,
  };
}

export async function createFamilyParticipationLink(
  input: CommonInput & { externalUrl: string },
): Promise<Result> {
  const user = await requireAnyPermission(
    "communication.familyParticipation.manage",
    "communication.familyParticipation.manageOwn",
  );
  const validated = validateCommonInput(input);

  if (!validated.ok) return validated;

  const targetValidation = await validateTargetsForUser(
    user,
    validated,
  );
  if (!targetValidation.ok) return targetValidation;

  const externalUrl = input.externalUrl.trim();
  if (!isValidUrl(externalUrl)) {
    return { ok: false, code: "invalid-url" };
  }

  const workflow = getWorkflowValues(user, validated);

  const insertResponse = await supabaseAdmin
    .from("family_participation_items")
    .insert({
      item_type: validated.value.itemType,
      external_url: externalUrl,
      storage_bucket: null,
      storage_path: null,
      original_file_name: null,
      mime_type: null,
      file_size_bytes: null,
      available_from: validated.value.availableFrom,
      due_date: validated.value.dueDate,
      requires_acknowledgement:
        validated.value.requiresAcknowledgement,
      status: workflow.status,
      approval_status: workflow.approvalStatus,
      submitted_at: workflow.submittedAt,
      published_at: workflow.publishedAt,
      source_origin: "manual",
      created_by_user_id: user.id,
      updated_by_user_id: user.id,
    })
    .select("id")
    .single();

  if (
    insertResponse.error ||
    !insertResponse.data
  ) {
    return { ok: false, code: "create-failed" };
  }

  try {
    await insertContentsAndTargets(
      insertResponse.data.id,
      validated,
    );
  } catch (error) {
    await supabaseAdmin
      .from("family_participation_items")
      .delete()
      .eq("id", insertResponse.data.id);

    console.error(
      "[Aile Katılımı link ilişkileri kaydedilemedi]",
      error,
    );
    return { ok: false, code: "create-failed" };
  }

  await createAuditLog({
    actorUserId: user.id,
    entityType: "family_participation_item",
    entityId: insertResponse.data.id,
    action:
      workflow.approvalStatus === "pending"
        ? "submit_for_approval"
        : "create",
    summary:
      workflow.approvalStatus === "pending"
        ? `Aile katılım içeriği onaya gönderildi: ${validated.value.titleTr}`
        : `Aile katılım içeriği oluşturuldu: ${validated.value.titleTr}`,
    metadata: {
      source: "link",
      approvalStatus: workflow.approvalStatus,
      status: workflow.status,
    },
  });

  if (workflow.status === "published") {
    await notifyFamilyParticipationPublished(
      insertResponse.data.id,
    );
  }

  revalidateFamilyParticipation();
  return {
    ok: true,
    id: insertResponse.data.id,
  };
}

async function getManageableItem(
  user: Awaited<ReturnType<typeof requireAnyPermission>>,
  itemId: string,
) {
  const response = await supabaseAdmin
    .from("family_participation_items")
    .select(
      "id, status, approval_status, created_by_user_id, storage_bucket, storage_path",
    )
    .eq("id", itemId)
    .maybeSingle();

  if (response.error || !response.data) {
    return {
      ok: false as const,
      code: "item-not-found",
    };
  }

  const canManage = hasPermission(
    user.role,
    "communication.familyParticipation.manage",
  );

  if (canManage) {
    return {
      ok: true as const,
      item: response.data,
      canManage,
    };
  }

  const canManageOwn =
    hasPermission(
      user.role,
      "communication.familyParticipation.manageOwn",
    ) &&
    user.role === "teacher" &&
    response.data.created_by_user_id === user.id &&
    response.data.status === "draft" &&
    (response.data.approval_status === "draft" ||
      response.data.approval_status === "rejected");

  if (!canManageOwn) {
    return {
      ok: false as const,
      code: "not-allowed",
    };
  }

  return {
    ok: true as const,
    item: response.data,
    canManage: false,
  };
}

export async function updateFamilyParticipationItem(
  itemId: string,
  input: CommonInput,
): Promise<Result> {
  if (!UUID_PATTERN.test(itemId)) {
    return { ok: false, code: "invalid-item" };
  }

  const user = await requireAnyPermission(
    "communication.familyParticipation.manage",
    "communication.familyParticipation.manageOwn",
  );

  const manageable = await getManageableItem(
    user,
    itemId,
  );
  if (!manageable.ok) return manageable;

  const validated = validateCommonInput(input);
  if (!validated.ok) return validated;

  const targetValidation = await validateTargetsForUser(
    user,
    validated,
  );
  if (!targetValidation.ok) return targetValidation;

  const now = new Date().toISOString();

  const workflow = manageable.canManage
    ? validated.value.publishNow
      ? {
          status: "published" as const,
          approvalStatus: "approved" as const,
          submittedAt: manageable.item.approval_status === "pending"
            ? now
            : null,
          publishedAt: now,
        }
      : manageable.item.approval_status === "pending"
        ? {
            status: "draft" as const,
            approvalStatus: "pending" as const,
            submittedAt: now,
            publishedAt: null,
          }
        : manageable.item.status === "published"
          ? {
              status: "published" as const,
              approvalStatus: "approved" as const,
              submittedAt: null,
              publishedAt: now,
            }
          : {
              status: "draft" as const,
              approvalStatus: "draft" as const,
              submittedAt: null,
              publishedAt: null,
            }
    : getWorkflowValues(user, validated);

  const updateResponse = await supabaseAdmin
    .from("family_participation_items")
    .update({
      item_type: validated.value.itemType,
      available_from: validated.value.availableFrom,
      due_date: validated.value.dueDate,
      requires_acknowledgement:
        validated.value.requiresAcknowledgement,
      status: workflow.status,
      approval_status: workflow.approvalStatus,
      submitted_at: workflow.submittedAt,
      published_at: workflow.publishedAt,
      review_note:
        workflow.approvalStatus === "pending"
          ? manageable.item.approval_status === "pending"
            ? undefined
            : null
          : null,
      reviewed_at:
        workflow.approvalStatus === "pending"
          ? undefined
          : null,
      reviewed_by_user_id:
        workflow.approvalStatus === "pending"
          ? undefined
          : null,
      updated_by_user_id: user.id,
    })
    .eq("id", itemId);

  if (updateResponse.error) {
    return { ok: false, code: "update-failed" };
  }

  const contentResponse = await supabaseAdmin
    .from("family_participation_contents")
    .upsert(
      [
        {
          item_id: itemId,
          locale: "tr",
          title: validated.value.titleTr,
          description: validated.value.descriptionTr,
          instructions: validated.value.instructionsTr,
        },
        {
          item_id: itemId,
          locale: "de",
          title: validated.value.titleDe,
          description: validated.value.descriptionDe,
          instructions: validated.value.instructionsDe,
        },
      ],
      { onConflict: "item_id,locale" },
    );

  if (contentResponse.error) {
    return { ok: false, code: "update-failed" };
  }

  const deleteTargetsResponse = await supabaseAdmin
    .from("family_participation_targets")
    .delete()
    .eq("item_id", itemId);

  if (deleteTargetsResponse.error) {
    return { ok: false, code: "update-failed" };
  }

  const targetRows: TargetRow[] =
    validated.value.targetType === "all_guardians"
      ? [
          {
            item_id: itemId,
            target_type: "all_guardians",
            class_id: null,
          },
        ]
      : validated.value.classIds.map((classId) => ({
          item_id: itemId,
          target_type: "class",
          class_id: classId,
        }));

  const targetResponse = await supabaseAdmin
    .from("family_participation_targets")
    .insert(targetRows);

  if (targetResponse.error) {
    return { ok: false, code: "update-failed" };
  }

  const isTeacherSubmission =
    !manageable.canManage &&
    workflow.approvalStatus === "pending";

  await createAuditLog({
    actorUserId: user.id,
    entityType: "family_participation_item",
    entityId: itemId,
    action: isTeacherSubmission
      ? "submit_for_approval"
      : "update",
    summary: isTeacherSubmission
      ? `Aile katılım içeriği onaya gönderildi: ${validated.value.titleTr}`
      : `Aile katılım içeriği güncellendi: ${validated.value.titleTr}`,
  });

  if (
    workflow.status === "published" &&
    manageable.item.status !== "published"
  ) {
    await notifyFamilyParticipationPublished(
      itemId,
    );
  }

  revalidateFamilyParticipation();
  return { ok: true, id: itemId };
}

export async function submitFamilyParticipationForApproval(
  itemId: string,
): Promise<Result> {
  if (!UUID_PATTERN.test(itemId)) {
    return { ok: false, code: "invalid-item" };
  }

  const user = await requirePermission(
    "communication.familyParticipation.manageOwn",
  );

  if (user.role !== "teacher") {
    return { ok: false, code: "not-allowed" };
  }

  const itemResponse = await supabaseAdmin
    .from("family_participation_items")
    .select("id, status, approval_status, created_by_user_id")
    .eq("id", itemId)
    .maybeSingle();

  if (
    itemResponse.error ||
    !itemResponse.data ||
    itemResponse.data.created_by_user_id !== user.id ||
    itemResponse.data.status !== "draft" ||
    !["draft", "rejected"].includes(
      itemResponse.data.approval_status,
    )
  ) {
    return { ok: false, code: "not-allowed" };
  }

  const targetResponse = await supabaseAdmin
    .from("family_participation_targets")
    .select("target_type, class_id")
    .eq("item_id", itemId);

  if (targetResponse.error) {
    return { ok: false, code: "submit-failed" };
  }

  const assignedClassIds =
    await getTeacherAssignedClassIds(user);
  const assignedSet = new Set(assignedClassIds);
  const targets = targetResponse.data ?? [];

  if (
    targets.length === 0 ||
    targets.some(
      (target) =>
        target.target_type !== "class" ||
        !target.class_id ||
        !assignedSet.has(target.class_id),
    )
  ) {
    return {
      ok: false,
      code: "teacher-class-not-allowed",
    };
  }

  const updateResponse = await supabaseAdmin
    .from("family_participation_items")
    .update({
      approval_status: "pending",
      submitted_at: new Date().toISOString(),
      review_note: null,
      reviewed_at: null,
      reviewed_by_user_id: null,
      updated_by_user_id: user.id,
    })
    .eq("id", itemId);

  if (updateResponse.error) {
    return { ok: false, code: "submit-failed" };
  }

  await createAuditLog({
    actorUserId: user.id,
    entityType: "family_participation_item",
    entityId: itemId,
    action: "submit_for_approval",
    summary: "Aile katılım içeriği onaya gönderildi",
  });

  revalidateFamilyParticipation();
  return { ok: true };
}

export async function reviewFamilyParticipationItem(
  itemId: string,
  decision: "approve" | "reject",
  reviewNote = "",
): Promise<Result> {
  if (!UUID_PATTERN.test(itemId)) {
    return { ok: false, code: "invalid-item" };
  }

  const user = await requirePermission(
    "communication.familyParticipation.approve",
  );

  const itemResponse = await supabaseAdmin
    .from("family_participation_items")
    .select("id, approval_status")
    .eq("id", itemId)
    .maybeSingle();

  if (
    itemResponse.error ||
    !itemResponse.data ||
    itemResponse.data.approval_status !== "pending"
  ) {
    return { ok: false, code: "not-pending" };
  }

  const note = normalizeText(reviewNote);
  if (note && note.length > 2000) {
    return { ok: false, code: "review-note-too-long" };
  }

  const approved = decision === "approve";
  const now = new Date().toISOString();

  const updateResponse = await supabaseAdmin
    .from("family_participation_items")
    .update({
      status: approved ? "published" : "draft",
      approval_status: approved
        ? "approved"
        : "rejected",
      published_at: approved ? now : null,
      reviewed_at: now,
      reviewed_by_user_id: user.id,
      review_note: note,
      updated_by_user_id: user.id,
    })
    .eq("id", itemId);

  if (updateResponse.error) {
    return { ok: false, code: "review-failed" };
  }

  await createAuditLog({
    actorUserId: user.id,
    entityType: "family_participation_item",
    entityId: itemId,
    action: approved ? "approve" : "reject",
    summary: approved
      ? "Aile katılım içeriği onaylandı ve yayınlandı"
      : "Aile katılım içeriği reddedildi",
    metadata: {
      reviewNote: note,
    },
  });

  if (approved) {
    await notifyFamilyParticipationPublished(
      itemId,
    );
  }

  revalidateFamilyParticipation();
  return { ok: true };
}

export async function deleteFamilyParticipationItem(
  itemId: string,
): Promise<Result> {
  if (!UUID_PATTERN.test(itemId)) {
    return { ok: false, code: "invalid-item" };
  }

  const user = await requireAnyPermission(
    "communication.familyParticipation.manage",
    "communication.familyParticipation.manageOwn",
  );

  const manageable = await getManageableItem(
    user,
    itemId,
  );
  if (!manageable.ok) return manageable;

  const deleteResponse = await supabaseAdmin
    .from("family_participation_items")
    .delete()
    .eq("id", itemId);

  if (deleteResponse.error) {
    return { ok: false, code: "delete-failed" };
  }

  if (
    manageable.item.storage_bucket &&
    manageable.item.storage_path
  ) {
    const storageResponse = await supabaseAdmin.storage
      .from(manageable.item.storage_bucket)
      .remove([manageable.item.storage_path]);

    if (storageResponse.error) {
      console.error(
        "[Aile Katılımı dosyası Storage'dan silinemedi]",
        {
          itemId,
          message: storageResponse.error.message,
        },
      );
    }
  }

  await createAuditLog({
    actorUserId: user.id,
    entityType: "family_participation_item",
    entityId: itemId,
    action: "delete",
    summary: "Aile katılım içeriği silindi",
  });

  revalidateFamilyParticipation();
  return { ok: true };
}

export async function acknowledgeFamilyParticipationItem(
  itemId: string,
): Promise<Result> {
  if (!UUID_PATTERN.test(itemId)) {
    return { ok: false, code: "invalid-item" };
  }

  const user = await requirePermission(
    "communication.familyParticipation.view",
  );

  if (user.role !== "guardian") {
    return { ok: false, code: "not-allowed" };
  }

  const canAccess =
    await canUserAccessFamilyParticipationItem(
      user,
      itemId,
    );

  if (!canAccess) {
    return { ok: false, code: "not-available" };
  }

  const itemResponse = await supabaseAdmin
    .from("family_participation_items")
    .select(
      "id, requires_acknowledgement, status, approval_status",
    )
    .eq("id", itemId)
    .maybeSingle();

  if (
    itemResponse.error ||
    !itemResponse.data ||
    itemResponse.data.status !== "published" ||
    itemResponse.data.approval_status !== "approved" ||
    !itemResponse.data.requires_acknowledgement
  ) {
    return { ok: false, code: "not-available" };
  }

  const response = await supabaseAdmin
    .from("family_participation_user_states")
    .upsert(
      {
        item_id: itemId,
        user_id: user.id,
        acknowledged_at: new Date().toISOString(),
      },
      { onConflict: "item_id,user_id" },
    );

  if (response.error) {
    return {
      ok: false,
      code: "acknowledge-failed",
    };
  }

  revalidateFamilyParticipation();
  return { ok: true };
}

export async function setFamilyParticipationStatus(
  itemId: string,
  status: "draft" | "published" | "archived",
): Promise<Result> {
  if (!UUID_PATTERN.test(itemId)) {
    return { ok: false, code: "invalid-item" };
  }

  const user = await requirePermission(
    "communication.familyParticipation.manage",
  );

  const updatePayload: Record<string, unknown> = {
    status,
    published_at:
      status === "published"
        ? new Date().toISOString()
        : null,
    updated_by_user_id: user.id,
  };

  if (status === "published") {
    updatePayload.approval_status = "approved";
  }

  const response = await supabaseAdmin
    .from("family_participation_items")
    .update(updatePayload)
    .eq("id", itemId);

  if (response.error) {
    return {
      ok: false,
      code: "status-update-failed",
    };
  }

  if (status === "published") {
    await notifyFamilyParticipationPublished(
      itemId,
    );
  }

  revalidateFamilyParticipation();
  return { ok: true };
}