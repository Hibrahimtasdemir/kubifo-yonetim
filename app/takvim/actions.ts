"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyPermission } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import {
  canManageCalendarEvent,
  getCalendarAccessContext,
} from "@/lib/calendar/access";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { get24HourTimeFromForm } from "@/lib/time";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const CATEGORIES = [
  "general",
  "meeting",
  "trip",
  "special_program",
  "assessment",
  "class_activity",
  "deadline",
  "custom",
] as const;

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function fail(code: string): never {
  redirect(`/takvim/yeni?error=${encodeURIComponent(code)}`);
}


function berlinDateTime(date: string, time: string) {
  // Europe/Berlin offset cannot be safely hard-coded across DST.
  // Store an ISO timestamp created from a local Berlin wall-clock value
  // by resolving the current offset for that date.
  const probe = new Date(`${date}T${time}:00Z`);

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(probe);

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  const representedAsUtc = Date.UTC(
    Number(get("year")),
    Number(get("month")) - 1,
    Number(get("day")),
    Number(get("hour")),
    Number(get("minute")),
  );

  const offsetMs = representedAsUtc - probe.getTime();
  const localAsUtc = Date.parse(`${date}T${time}:00Z`);

  return new Date(localAsUtc - offsetMs).toISOString();
}

export async function createCalendarEvent(formData: FormData) {
  const user = await requireAnyPermission(
    "education.calendar.manageAll",
    "education.calendar.manageAssigned",
  );

  const access = await getCalendarAccessContext(user);
  const editorLocale =
    text(formData, "editorLocale") === "de" ? "de" : "tr";
  const requestedScope = text(formData, "scope");
  const category = text(formData, "category");
  const status = text(formData, "status");
  const startDate = text(formData, "startDate");
  const endDate = text(formData, "endDate");
  const isAllDay = text(formData, "isAllDay") === "on";
  const location = text(formData, "location").slice(0, 500);
  const titleTr = text(formData, "titleTr");
  const titleDe = text(formData, "titleDe");
  const descriptionTr = text(formData, "descriptionTr");
  const descriptionDe = text(formData, "descriptionDe");

  if (
    !CATEGORIES.includes(
      category as (typeof CATEGORIES)[number],
    )
  ) {
    fail("invalid-category");
  }

  if (!["draft", "published"].includes(status)) {
    fail("invalid-status");
  }

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(startDate) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(endDate) ||
    endDate < startDate
  ) {
    fail("invalid-date-range");
  }

  const primaryTitle =
    editorLocale === "de" ? titleDe : titleTr;

  if (
    primaryTitle.length < 2 ||
    primaryTitle.length > 250 ||
    titleTr.length > 250 ||
    titleDe.length > 250 ||
    descriptionTr.length > 5000 ||
    descriptionDe.length > 5000
  ) {
    fail("invalid-content");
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

  let scope: "association" | "class";
  let targets: Array<{
    target_type: "all" | "teachers" | "guardians" | "class";
    class_id: string | null;
  }>;

  if (access.canManageAll) {
    if (!["association", "class"].includes(requestedScope)) {
      fail("invalid-scope");
    }

    scope = requestedScope as "association" | "class";

    if (scope === "association") {
      const audience = text(formData, "audience");

      if (!["all", "teachers", "guardians"].includes(audience)) {
        fail("invalid-audience");
      }

      targets = [
        {
          target_type: audience as
            | "all"
            | "teachers"
            | "guardians",
          class_id: null,
        },
      ];
    } else {
      if (selectedClassIds.length === 0) {
        fail("class-required");
      }

      targets = selectedClassIds.map((classId) => ({
        target_type: "class" as const,
        class_id: classId,
      }));
    }
  } else {
    if (!access.canManageAssigned) {
      redirect("/yetkisiz");
    }

    scope = "class";

    if (selectedClassIds.length === 0) {
      fail("class-required");
    }

    const allowed = new Set(access.classIds);

    if (
      selectedClassIds.some((classId) => !allowed.has(classId))
    ) {
      redirect("/yetkisiz");
    }

    targets = selectedClassIds.map((classId) => ({
      target_type: "class" as const,
      class_id: classId,
    }));
  }

  const classIds = targets
    .map((target) => target.class_id)
    .filter((value): value is string => Boolean(value));

  if (classIds.length > 0) {
    const classResponse = await supabaseAdmin
      .from("classes")
      .select("id")
      .in("id", classIds)
      .eq("is_active", true);

    if (
      classResponse.error ||
      (classResponse.data ?? []).length !== classIds.length
    ) {
      fail("invalid-class");
    }
  }

  let startsAt: string;
  let endsAt: string;

  if (isAllDay) {
    startsAt = berlinDateTime(startDate, "00:00");
    endsAt = berlinDateTime(endDate, "23:59");
  } else {
    const startTime = get24HourTimeFromForm(formData, "startTime");
    const endTime = get24HourTimeFromForm(formData, "endTime");

    if (!startTime || !endTime) {
      fail("invalid-time");
    }

    startsAt = berlinDateTime(startDate, startTime);
    endsAt = berlinDateTime(endDate, endTime);

    if (endsAt < startsAt) {
      fail("invalid-date-range");
    }
  }

  const contents = [
    titleTr
      ? {
          locale: "tr",
          title: titleTr,
          description: descriptionTr,
        }
      : null,
    titleDe
      ? {
          locale: "de",
          title: titleDe,
          description: descriptionDe,
        }
      : null,
  ].filter(Boolean);

  const { data: eventId, error } = await supabaseAdmin.rpc(
    "create_calendar_event",
    {
      p_scope: scope,
      p_category: category,
      p_status: status,
      p_starts_at: startsAt,
      p_ends_at: endsAt,
      p_is_all_day: isAllDay,
      p_location: location,
      p_created_by_user_id: user.id,
      p_contents: contents,
      p_targets: targets,
    },
  );

  if (
    error ||
    typeof eventId !== "string" ||
    !UUID_PATTERN.test(eventId)
  ) {
    console.error("[Takvim etkinliği oluşturulamadı]", {
      message: error?.message,
      code: error?.code,
      details: error?.details,
      hint: error?.hint,
    });
    fail("save-failed");
  }

  await createAuditLog({
    actorUserId: user.id,
    action:
      status === "published"
        ? "calendar_event_published"
        : "calendar_event_draft_created",
    entityType: "calendar_event",
    entityId: eventId,
    summary:
      status === "published"
        ? `Takvim etkinliği yayınlandı: ${primaryTitle}.`
        : `Takvim etkinliği taslak olarak oluşturuldu: ${primaryTitle}.`,
    metadata: {
      scope,
      category,
      target_count: targets.length,
      starts_at: startsAt,
      ends_at: endsAt,
      is_all_day: isAllDay,
    },
  });

  revalidatePath("/takvim");
  revalidatePath("/dashboard");
  revalidatePath("/islem-gecmisi");

  redirect(
    `/takvim?success=${
      status === "published" ? "published" : "draft-created"
    }`,
  );
}

export async function transitionCalendarEventStatus(
  formData: FormData,
) {
  const user = await requireAnyPermission(
    "education.calendar.manageAll",
    "education.calendar.manageAssigned",
  );

  const eventId = text(formData, "eventId");
  const expectedStatus = text(
    formData,
    "expectedStatus",
  );
  const newStatus = text(
    formData,
    "newStatus",
  );

  if (
    !UUID_PATTERN.test(eventId) ||
    ![
      "draft",
      "published",
    ].includes(expectedStatus) ||
    ![
      "published",
      "cancelled",
    ].includes(newStatus)
  ) {
    redirect("/yetkisiz");
  }

  const validTransition =
    (expectedStatus === "draft" &&
      newStatus === "published") ||
    (expectedStatus === "published" &&
      newStatus === "cancelled");

  if (!validTransition) {
    redirect("/yetkisiz");
  }

  const access =
    await getCalendarAccessContext(user);

  const eventResponse =
    await supabaseAdmin
      .from("calendar_events")
      .select("id, scope, status")
      .eq("id", eventId)
      .maybeSingle();

  if (
    eventResponse.error ||
    !eventResponse.data
  ) {
    redirect("/takvim");
  }

  const event = eventResponse.data;

  if (event.status !== expectedStatus) {
    redirect(
      `/takvim/etkinlikler/${eventId}`,
    );
  }

  const targetResponse =
    await supabaseAdmin
      .from("calendar_event_targets")
      .select("target_type, class_id")
      .eq("event_id", eventId);

  if (targetResponse.error) {
    redirect("/yetkisiz");
  }

  const classTargetIds =
    (targetResponse.data ?? [])
      .filter(
        (target) =>
          target.target_type ===
            "class" &&
          Boolean(target.class_id),
      )
      .map(
        (target) =>
          target.class_id as string,
      );

  const allowedClassIds =
    new Set(access.classIds);

  const canManage =
    access.canManageAll ||
    (access.canManageAssigned &&
      event.scope === "class" &&
      classTargetIds.length > 0 &&
      classTargetIds.every(
        (classId) =>
          allowedClassIds.has(classId),
      ));

  if (!canManage) {
    redirect("/yetkisiz");
  }

  const { data, error } =
    await supabaseAdmin.rpc(
      "transition_calendar_event_status",
      {
        p_event_id: eventId,
        p_expected_status:
          expectedStatus,
        p_new_status: newStatus,
        p_updated_by_user_id: user.id,
      },
    );

  if (error || data !== true) {
    console.error(
      "[Takvim etkinliği durum geçişi başarısız]",
      {
        eventId,
        expectedStatus,
        newStatus,
        message: error?.message,
        code: error?.code,
      },
    );

    redirect(
      `/takvim/etkinlikler/${eventId}?error=transition-failed`,
    );
  }

  await createAuditLog({
    actorUserId: user.id,
    action:
      newStatus === "published"
        ? "calendar_event_published"
        : "calendar_event_cancelled",
    entityType: "calendar_event",
    entityId: eventId,
    summary:
      newStatus === "published"
        ? "Takvim etkinliği yayınlandı."
        : "Takvim etkinliği iptal edildi.",
    metadata: {
      previous_status:
        expectedStatus,
      new_status: newStatus,
    },
  });

  revalidatePath("/takvim");
  revalidatePath(
    `/takvim/etkinlikler/${eventId}`,
  );
  revalidatePath("/dashboard");
  revalidatePath("/islem-gecmisi");

  redirect(
    `/takvim/etkinlikler/${eventId}?success=${newStatus}`,
  );
}


export async function updateCalendarEventDraft(
  formData: FormData,
) {
  const user = await requireAnyPermission(
    "education.calendar.manageAll",
    "education.calendar.manageAssigned",
  );

  const eventId = text(formData, "eventId");

  if (!UUID_PATTERN.test(eventId)) {
    redirect("/yetkisiz");
  }

  const access =
    await getCalendarAccessContext(user);

  const eventResponse =
    await supabaseAdmin
      .from("calendar_events")
      .select("id, scope, status")
      .eq("id", eventId)
      .maybeSingle();

  if (
    eventResponse.error ||
    !eventResponse.data
  ) {
    redirect("/takvim");
  }

  const existing = eventResponse.data;

  if (existing.status !== "draft") {
    redirect(
      `/takvim/etkinlikler/${eventId}`,
    );
  }

  if (!(await canManageCalendarEvent(user, eventId))) {
    redirect("/yetkisiz");
  }

  const requestedScope =
    text(formData, "scope");

  const category =
    text(formData, "category");

  const startDate =
    text(formData, "startDate");

  const endDate =
    text(formData, "endDate");

  const isAllDay =
    text(formData, "isAllDay") === "on";

  const location =
    text(formData, "location").slice(
      0,
      500,
    );

  const titleTr =
    text(formData, "titleTr");

  const titleDe =
    text(formData, "titleDe");

  const descriptionTr =
    text(formData, "descriptionTr");

  const descriptionDe =
    text(formData, "descriptionDe");

  if (
    !CATEGORIES.includes(
      category as
        (typeof CATEGORIES)[number],
    )
  ) {
    redirect(
      `/takvim/etkinlikler/${eventId}/duzenle?error=invalid-category`,
    );
  }

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(
      startDate,
    ) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(
      endDate,
    ) ||
    endDate < startDate
  ) {
    redirect(
      `/takvim/etkinlikler/${eventId}/duzenle?error=invalid-date-range`,
    );
  }

  if (
    titleTr.length > 250 ||
    titleDe.length > 250 ||
    descriptionTr.length > 5000 ||
    descriptionDe.length > 5000 ||
    (titleTr.length < 2 &&
      titleDe.length < 2)
  ) {
    redirect(
      `/takvim/etkinlikler/${eventId}/duzenle?error=invalid-content`,
    );
  }

  const selectedClassIds =
    Array.from(
      new Set(
        formData
          .getAll("classId")
          .filter(
            (
              value,
            ): value is string =>
              typeof value === "string" &&
              UUID_PATTERN.test(value),
          ),
      ),
    );

  let scope: "association" | "class";

  let targets: Array<{
    target_type:
      | "all"
      | "teachers"
      | "guardians"
      | "class";
    class_id: string | null;
  }>;

  if (access.canManageAll) {
    if (
      ![
        "association",
        "class",
      ].includes(requestedScope)
    ) {
      redirect("/yetkisiz");
    }

    scope =
      requestedScope as
        | "association"
        | "class";

    if (scope === "association") {
      const audience =
        text(formData, "audience");

      if (
        ![
          "all",
          "teachers",
          "guardians",
        ].includes(audience)
      ) {
        redirect("/yetkisiz");
      }

      targets = [
        {
          target_type:
            audience as
              | "all"
              | "teachers"
              | "guardians",
          class_id: null,
        },
      ];
    } else {
      if (
        selectedClassIds.length === 0
      ) {
        redirect(
          `/takvim/etkinlikler/${eventId}/duzenle?error=class-required`,
        );
      }

      targets =
        selectedClassIds.map(
          (classId) => ({
            target_type:
              "class" as const,
            class_id: classId,
          }),
        );
    }
  } else {
    if (!access.canManageAssigned) {
      redirect("/yetkisiz");
    }

    scope = "class";

    if (
      selectedClassIds.length === 0
    ) {
      redirect(
        `/takvim/etkinlikler/${eventId}/duzenle?error=class-required`,
      );
    }

    const allowed =
      new Set(access.classIds);

    if (
      selectedClassIds.some(
        (classId) =>
          !allowed.has(classId),
      )
    ) {
      redirect("/yetkisiz");
    }

    targets =
      selectedClassIds.map(
        (classId) => ({
          target_type:
            "class" as const,
          class_id: classId,
        }),
      );
  }

  const classIds =
    targets
      .map(
        (target) =>
          target.class_id,
      )
      .filter(
        (
          value,
        ): value is string =>
          Boolean(value),
      );

  if (classIds.length > 0) {
    const classResponse =
      await supabaseAdmin
        .from("classes")
        .select("id")
        .in("id", classIds)
        .eq("is_active", true);

    if (
      classResponse.error ||
      (classResponse.data ?? [])
        .length !==
        classIds.length
    ) {
      redirect(
        `/takvim/etkinlikler/${eventId}/duzenle?error=invalid-class`,
      );
    }
  }

  let startsAt: string;
  let endsAt: string;

  if (isAllDay) {
    startsAt =
      berlinDateTime(
        startDate,
        "00:00",
      );
    endsAt =
      berlinDateTime(
        endDate,
        "23:59",
      );
  } else {
    const startTime =
      get24HourTimeFromForm(
        formData,
        "startTime",
      );

    const endTime =
      get24HourTimeFromForm(
        formData,
        "endTime",
      );

    if (
      !startTime ||
      !endTime
    ) {
      redirect(
        `/takvim/etkinlikler/${eventId}/duzenle?error=invalid-time`,
      );
    }

    startsAt =
      berlinDateTime(
        startDate,
        startTime,
      );

    endsAt =
      berlinDateTime(
        endDate,
        endTime,
      );

    if (endsAt < startsAt) {
      redirect(
        `/takvim/etkinlikler/${eventId}/duzenle?error=invalid-date-range`,
      );
    }
  }

  const contents = [
    titleTr
      ? {
          locale: "tr",
          title: titleTr,
          description:
            descriptionTr,
        }
      : null,
    titleDe
      ? {
          locale: "de",
          title: titleDe,
          description:
            descriptionDe,
        }
      : null,
  ].filter(Boolean);

  const { data, error } =
    await supabaseAdmin.rpc(
      "update_calendar_event_draft",
      {
        p_event_id: eventId,
        p_scope: scope,
        p_category: category,
        p_starts_at: startsAt,
        p_ends_at: endsAt,
        p_is_all_day: isAllDay,
        p_location: location,
        p_updated_by_user_id:
          user.id,
        p_contents: contents,
        p_targets: targets,
      },
    );

  if (error || data !== true) {
    console.error(
      "[Takvim taslağı güncellenemedi]",
      {
        eventId,
        message: error?.message,
        code: error?.code,
      },
    );

    redirect(
      `/takvim/etkinlikler/${eventId}/duzenle?error=save-failed`,
    );
  }

  await createAuditLog({
    actorUserId: user.id,
    action:
      "calendar_event_draft_updated",
    entityType:
      "calendar_event",
    entityId: eventId,
    summary:
      "Takvim etkinliği taslağı güncellendi.",
    metadata: {
      scope,
      category,
      starts_at: startsAt,
      ends_at: endsAt,
      is_all_day: isAllDay,
      target_count:
        targets.length,
    },
  });

  revalidatePath("/takvim");
  revalidatePath(
    `/takvim/etkinlikler/${eventId}`,
  );
  revalidatePath("/dashboard");
  revalidatePath(
    "/islem-gecmisi",
  );

  redirect(
    `/takvim/etkinlikler/${eventId}?success=updated`,
  );
}
