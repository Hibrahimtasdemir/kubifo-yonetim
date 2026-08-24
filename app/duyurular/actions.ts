"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { notifyAnnouncementPublished } from "@/lib/push/events";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const PRIORITIES = ["normal", "important", "urgent"] as const;
const TARGET_MODES = ["all", "teachers", "guardians", "classes"] as const;
const CLASS_AUDIENCES = ["all", "teachers", "guardians"] as const;

type Priority = (typeof PRIORITIES)[number];
type TargetMode = (typeof TARGET_MODES)[number];
type ClassAudience = (typeof CLASS_AUDIENCES)[number];

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);
  return typeof value === "string" ? value.trim() : "";
}

function redirectWithError(code: string): never {
  redirect(`/duyurular/yeni?error=${encodeURIComponent(code)}`);
}

function isOneOf<T extends readonly string[]>(
  value: string,
  values: T,
): value is T[number] {
  return values.includes(value as T[number]);
}

function parseClock(hour: string, minute: string): string | null {
  if (!/^(?:[01]\d|2[0-3])$/.test(hour)) return null;
  if (!/^[0-5]\d$/.test(minute)) return null;
  return `${hour}:${minute}`;
}

function getZonedParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);

  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

function berlinLocalToIso(
  dateValue: string,
  timeValue: string,
): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) return null;
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(timeValue)) return null;

  const [year, month, day] = dateValue.split("-").map(Number);
  const [hour, minute] = timeValue.split(":").map(Number);

  if (
    !year ||
    !month ||
    !day ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }

  const targetWallClock = Date.UTC(
    year,
    month - 1,
    day,
    hour,
    minute,
    0,
  );

  let utcGuess = targetWallClock;

  for (let index = 0; index < 3; index += 1) {
    const actual = getZonedParts(new Date(utcGuess), "Europe/Berlin");

    const actualWallClock = Date.UTC(
      actual.year,
      actual.month - 1,
      actual.day,
      actual.hour,
      actual.minute,
      actual.second,
    );

    utcGuess += targetWallClock - actualWallClock;
  }

  const result = new Date(utcGuess);
  const verified = getZonedParts(result, "Europe/Berlin");

  if (
    verified.year !== year ||
    verified.month !== month ||
    verified.day !== day ||
    verified.hour !== hour ||
    verified.minute !== minute
  ) {
    return null;
  }

  return result.toISOString();
}

function parseOptionalBerlinDateTime(
  formData: FormData,
  prefix: "publish" | "expires",
) {
  const date = getTextValue(formData, `${prefix}Date`);
  const hour = getTextValue(formData, `${prefix}TimeHour`);
  const minute = getTextValue(formData, `${prefix}TimeMinute`);

  const hasAnyValue = Boolean(date || hour || minute);

  if (!hasAnyValue) {
    return {
      provided: false as const,
      iso: null,
    };
  }

  if (!date || !hour || !minute) {
    return {
      provided: true as const,
      iso: null,
    };
  }

  const clock = parseClock(hour, minute);

  return {
    provided: true as const,
    iso: clock ? berlinLocalToIso(date, clock) : null,
  };
}

export async function createAnnouncement(formData: FormData) {
  const currentUser = await requirePermission(
    "communication.announcements.manage",
  );

  const submitMode = getTextValue(formData, "submitMode");
  const priorityValue = getTextValue(formData, "priority");
  const targetModeValue = getTextValue(formData, "targetMode");
  const classAudienceValue =
    getTextValue(formData, "classAudience") || "all";

  if (submitMode !== "draft" && submitMode !== "publish") {
    redirectWithError("invalid-submit-mode");
  }

  if (!isOneOf(priorityValue, PRIORITIES)) {
    redirectWithError("invalid-priority");
  }

  if (!isOneOf(targetModeValue, TARGET_MODES)) {
    redirectWithError("invalid-target");
  }

  if (!isOneOf(classAudienceValue, CLASS_AUDIENCES)) {
    redirectWithError("invalid-target");
  }

  const priority: Priority = priorityValue;
  const targetMode: TargetMode = targetModeValue;
  const classAudience: ClassAudience = classAudienceValue;

  const titleTr = getTextValue(formData, "titleTr");
  const bodyTr = getTextValue(formData, "bodyTr");
  const titleDe = getTextValue(formData, "titleDe");
  const bodyDe = getTextValue(formData, "bodyDe");

  const trHasAny = Boolean(titleTr || bodyTr);
  const deHasAny = Boolean(titleDe || bodyDe);

  if (!trHasAny && !deHasAny) {
    redirectWithError("content-required");
  }

  if (
    (trHasAny && (!titleTr || !bodyTr)) ||
    (deHasAny && (!titleDe || !bodyDe))
  ) {
    redirectWithError("incomplete-language");
  }

  for (const title of [titleTr, titleDe]) {
    if (title && (title.length < 2 || title.length > 250)) {
      redirectWithError("invalid-title");
    }
  }

  for (const body of [bodyTr, bodyDe]) {
    if (body && (body.length < 2 || body.length > 12000)) {
      redirectWithError("invalid-body");
    }
  }

  const localizedContents = [
    trHasAny
      ? {
          locale: "tr",
          title: titleTr,
          body: bodyTr,
        }
      : null,
    deHasAny
      ? {
          locale: "de",
          title: titleDe,
          body: bodyDe,
        }
      : null,
  ].filter(
    (
      item,
    ): item is {
      locale: string;
      title: string;
      body: string;
    } => Boolean(item),
  );

  const publishDateTime = parseOptionalBerlinDateTime(
    formData,
    "publish",
  );
  const expiresDateTime = parseOptionalBerlinDateTime(
    formData,
    "expires",
  );

  if (publishDateTime.provided && !publishDateTime.iso) {
    redirectWithError("invalid-publish-time");
  }

  if (expiresDateTime.provided && !expiresDateTime.iso) {
    redirectWithError("invalid-expiry-time");
  }

  const publishAt =
    submitMode === "publish"
      ? publishDateTime.iso ?? new Date().toISOString()
      : publishDateTime.iso;

  const expiresAt = expiresDateTime.iso;

  if (
    publishAt &&
    expiresAt &&
    new Date(expiresAt).getTime() <= new Date(publishAt).getTime()
  ) {
    redirectWithError("invalid-window");
  }

  const selectedClassIds = Array.from(
    new Set(
      formData
        .getAll("classId")
        .filter(
          (value): value is string =>
            typeof value === "string" && UUID_PATTERN.test(value),
        ),
    ),
  );

  const targets: Array<{
    audience: "all" | "teachers" | "guardians";
    class_id: string | null;
  }> = [];

  if (targetMode === "classes") {
    if (selectedClassIds.length === 0) {
      redirectWithError("class-required");
    }

    const { data: classRows, error: classError } =
      await supabaseAdmin
        .from("classes")
        .select("id")
        .in("id", selectedClassIds)
        .eq("is_active", true);

    if (classError) {
      console.error("[Duyuru sınıf hedefleri doğrulanamadı]", {
        message: classError.message,
        code: classError.code,
      });
      redirectWithError("class-validation-failed");
    }

    const validClassIds = new Set(
      (classRows ?? []).map((row) => row.id),
    );

    if (
      validClassIds.size !== selectedClassIds.length ||
      selectedClassIds.some((id) => !validClassIds.has(id))
    ) {
      redirectWithError("invalid-class");
    }

    for (const classId of selectedClassIds) {
      targets.push({
        audience: classAudience,
        class_id: classId,
      });
    }
  } else {
    targets.push({
      audience: targetMode,
      class_id: null,
    });
  }

  const { data: announcementId, error: createError } =
    await supabaseAdmin.rpc("create_announcement", {
      p_status: submitMode === "publish" ? "published" : "draft",
      p_priority: priority,
      p_publish_at: publishAt,
      p_expires_at: expiresAt,
      p_created_by_user_id: currentUser.id,
      p_contents: localizedContents,
      p_targets: targets,
    });

  if (
    createError ||
    typeof announcementId !== "string" ||
    !UUID_PATTERN.test(announcementId)
  ) {
    console.error("[Duyuru oluşturulamadı]", {
      message: createError?.message,
      code: createError?.code,
      details: createError?.details,
      hint: createError?.hint,
    });
    redirectWithError("save-failed");
  }

  const auditTitle = titleTr || titleDe || "Başlıksız duyuru";

  await createAuditLog({
    actorUserId: currentUser.id,
    action:
      submitMode === "publish"
        ? "announcement_published"
        : "announcement_draft_created",
    entityType: "announcement",
    entityId: announcementId,
    summary:
      submitMode === "publish"
        ? `Duyuru yayınlandı: ${auditTitle}.`
        : `Duyuru taslağı oluşturuldu: ${auditTitle}.`,
    metadata: {
      priority,
      target_mode: targetMode,
      class_audience:
        targetMode === "classes" ? classAudience : null,
      class_count:
        targetMode === "classes" ? selectedClassIds.length : 0,
      locales: localizedContents.map((item) => item.locale),
      publish_at: publishAt,
      expires_at: expiresAt,
    },
  });

  if (submitMode === "publish") {
    await notifyAnnouncementPublished(
      announcementId,
    );
  }

  revalidatePath("/duyurular");
  revalidatePath("/dashboard");
  revalidatePath("/islem-gecmisi");

  redirect(
    `/duyurular?success=${
      submitMode === "publish"
        ? "announcement-published"
        : "announcement-draft-created"
    }`,
  );
}