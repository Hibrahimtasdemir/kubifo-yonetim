"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAuditLog } from "@/lib/audit";
import { requirePermission } from "@/lib/auth";
import {
  BOARD_MEETING_MINUTE_MIME_TYPES,
  BOARD_MEETING_MINUTES_BUCKET,
  MAX_BOARD_MEETING_MINUTE_BYTES,
  type BoardMeetingMinuteStatus,
} from "@/lib/board/meeting-minutes";
import { supabaseAdmin } from "@/lib/supabase/admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const FILE_MIME_BY_EXTENSION: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

type MinuteMetadataInput = {
  meetingDate: string;
  title: string;
  meetingNumber: string;
  location: string;
  attendees: string;
  summary: string;
  status: string;
};

type MinuteFileInput = {
  originalFileName: string;
  mimeType: string;
  fileSizeBytes: number;
};

type UploadTicketResult =
  | {
      ok: true;
      path: string;
      token: string;
      contentType: string;
    }
  | {
      ok: false;
      code: string;
    };

type FinalizeResult =
  | {
      ok: true;
      id: string;
    }
  | {
      ok: false;
      code: string;
    };

type NormalizedMinuteMetadata = {
  meetingDate: string;
  title: string;
  meetingNumber: string | null;
  location: string | null;
  attendees: string | null;
  summary: string | null;
  status: BoardMeetingMinuteStatus;
};

type NormalizedMinuteFile = {
  originalFileName: string;
  mimeType: string;
  fileSizeBytes: number;
};

function isValidUuid(value: string) {
  return UUID_PATTERN.test(value);
}

function isValidIsoDate(value: string) {
  if (!ISO_DATE_PATTERN.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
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

  const fallbackBase = safeBase || "protokol";

  return extension
    ? `${fallbackBase}.${extension.replace(/[^a-z0-9]/g, "").slice(0, 10)}`
    : fallbackBase;
}

function normalizeNullableText(value: string) {
  const normalized = value.trim();

  return normalized || null;
}

function validateMinuteMetadata(
  input: MinuteMetadataInput
):
  | { ok: true; value: NormalizedMinuteMetadata }
  | { ok: false; code: string } {
  const meetingDate = input.meetingDate.trim();
  const title = input.title.replace(/\s+/g, " ").trim();
  const meetingNumber = input.meetingNumber.trim();
  const location = input.location.trim();
  const attendees = input.attendees.trim();
  const summary = input.summary.trim();
  const status = input.status.trim();

  if (!isValidIsoDate(meetingDate)) {
    return { ok: false, code: "invalid-meeting-date" };
  }

  if (title.length < 2 || title.length > 200) {
    return { ok: false, code: "invalid-title" };
  }

  if (meetingNumber.length > 50) {
    return { ok: false, code: "meeting-number-too-long" };
  }

  if (location.length > 200) {
    return { ok: false, code: "location-too-long" };
  }

  if (attendees.length > 2000) {
    return { ok: false, code: "attendees-too-long" };
  }

  if (summary.length > 3000) {
    return { ok: false, code: "summary-too-long" };
  }

  if (status !== "draft" && status !== "final") {
    return { ok: false, code: "invalid-status" };
  }

  return {
    ok: true,
    value: {
      meetingDate,
      title,
      meetingNumber: normalizeNullableText(meetingNumber),
      location: normalizeNullableText(location),
      attendees: normalizeNullableText(attendees),
      summary: normalizeNullableText(summary),
      status,
    },
  };
}

function validateMinuteFile(
  input: MinuteFileInput
):
  | { ok: true; value: NormalizedMinuteFile }
  | { ok: false; code: string } {
  const originalFileName = input.originalFileName.trim();

  if (!originalFileName || originalFileName.length > 255) {
    return { ok: false, code: "invalid-file-name" };
  }

  if (
    !Number.isInteger(input.fileSizeBytes) ||
    input.fileSizeBytes < 1 ||
    input.fileSizeBytes > MAX_BOARD_MEETING_MINUTE_BYTES
  ) {
    return { ok: false, code: "invalid-file-size" };
  }

  const mimeType = normalizeFileMimeType(input.mimeType, originalFileName);

  if (
    !BOARD_MEETING_MINUTE_MIME_TYPES.includes(
      mimeType as (typeof BOARD_MEETING_MINUTE_MIME_TYPES)[number]
    )
  ) {
    return { ok: false, code: "unsupported-file-type" };
  }

  return {
    ok: true,
    value: {
      originalFileName,
      mimeType,
      fileSizeBytes: input.fileSizeBytes,
    },
  };
}

function getStoragePrefix(meetingDate: string) {
  return `${meetingDate.slice(0, 7)}/`;
}

function isValidStoragePath(storagePath: string, meetingDate: string) {
  const prefix = getStoragePrefix(meetingDate);

  return (
    storagePath.length <= 1000 &&
    storagePath.startsWith(prefix) &&
    !storagePath.includes("..") &&
    !storagePath.includes("\\")
  );
}

async function removeUploadedFile(storagePath: string) {
  const response = await supabaseAdmin.storage
    .from(BOARD_MEETING_MINUTES_BUCKET)
    .remove([storagePath]);

  if (response.error) {
    console.error("[Yönetim kurulu protokol dosyası temizlenemedi]", {
      path: storagePath,
      message: response.error.message,
    });
  }
}

function revalidateBoardMinutePages() {
  revalidatePath("/yonetim-kurulu");
  revalidatePath("/yonetim-kurulu/protokoller");
  revalidatePath("/islem-gecmisi");
}

export async function createBoardMeetingMinuteUploadTicket(
  input: MinuteMetadataInput & MinuteFileInput
): Promise<UploadTicketResult> {
  await requirePermission("association.boardMinutes.manage");

  const metadataValidation = validateMinuteMetadata(input);
  const fileValidation = validateMinuteFile(input);

  if (!metadataValidation.ok) {
    return metadataValidation;
  }

  if (!fileValidation.ok) {
    return fileValidation;
  }

  const storagePath = [
    metadataValidation.value.meetingDate.slice(0, 7),
    `${randomUUID()}-${sanitizeFileName(
      fileValidation.value.originalFileName
    )}`,
  ].join("/");

  const signedUploadResponse = await supabaseAdmin.storage
    .from(BOARD_MEETING_MINUTES_BUCKET)
    .createSignedUploadUrl(storagePath, {
      upsert: false,
    });

  if (
    signedUploadResponse.error ||
    !signedUploadResponse.data?.token ||
    !signedUploadResponse.data.path
  ) {
    console.error("[Protokol yükleme bileti oluşturulamadı]", {
      message: signedUploadResponse.error?.message,
      storagePath,
    });

    return {
      ok: false,
      code: "upload-ticket-failed",
    };
  }

  return {
    ok: true,
    path: signedUploadResponse.data.path,
    token: signedUploadResponse.data.token,
    contentType: fileValidation.value.mimeType,
  };
}

export async function finalizeBoardMeetingMinuteUpload(
  input: MinuteMetadataInput &
    MinuteFileInput & {
      storagePath: string;
    }
): Promise<FinalizeResult> {
  const currentUser = await requirePermission(
    "association.boardMinutes.manage"
  );

  const metadataValidation = validateMinuteMetadata(input);
  const fileValidation = validateMinuteFile(input);

  if (!metadataValidation.ok) {
    if (
      isValidIsoDate(input.meetingDate) &&
      isValidStoragePath(input.storagePath, input.meetingDate)
    ) {
      await removeUploadedFile(input.storagePath);
    }

    return metadataValidation;
  }

  if (!fileValidation.ok) {
    if (
      isValidStoragePath(
        input.storagePath,
        metadataValidation.value.meetingDate
      )
    ) {
      await removeUploadedFile(input.storagePath);
    }

    return fileValidation;
  }

  const metadata = metadataValidation.value;
  const file = fileValidation.value;

  if (!isValidStoragePath(input.storagePath, metadata.meetingDate)) {
    return {
      ok: false,
      code: "invalid-storage-path",
    };
  }

  const isFinal = metadata.status === "final";
  const finalizedAt = isFinal ? new Date().toISOString() : null;
  const finalizedByUserId = isFinal ? currentUser.id : null;

  const { data: minute, error } = await supabaseAdmin
    .from("board_meeting_minutes")
    .insert({
      meeting_date: metadata.meetingDate,
      title: metadata.title,
      meeting_number: metadata.meetingNumber,
      location: metadata.location,
      attendees: metadata.attendees,
      summary: metadata.summary,
      status: metadata.status,
      storage_bucket: BOARD_MEETING_MINUTES_BUCKET,
      storage_path: input.storagePath,
      original_file_name: file.originalFileName,
      mime_type: file.mimeType,
      file_size_bytes: file.fileSizeBytes,
      created_by_user_id: currentUser.id,
      finalized_by_user_id: finalizedByUserId,
      finalized_at: finalizedAt,
    })
    .select("id")
    .single();

  if (error || !minute) {
    console.error("[Yönetim kurulu protokolü kaydedilemedi]", {
      message: error?.message,
      code: error?.code,
      details: error?.details,
      hint: error?.hint,
    });

    await removeUploadedFile(input.storagePath);

    return {
      ok: false,
      code: "metadata-save-failed",
    };
  }

  try {
    await createAuditLog({
      actorUserId: currentUser.id,
      action: "board_meeting_minute_created",
      entityType: "board_meeting_minute",
      entityId: minute.id,
      summary: `Yönetim kurulu protokolü eklendi: ${metadata.title}.`,
      metadata: {
        meeting_date: metadata.meetingDate,
        meeting_number: metadata.meetingNumber,
        status: metadata.status,
        has_location: Boolean(metadata.location),
        has_attendees: Boolean(metadata.attendees),
        has_summary: Boolean(metadata.summary),
        original_file_name: file.originalFileName,
        mime_type: file.mimeType,
        file_size_bytes: file.fileSizeBytes,
      },
    });
  } catch (auditError) {
    console.error("[Protokol audit kaydı oluşturulamadı]", auditError);
  }

  revalidateBoardMinutePages();

  return {
    ok: true,
    id: minute.id,
  };
}

export async function finalizeBoardMeetingMinute(formData: FormData) {
  const currentUser = await requirePermission(
    "association.boardMinutes.manage"
  );

  const minuteId = getTextValue(formData, "minuteId");

  if (!isValidUuid(minuteId)) {
    redirect(
      `/yonetim-kurulu/protokoller?error=${encodeURIComponent(
        "Geçersiz protokol kaydı."
      )}`
    );
  }

  const { data: existingMinute, error: existingError } = await supabaseAdmin
    .from("board_meeting_minutes")
    .select("id, title, status")
    .eq("id", minuteId)
    .maybeSingle();

  if (existingError || !existingMinute) {
    redirect(
      `/yonetim-kurulu/protokoller?error=${encodeURIComponent(
        "Protokol kaydı bulunamadı."
      )}`
    );
  }

  if (existingMinute.status === "final") {
    redirect(
      `/yonetim-kurulu/protokoller/${minuteId}?success=already-final`
    );
  }

  const { data: updatedMinute, error: updateError } = await supabaseAdmin
    .from("board_meeting_minutes")
    .update({
      status: "final",
      finalized_by_user_id: currentUser.id,
      finalized_at: new Date().toISOString(),
    })
    .eq("id", minuteId)
    .eq("status", "draft")
    .select("id, title")
    .maybeSingle();

  if (updateError || !updatedMinute) {
    const { data: latestMinute } = await supabaseAdmin
      .from("board_meeting_minutes")
      .select("status")
      .eq("id", minuteId)
      .maybeSingle();

    if (latestMinute?.status === "final") {
      redirect(
        `/yonetim-kurulu/protokoller/${minuteId}?success=already-final`
      );
    }

    redirect(
      `/yonetim-kurulu/protokoller/${minuteId}?error=${encodeURIComponent(
        "Protokol kesinleştirilemedi. Lütfen tekrar deneyin."
      )}`
    );
  }

  try {
    await createAuditLog({
      actorUserId: currentUser.id,
      action: "board_meeting_minute_finalized",
      entityType: "board_meeting_minute",
      entityId: minuteId,
      summary: `Yönetim kurulu protokolü kesinleştirildi: ${updatedMinute.title}.`,
      metadata: {
        status: "final",
      },
    });
  } catch (auditError) {
    console.error("[Protokol kesinleştirme audit kaydı oluşturulamadı]", auditError);
  }

  revalidateBoardMinutePages();
  revalidatePath(`/yonetim-kurulu/protokoller/${minuteId}`);

  redirect(
    `/yonetim-kurulu/protokoller/${minuteId}?success=finalized`
  );
}