"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { getAnnouncementAccess } from "@/lib/announcements/access";
import { hasPermission } from "@/lib/permissions";
import { notifyAnnouncementPublished } from "@/lib/push/events";
import { supabaseAdmin } from "@/lib/supabase/admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const PRIORITIES = ["normal", "important", "urgent"] as const;
const TARGET_MODES = ["all", "teachers", "guardians", "classes"] as const;
const CLASS_AUDIENCES = ["all", "teachers", "guardians"] as const;

type Priority = (typeof PRIORITIES)[number];
type TargetMode = (typeof TARGET_MODES)[number];
type ClassAudience = (typeof CLASS_AUDIENCES)[number];

type CopyContentRow = {
  locale: "tr" | "de";
  title: string;
  body: string;
};

type CopyTargetRow = {
  audience: "all" | "teachers" | "guardians";
  class_id: string | null;
};

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);
  return typeof value === "string" ? value.trim() : "";
}

function isOneOf<T extends readonly string[]>(
  value: string,
  values: T,
): value is T[number] {
  return values.includes(value as T[number]);
}

function detailRedirect(
  announcementId: string,
  type: "success" | "error",
  code: string,
): never {
  redirect(
    `/duyurular/${announcementId}?${type}=${encodeURIComponent(code)}`,
  );
}

function editRedirect(
  announcementId: string,
  code: string,
): never {
  redirect(
    `/duyurular/${announcementId}/duzenle?error=${encodeURIComponent(code)}`,
  );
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

function revalidateAnnouncementPages(announcementId: string) {
  revalidatePath("/duyurular");
  revalidatePath(`/duyurular/${announcementId}`);
  revalidatePath(`/duyurular/${announcementId}/duzenle`);
  revalidatePath("/dashboard");
  revalidatePath("/islem-gecmisi");
}

async function getAnnouncementAuditTitle(
  announcementId: string,
) {
  const { data } = await supabaseAdmin
    .from("announcement_contents")
    .select("locale, title")
    .eq("announcement_id", announcementId);

  const rows =
    (data ?? []) as Array<{ locale: string; title: string }>;

  return (
    rows.find((row) => row.locale === "tr")?.title ??
    rows.find((row) => row.locale === "de")?.title ??
    "Başlıksız duyuru"
  );
}

export async function markAnnouncementRead(
  announcementId: string,
) {
  if (!UUID_PATTERN.test(announcementId)) {
    return {
      ok: false,
      recorded: false,
    };
  }

  const currentUser = await requirePermission(
    "communication.announcements.view",
  );

  if (
    hasPermission(
      currentUser.role,
      "communication.announcements.manage",
    )
  ) {
    return {
      ok: true,
      recorded: false,
    };
  }

  const access = await getAnnouncementAccess(
    currentUser,
    announcementId,
  );

  if (!access.found || !access.allowed) {
    return {
      ok: false,
      recorded: false,
    };
  }

  const { error } = await supabaseAdmin.rpc(
    "record_announcement_read",
    {
      p_announcement_id: announcementId,
      p_user_id: currentUser.id,
    },
  );

  if (error) {
    console.error("[Duyuru okunma kaydı oluşturulamadı]", {
      announcementId,
      userId: currentUser.id,
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
    });

    return {
      ok: false,
      recorded: false,
    };
  }

  const { error: notificationStateError } =
    await supabaseAdmin
      .from("notification_user_states")
      .upsert(
        {
          user_id: currentUser.id,
          notification_type: "announcement",
          source_id: announcementId,
          read_at: new Date().toISOString(),
        },
        {
          onConflict:
            "user_id,notification_type,source_id",
        },
      );

  if (notificationStateError) {
    console.error(
      "[Duyuru bildirim durumu güncellenemedi]",
      {
        announcementId,
        userId: currentUser.id,
        message: notificationStateError.message,
        code: notificationStateError.code,
      },
    );
  }

  revalidatePath("/duyurular");
  revalidatePath("/bildirimler");
  revalidatePath("/dashboard");
  revalidatePath(`/duyurular/${announcementId}`);
  revalidatePath("/", "layout");

  return {
    ok: true,
    recorded: true,
  };
}

export async function updateAnnouncement(formData: FormData) {
  const currentUser = await requirePermission(
    "communication.announcements.manage",
  );

  const announcementId = getTextValue(formData, "announcementId");

  if (!UUID_PATTERN.test(announcementId)) {
    redirect("/duyurular");
  }

  const access = await getAnnouncementAccess(
    currentUser,
    announcementId,
  );

  if (!access.found || !access.announcement) {
    redirect("/duyurular");
  }

  if (access.announcement.status === "archived") {
    detailRedirect(
      announcementId,
      "error",
      "archived-readonly",
    );
  }

  const priorityValue = getTextValue(formData, "priority");
  const targetModeValue = getTextValue(formData, "targetMode");
  const classAudienceValue =
    getTextValue(formData, "classAudience") || "all";

  if (!isOneOf(priorityValue, PRIORITIES)) {
    editRedirect(announcementId, "invalid-priority");
  }

  if (!isOneOf(targetModeValue, TARGET_MODES)) {
    editRedirect(announcementId, "invalid-target");
  }

  if (!isOneOf(classAudienceValue, CLASS_AUDIENCES)) {
    editRedirect(announcementId, "invalid-target");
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
    editRedirect(announcementId, "content-required");
  }

  if (
    (trHasAny && (!titleTr || !bodyTr)) ||
    (deHasAny && (!titleDe || !bodyDe))
  ) {
    editRedirect(announcementId, "incomplete-language");
  }

  for (const title of [titleTr, titleDe]) {
    if (title && (title.length < 2 || title.length > 250)) {
      editRedirect(announcementId, "invalid-title");
    }
  }

  for (const body of [bodyTr, bodyDe]) {
    if (body && (body.length < 2 || body.length > 12000)) {
      editRedirect(announcementId, "invalid-body");
    }
  }

  const contents = [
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
    editRedirect(announcementId, "invalid-publish-time");
  }

  if (expiresDateTime.provided && !expiresDateTime.iso) {
    editRedirect(announcementId, "invalid-expiry-time");
  }

  const publishAt = publishDateTime.iso;
  const expiresAt = expiresDateTime.iso;

  if (
    publishAt &&
    expiresAt &&
    new Date(expiresAt).getTime() <=
      new Date(publishAt).getTime()
  ) {
    editRedirect(announcementId, "invalid-window");
  }

  const selectedClassIds = Array.from(
    new Set(
      formData
        .getAll("classId")
        .filter(
          (value): value is string =>
            typeof value === "string" &&
            UUID_PATTERN.test(value),
        ),
    ),
  );

  const targets: Array<{
    audience: "all" | "teachers" | "guardians";
    class_id: string | null;
  }> = [];

  if (targetMode === "classes") {
    if (selectedClassIds.length === 0) {
      editRedirect(announcementId, "class-required");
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

      editRedirect(
        announcementId,
        "class-validation-failed",
      );
    }

    const validClassIds = new Set(
      (classRows ?? []).map((row) => row.id),
    );

    if (
      validClassIds.size !== selectedClassIds.length ||
      selectedClassIds.some((id) => !validClassIds.has(id))
    ) {
      editRedirect(announcementId, "invalid-class");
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

  const { error } = await supabaseAdmin.rpc(
    "update_announcement",
    {
      p_announcement_id: announcementId,
      p_priority: priority,
      p_publish_at: publishAt,
      p_expires_at: expiresAt,
      p_contents: contents,
      p_targets: targets,
    },
  );

  if (error) {
    console.error("[Duyuru güncellenemedi]", {
      announcementId,
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
    });

    editRedirect(announcementId, "save-failed");
  }

  const auditTitle =
    titleTr || titleDe || "Başlıksız duyuru";

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "announcement_updated",
    entityType: "announcement",
    entityId: announcementId,
    summary: `Duyuru güncellendi: ${auditTitle}.`,
    metadata: {
      status: access.announcement.status,
      priority,
      target_mode: targetMode,
      class_audience:
        targetMode === "classes" ? classAudience : null,
      class_count:
        targetMode === "classes"
          ? selectedClassIds.length
          : 0,
      locales: contents.map((item) => item.locale),
      publish_at: publishAt,
      expires_at: expiresAt,
    },
  });

  revalidateAnnouncementPages(announcementId);
  detailRedirect(
    announcementId,
    "success",
    "announcement-updated",
  );
}

export async function publishAnnouncement(
  formData: FormData,
) {
  const currentUser = await requirePermission(
    "communication.announcements.manage",
  );

  const announcementId = getTextValue(
    formData,
    "announcementId",
  );

  if (!UUID_PATTERN.test(announcementId)) {
    redirect("/duyurular");
  }

  const access = await getAnnouncementAccess(
    currentUser,
    announcementId,
  );

  if (
    !access.found ||
    !access.announcement ||
    access.announcement.status !== "draft"
  ) {
    detailRedirect(
      announcementId,
      "error",
      "publish-not-allowed",
    );
  }

  const { error } = await supabaseAdmin.rpc(
    "publish_announcement",
    {
      p_announcement_id: announcementId,
      p_actor_user_id: currentUser.id,
    },
  );

  if (error) {
    console.error("[Duyuru yayınlanamadı]", {
      announcementId,
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
    });

    detailRedirect(
      announcementId,
      "error",
      "publish-failed",
    );
  }

  const title = await getAnnouncementAuditTitle(
    announcementId,
  );

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "announcement_published",
    entityType: "announcement",
    entityId: announcementId,
    summary: `Duyuru yayınlandı: ${title}.`,
    metadata: {
      source: "announcement-detail",
    },
  });

  await notifyAnnouncementPublished(
    announcementId,
  );

  revalidateAnnouncementPages(announcementId);
  detailRedirect(
    announcementId,
    "success",
    "announcement-published",
  );
}

export async function archiveAnnouncement(
  formData: FormData,
) {
  const currentUser = await requirePermission(
    "communication.announcements.manage",
  );

  const announcementId = getTextValue(
    formData,
    "announcementId",
  );

  if (!UUID_PATTERN.test(announcementId)) {
    redirect("/duyurular");
  }

  const access = await getAnnouncementAccess(
    currentUser,
    announcementId,
  );

  if (
    !access.found ||
    !access.announcement ||
    access.announcement.status === "archived"
  ) {
    detailRedirect(
      announcementId,
      "error",
      "archive-not-allowed",
    );
  }

  const title = await getAnnouncementAuditTitle(
    announcementId,
  );

  const { error } = await supabaseAdmin.rpc(
    "archive_announcement",
    {
      p_announcement_id: announcementId,
    },
  );

  if (error) {
    console.error("[Duyuru arşivlenemedi]", {
      announcementId,
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
    });

    detailRedirect(
      announcementId,
      "error",
      "archive-failed",
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "announcement_archived",
    entityType: "announcement",
    entityId: announcementId,
    summary: `Duyuru arşivlendi: ${title}.`,
    metadata: {
      previous_status: access.announcement.status,
    },
  });

  revalidateAnnouncementPages(announcementId);
  detailRedirect(
    announcementId,
    "success",
    "announcement-archived",
  );
}

export async function copyArchivedAnnouncement(
  formData: FormData,
) {
  const currentUser = await requirePermission(
    "communication.announcements.manage",
  );

  const sourceAnnouncementId = getTextValue(
    formData,
    "announcementId",
  );

  if (!UUID_PATTERN.test(sourceAnnouncementId)) {
    redirect("/duyurular");
  }

  const access = await getAnnouncementAccess(
    currentUser,
    sourceAnnouncementId,
  );

  if (
    !access.found ||
    !access.announcement ||
    access.announcement.status !== "archived"
  ) {
    detailRedirect(
      sourceAnnouncementId,
      "error",
      "copy-not-allowed",
    );
  }

  const [contentResponse, targetResponse] = await Promise.all([
    supabaseAdmin
      .from("announcement_contents")
      .select("locale, title, body")
      .eq("announcement_id", sourceAnnouncementId),
    supabaseAdmin
      .from("announcement_targets")
      .select("audience, class_id")
      .eq("announcement_id", sourceAnnouncementId),
  ]);

  if (contentResponse.error || targetResponse.error) {
    console.error("[Arşivlenmiş duyuru kopyalama verileri alınamadı]", {
      sourceAnnouncementId,
      contentError: contentResponse.error?.message ?? null,
      targetError: targetResponse.error?.message ?? null,
    });

    detailRedirect(
      sourceAnnouncementId,
      "error",
      "copy-failed",
    );
  }

  const contents =
    (contentResponse.data ?? []) as CopyContentRow[];
  const targets =
    (targetResponse.data ?? []) as CopyTargetRow[];

  if (contents.length === 0 || targets.length === 0) {
    detailRedirect(
      sourceAnnouncementId,
      "error",
      "copy-failed",
    );
  }

  const { data: newAnnouncementId, error } =
    await supabaseAdmin.rpc("create_announcement", {
      p_status: "draft",
      p_priority: access.announcement.priority,
      p_publish_at: null,
      p_expires_at: null,
      p_created_by_user_id: currentUser.id,
      p_contents: contents,
      p_targets: targets,
    });

  if (
    error ||
    typeof newAnnouncementId !== "string" ||
    !UUID_PATTERN.test(newAnnouncementId)
  ) {
    console.error("[Arşivlenmiş duyuru kopyalanamadı]", {
      sourceAnnouncementId,
      message: error?.message ?? "Yeni duyuru ID alınamadı",
      code: error?.code ?? null,
      details: error?.details ?? null,
      hint: error?.hint ?? null,
    });

    detailRedirect(
      sourceAnnouncementId,
      "error",
      "copy-failed",
    );
  }

  const sourceTitle =
    contents.find((row) => row.locale === "tr")?.title ??
    contents.find((row) => row.locale === "de")?.title ??
    "Başlıksız duyuru";

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "announcement_copied_from_archive",
    entityType: "announcement",
    entityId: newAnnouncementId,
    summary: `Arşivlenmiş duyuru yeni taslak olarak kopyalandı: ${sourceTitle}.`,
    metadata: {
      source_announcement_id: sourceAnnouncementId,
      copied_priority: access.announcement.priority,
      copied_locales: contents.map((item) => item.locale),
      copied_target_count: targets.length,
      publish_schedule_copied: false,
      read_history_copied: false,
    },
  });

  revalidatePath("/duyurular");
  revalidatePath(`/duyurular/${sourceAnnouncementId}`);
  revalidatePath(`/duyurular/${newAnnouncementId}`);
  revalidatePath("/islem-gecmisi");

  redirect(
    `/duyurular/${newAnnouncementId}/duzenle?success=announcement-copied`,
  );
}