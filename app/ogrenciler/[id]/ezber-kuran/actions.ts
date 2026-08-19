"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStudentQuranTrackingManageAccess } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { supabaseAdmin } from "@/lib/supabase/admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const MEMORIZATION_STATUSES = ["learning", "memorized"] as const;
const STAGE_STATUSES = ["completed"] as const;
const TAJWEED_STATUSES = ["learning", "completed"] as const;
const READING_LEVELS = [
  "letter_by_letter",
  "syllabic",
  "slow_accurate",
  "fluent",
  "basic_tajweed",
  "fluent_tajweed",
] as const;

type MemorizationStatus = (typeof MEMORIZATION_STATUSES)[number];
type StageStatus = (typeof STAGE_STATUSES)[number];
type TajweedStatus = (typeof TAJWEED_STATUSES)[number];
type ReadingLevel = (typeof READING_LEVELS)[number];

type MemorizationPayloadEntry = {
  itemId: string;
  status: MemorizationStatus | "";
  teacherNote: string;
};
type StagePayloadEntry = {
  stageId: string;
  status: StageStatus | "";
  teacherNote: string;
};
type TajweedPayloadEntry = {
  topicId: string;
  status: TajweedStatus | "";
  teacherNote: string;
};

type ExistingMemorizationRow = {
  id: string;
  memorization_item_id: string;
  status: MemorizationStatus;
  started_at: string | null;
  memorized_at: string | null;
  teacher_note: string | null;
};
type ExistingStageRow = {
  id: string;
  quran_learning_stage_id: string;
  status: StageStatus;
  started_at: string | null;
  completed_at: string | null;
  teacher_note: string | null;
};
type ExistingTajweedRow = {
  id: string;
  tajweed_topic_id: string;
  status: TajweedStatus;
  started_at: string | null;
  completed_at: string | null;
  teacher_note: string | null;
};
type ActiveEnrollmentRow = {
  id: string;
  class_id: string | null;
  classes: { name: string } | null;
};

type ReadingProfileRow = {
  quran_started_at: string | null;
  current_juz: number | null;
  current_page: number | null;
  current_surah: string | null;
  last_reading_date: string | null;
  reading_level: ReadingLevel | null;
  teacher_note: string | null;
};

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);
  return typeof value === "string" ? value.trim() : "";
}

function isValidUuid(value: string) {
  return UUID_PATTERN.test(value);
}

function getTodayInBerlin() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return year && month && day
    ? `${year}-${month}-${day}`
    : new Date().toISOString().slice(0, 10);
}

function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isMemorizationStatus(value: unknown): value is MemorizationStatus {
  return typeof value === "string" && MEMORIZATION_STATUSES.includes(value as MemorizationStatus);
}
function isStageStatus(value: unknown): value is StageStatus {
  return typeof value === "string" && STAGE_STATUSES.includes(value as StageStatus);
}
function isTajweedStatus(value: unknown): value is TajweedStatus {
  return typeof value === "string" && TAJWEED_STATUSES.includes(value as TajweedStatus);
}
function isReadingLevel(value: string): value is ReadingLevel {
  return READING_LEVELS.includes(value as ReadingLevel);
}

function redirectToTrackingError(studentId: string, errorCode: string, tab = "memorization"): never {
  redirect(`/ogrenciler/${studentId}/ezber-kuran?tab=${tab}&error=${encodeURIComponent(errorCode)}`);
}

function parsePayload<T extends { teacherNote: string }>(
  rawPayload: string,
  idField: "itemId" | "stageId" | "topicId",
  maxEntries: number,
  statusValidator: (value: unknown) => boolean,
): T[] | null {
  if (!rawPayload || rawPayload.length > 300_000) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawPayload);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed) || parsed.length > maxEntries) return null;

  const entries: T[] = [];
  const uniqueIds = new Set<string>();
  for (const item of parsed) {
    if (!item || typeof item !== "object") return null;
    const candidate = item as Record<string, unknown>;
    const id = typeof candidate[idField] === "string" ? candidate[idField].trim() : "";
    const status = candidate.status;
    const teacherNote = typeof candidate.teacherNote === "string" ? candidate.teacherNote.trim() : "";
    if (!isValidUuid(id) || !(status === "" || statusValidator(status)) || teacherNote.length > 1000 || uniqueIds.has(id)) return null;
    uniqueIds.add(id);
    entries.push({ [idField]: id, status, teacherNote } as unknown as T);
  }
  return entries;
}

async function loadStudentAndEnrollment(
  studentId: string,
  tab: "memorization" | "quran" | "tajweed" = "memorization",
) {
  const [studentResponse, enrollmentResponse] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name, is_active")
      .eq("id", studentId)
      .maybeSingle(),
    supabaseAdmin
      .from("enrollments")
      .select("id, class_id, classes(name)")
      .eq("student_id", studentId)
      .eq("is_active", true)
      .order("start_date", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (studentResponse.error || !studentResponse.data) {
    redirectToTrackingError(studentId, "student-not-found", tab);
  }
  if (!studentResponse.data.is_active) {
    redirectToTrackingError(studentId, "inactive-student", tab);
  }
  if (enrollmentResponse.error) {
    console.error("[Kur’an takibi aktif sınıfı alınamadı]", enrollmentResponse.error);
  }
  return {
    student: studentResponse.data,
    enrollment: enrollmentResponse.data as unknown as ActiveEnrollmentRow | null,
  };
}

export async function saveStudentMemorizationProgress(formData: FormData) {
  const studentId = getTextValue(formData, "studentId");
  const rawPayload = getTextValue(formData, "memorizationPayload");
  if (!isValidUuid(studentId)) redirect("/ogrenciler");

  const payload = parsePayload<MemorizationPayloadEntry>(rawPayload, "itemId", 100, isMemorizationStatus);
  if (!payload) redirectToTrackingError(studentId, "invalid-payload");

  const currentUser = await requireStudentQuranTrackingManageAccess(studentId);
  const { student, enrollment } = await loadStudentAndEnrollment(studentId);
  const [catalogResponse, existingResponse] = await Promise.all([
    supabaseAdmin.from("memorization_catalog_items").select("id").eq("is_active", true),
    supabaseAdmin
      .from("student_memorization_progress")
      .select("id, memorization_item_id, status, started_at, memorized_at, teacher_note")
      .eq("student_id", studentId),
  ]);
  if (catalogResponse.error) redirectToTrackingError(studentId, "catalog-load-failed");
  if (existingResponse.error) redirectToTrackingError(studentId, "progress-load-failed");

  const validIds = new Set((catalogResponse.data ?? []).map((row) => row.id));
  if (payload.length !== validIds.size || payload.some((entry) => !validIds.has(entry.itemId))) {
    redirectToTrackingError(studentId, "invalid-catalog-item");
  }

  const existingById = new Map(((existingResponse.data ?? []) as ExistingMemorizationRow[]).map((row) => [row.memorization_item_id, row]));
  const today = getTodayInBerlin();
  const assessedAt = new Date().toISOString();
  const upsertRows: Record<string, unknown>[] = [];
  const deleteIds: string[] = [];

  for (const entry of payload) {
    const existing = existingById.get(entry.itemId);
    if (!entry.status) {
      if (existing) deleteIds.push(existing.id);
      continue;
    }
    if (existing && existing.status === entry.status && (existing.teacher_note?.trim() ?? "") === entry.teacherNote) continue;
    upsertRows.push({
      student_id: studentId,
      memorization_item_id: entry.itemId,
      status: entry.status,
      started_at: existing?.started_at ?? today,
      memorized_at: entry.status === "memorized" ? existing?.memorized_at ?? today : existing?.memorized_at ?? null,
      last_reviewed_at: today,
      teacher_note: entry.teacherNote || null,
      assessed_by_user_id: currentUser.id,
      assessed_at: assessedAt,
    });
  }

  if (upsertRows.length > 0) {
    const { error } = await supabaseAdmin.from("student_memorization_progress").upsert(upsertRows, { onConflict: "student_id,memorization_item_id" });
    if (error) redirectToTrackingError(studentId, "save-failed");
  }
  if (deleteIds.length > 0) {
    const { error } = await supabaseAdmin.from("student_memorization_progress").delete().in("id", deleteIds);
    if (error) redirectToTrackingError(studentId, "clear-failed");
  }
  if (upsertRows.length === 0 && deleteIds.length === 0) {
    redirect(`/ogrenciler/${studentId}/ezber-kuran?tab=memorization&success=no-changes`);
  }

  const studentFullName = `${student.first_name} ${student.last_name}`.trim();
  await createAuditLog({
    actorUserId: currentUser.id,
    action: "student_memorization_progress_saved",
    entityType: "student_memorization_progress",
    entityId: studentId,
    summary: `${studentFullName} adlı öğrencinin ezber takibi güncellendi.`,
    metadata: { student_id: studentId, saved_item_count: upsertRows.length, cleared_item_count: deleteIds.length },
  });
  revalidateTrackingPaths(studentId, enrollment?.class_id ?? null);
  redirect(`/ogrenciler/${studentId}/ezber-kuran?tab=memorization&success=saved`);
}

export async function saveStudentQuranStageProgress(formData: FormData) {
  const studentId = getTextValue(formData, "studentId");
  const rawPayload = getTextValue(formData, "stagePayload");
  if (!isValidUuid(studentId)) redirect("/ogrenciler");

  const payload = parsePayload<StagePayloadEntry>(rawPayload, "stageId", 100, isStageStatus);
  if (!payload) redirectToTrackingError(studentId, "invalid-stage-payload", "quran");

  const currentUser = await requireStudentQuranTrackingManageAccess(studentId);
  const { student, enrollment } = await loadStudentAndEnrollment(
    studentId,
    "quran",
  );
  const [catalogResponse, existingResponse] = await Promise.all([
    supabaseAdmin.from("quran_learning_stages").select("id").eq("is_active", true),
    supabaseAdmin
      .from("student_quran_stage_progress")
      .select("id, quran_learning_stage_id, status, started_at, completed_at, teacher_note")
      .eq("student_id", studentId),
  ]);
  if (catalogResponse.error) redirectToTrackingError(studentId, "stage-catalog-load-failed", "quran");
  if (existingResponse.error) redirectToTrackingError(studentId, "stage-progress-load-failed", "quran");

  const validIds = new Set((catalogResponse.data ?? []).map((row) => row.id));
  if (payload.length !== validIds.size || payload.some((entry) => !validIds.has(entry.stageId))) {
    redirectToTrackingError(studentId, "invalid-stage-item", "quran");
  }

  const existingById = new Map(((existingResponse.data ?? []) as ExistingStageRow[]).map((row) => [row.quran_learning_stage_id, row]));
  const today = getTodayInBerlin();
  const assessedAt = new Date().toISOString();
  const upsertRows: Record<string, unknown>[] = [];
  const deleteIds: string[] = [];

  for (const entry of payload) {
    const existing = existingById.get(entry.stageId);
    if (!entry.status) {
      if (existing) deleteIds.push(existing.id);
      continue;
    }
    if (existing && existing.status === entry.status && (existing.teacher_note?.trim() ?? "") === entry.teacherNote) continue;
    upsertRows.push({
      student_id: studentId,
      quran_learning_stage_id: entry.stageId,
      status: entry.status,
      started_at: existing?.started_at ?? today,
      completed_at: entry.status === "completed" ? existing?.completed_at ?? today : existing?.completed_at ?? null,
      last_reviewed_at: today,
      teacher_note: entry.teacherNote || null,
      assessed_by_user_id: currentUser.id,
      assessed_at: assessedAt,
    });
  }

  if (upsertRows.length > 0) {
    const { error } = await supabaseAdmin.from("student_quran_stage_progress").upsert(upsertRows, { onConflict: "student_id,quran_learning_stage_id" });
    if (error) redirectToTrackingError(studentId, "stage-save-failed", "quran");
  }
  if (deleteIds.length > 0) {
    const { error } = await supabaseAdmin.from("student_quran_stage_progress").delete().in("id", deleteIds);
    if (error) redirectToTrackingError(studentId, "stage-clear-failed", "quran");
  }
  if (upsertRows.length === 0 && deleteIds.length === 0) {
    redirect(`/ogrenciler/${studentId}/ezber-kuran?tab=quran&success=no-stage-changes`);
  }

  const studentFullName = `${student.first_name} ${student.last_name}`.trim();
  await createAuditLog({
    actorUserId: currentUser.id,
    action: "student_quran_stage_progress_saved",
    entityType: "student_quran_stage_progress",
    entityId: studentId,
    summary: `${studentFullName} adlı öğrencinin Elif-Bâ ve Kur’an’a geçiş takibi güncellendi.`,
    metadata: { student_id: studentId, saved_stage_count: upsertRows.length, cleared_stage_count: deleteIds.length },
  });
  revalidateTrackingPaths(studentId, enrollment?.class_id ?? null);
  redirect(`/ogrenciler/${studentId}/ezber-kuran?tab=quran&success=stages-saved`);
}

export async function saveStudentTajweedProgress(formData: FormData) {
  const studentId = getTextValue(formData, "studentId");
  const rawPayload = getTextValue(formData, "tajweedPayload");
  if (!isValidUuid(studentId)) redirect("/ogrenciler");

  const payload = parsePayload<TajweedPayloadEntry>(
    rawPayload,
    "topicId",
    100,
    isTajweedStatus,
  );
  if (!payload) {
    redirectToTrackingError(studentId, "invalid-tajweed-payload", "tajweed");
  }

  const currentUser = await requireStudentQuranTrackingManageAccess(studentId);
  const { student, enrollment } = await loadStudentAndEnrollment(
    studentId,
    "tajweed",
  );

  const [catalogResponse, existingResponse] = await Promise.all([
    supabaseAdmin.from("tajweed_topics").select("id").eq("is_active", true),
    supabaseAdmin
      .from("student_tajweed_progress")
      .select(
        "id, tajweed_topic_id, status, started_at, completed_at, teacher_note",
      )
      .eq("student_id", studentId),
  ]);

  if (catalogResponse.error) {
    redirectToTrackingError(
      studentId,
      "tajweed-catalog-load-failed",
      "tajweed",
    );
  }
  if (existingResponse.error) {
    redirectToTrackingError(
      studentId,
      "tajweed-progress-load-failed",
      "tajweed",
    );
  }

  const validIds = new Set((catalogResponse.data ?? []).map((row) => row.id));
  if (
    payload.length !== validIds.size ||
    payload.some((entry) => !validIds.has(entry.topicId))
  ) {
    redirectToTrackingError(studentId, "invalid-tajweed-item", "tajweed");
  }

  const existingById = new Map(
    ((existingResponse.data ?? []) as ExistingTajweedRow[]).map((row) => [
      row.tajweed_topic_id,
      row,
    ]),
  );
  const today = getTodayInBerlin();
  const assessedAt = new Date().toISOString();
  const upsertRows: Record<string, unknown>[] = [];
  const deleteIds: string[] = [];

  for (const entry of payload) {
    const existing = existingById.get(entry.topicId);

    if (!entry.status) {
      if (existing) deleteIds.push(existing.id);
      continue;
    }

    if (
      existing &&
      existing.status === entry.status &&
      (existing.teacher_note?.trim() ?? "") === entry.teacherNote
    ) {
      continue;
    }

    upsertRows.push({
      student_id: studentId,
      tajweed_topic_id: entry.topicId,
      status: entry.status,
      started_at: existing?.started_at ?? today,
      completed_at:
        entry.status === "completed"
          ? existing?.completed_at ?? today
          : existing?.completed_at ?? null,
      last_reviewed_at: today,
      teacher_note: entry.teacherNote || null,
      assessed_by_user_id: currentUser.id,
      assessed_at: assessedAt,
    });
  }

  if (upsertRows.length > 0) {
    const { error } = await supabaseAdmin
      .from("student_tajweed_progress")
      .upsert(upsertRows, {
        onConflict: "student_id,tajweed_topic_id",
      });

    if (error) {
      redirectToTrackingError(studentId, "tajweed-save-failed", "tajweed");
    }
  }

  if (deleteIds.length > 0) {
    const { error } = await supabaseAdmin
      .from("student_tajweed_progress")
      .delete()
      .in("id", deleteIds);

    if (error) {
      redirectToTrackingError(studentId, "tajweed-clear-failed", "tajweed");
    }
  }

  if (upsertRows.length === 0 && deleteIds.length === 0) {
    redirect(
      `/ogrenciler/${studentId}/ezber-kuran?tab=tajweed&success=no-tajweed-changes`,
    );
  }

  const studentFullName = `${student.first_name} ${student.last_name}`.trim();
  await createAuditLog({
    actorUserId: currentUser.id,
    action: "student_tajweed_progress_saved",
    entityType: "student_tajweed_progress",
    entityId: studentId,
    summary: `${studentFullName} adlı öğrencinin Tecvid takibi güncellendi.`,
    metadata: {
      student_id: studentId,
      saved_topic_count: upsertRows.length,
      cleared_topic_count: deleteIds.length,
    },
  });

  revalidateTrackingPaths(studentId, enrollment?.class_id ?? null);
  redirect(
    `/ogrenciler/${studentId}/ezber-kuran?tab=tajweed&success=tajweed-saved`,
  );
}

export async function saveStudentQuranReadingProfile(formData: FormData) {
  const studentId = getTextValue(formData, "studentId");
  if (!isValidUuid(studentId)) redirect("/ogrenciler");
  const intent = getTextValue(formData, "intent");
  if (intent !== "profile" && intent !== "profile_and_log") redirectToTrackingError(studentId, "invalid-reading-payload", "quran");

  const quranStartedAt = getTextValue(formData, "quranStartedAt");
  const lastReadingDate = getTextValue(formData, "lastReadingDate");
  const currentJuzRaw = getTextValue(formData, "currentJuz");
  const currentPageRaw = getTextValue(formData, "currentPage");
  const currentSurah = getTextValue(formData, "currentSurah");
  const readingLevelRaw = getTextValue(formData, "readingLevel");
  const teacherNote = getTextValue(formData, "teacherNote");

  const currentJuz = currentJuzRaw ? Number(currentJuzRaw) : null;
  const currentPage = currentPageRaw ? Number(currentPageRaw) : null;
  const readingLevel = readingLevelRaw ? (isReadingLevel(readingLevelRaw) ? readingLevelRaw : null) : null;
  const today = getTodayInBerlin();
  const invalid =
    (quranStartedAt && !isIsoDate(quranStartedAt)) ||
    (lastReadingDate && !isIsoDate(lastReadingDate)) ||
    (quranStartedAt && quranStartedAt > today) ||
    (lastReadingDate && lastReadingDate > today) ||
    (quranStartedAt &&
      lastReadingDate &&
      lastReadingDate < quranStartedAt) ||
    (currentJuz !== null && (!Number.isInteger(currentJuz) || currentJuz < 1 || currentJuz > 30)) ||
    (currentPage !== null && (!Number.isInteger(currentPage) || currentPage < 1 || currentPage > 1000)) ||
    currentSurah.length > 200 ||
    teacherNote.length > 1000 ||
    (readingLevelRaw && !readingLevel);
  if (invalid) redirectToTrackingError(studentId, "invalid-reading-payload", "quran");
  if (intent === "profile_and_log" && (!lastReadingDate || !readingLevel)) {
    redirectToTrackingError(studentId, "reading-log-fields-required", "quran");
  }

  const currentUser = await requireStudentQuranTrackingManageAccess(studentId);
  const { student, enrollment } = await loadStudentAndEnrollment(
    studentId,
    "quran",
  );
  const existingResponse = await supabaseAdmin
    .from("student_quran_reading_profiles")
    .select("quran_started_at, current_juz, current_page, current_surah, last_reading_date, reading_level, teacher_note")
    .eq("student_id", studentId)
    .maybeSingle();
  if (existingResponse.error) redirectToTrackingError(studentId, "reading-profile-load-failed", "quran");

  const existing = existingResponse.data as ReadingProfileRow | null;
  const normalized = {
    quran_started_at: quranStartedAt || null,
    current_juz: currentJuz,
    current_page: currentPage,
    current_surah: currentSurah || null,
    last_reading_date: lastReadingDate || null,
    reading_level: readingLevel,
    teacher_note: teacherNote || null,
  };
  const changed = !existing || Object.entries(normalized).some(([key, value]) => (existing as Record<string, unknown>)[key] !== value);
  let logCreated = false;

  if (changed) {
    const { error } = await supabaseAdmin.from("student_quran_reading_profiles").upsert({
      student_id: studentId,
      ...normalized,
      assessed_by_user_id: currentUser.id,
      assessed_at: new Date().toISOString(),
    }, { onConflict: "student_id" });
    if (error) redirectToTrackingError(studentId, "reading-profile-save-failed", "quran");
  }

  if (intent === "profile_and_log" && lastReadingDate && readingLevel) {
    const { error } = await supabaseAdmin.from("student_quran_reading_logs").insert({
      student_id: studentId,
      enrollment_id: enrollment?.id ?? null,
      class_id: enrollment?.class_id ?? null,
      class_name_snapshot: enrollment?.classes?.name ?? null,
      lesson_date: lastReadingDate,
      juz_number: currentJuz,
      page_number: currentPage,
      surah_name: currentSurah || null,
      reading_level: readingLevel,
      teacher_note: teacherNote || null,
      assessed_by_user_id: currentUser.id,
    });
    if (error) redirectToTrackingError(studentId, "reading-log-save-failed", "quran");
    logCreated = true;
  }

  if (!changed && !logCreated) {
    redirect(`/ogrenciler/${studentId}/ezber-kuran?tab=quran&success=no-reading-changes`);
  }

  const studentFullName = `${student.first_name} ${student.last_name}`.trim();
  await createAuditLog({
    actorUserId: currentUser.id,
    action: "student_quran_reading_saved",
    entityType: "student_quran_reading",
    entityId: studentId,
    summary: `${studentFullName} adlı öğrencinin Kur’an yüzüne okuma takibi güncellendi.`,
    metadata: { student_id: studentId, profile_updated: changed, reading_log_created: logCreated },
  });
  revalidateTrackingPaths(studentId, enrollment?.class_id ?? null);
  redirect(`/ogrenciler/${studentId}/ezber-kuran?tab=quran&success=${logCreated ? "reading-log-saved" : "reading-profile-saved"}`);
}

function revalidateTrackingPaths(studentId: string, classId: string | null) {
  revalidatePath(`/ogrenciler/${studentId}/ezber-kuran`);
  revalidatePath(`/ogrenciler/${studentId}`);
  revalidatePath("/islem-gecmisi");
  if (classId) revalidatePath(`/siniflar/${classId}`);
}