"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  requireAnyRole,
  requireClassCurriculumAccess,
} from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

function isValidUuid(value: string) {
  return UUID_PATTERN.test(value);
}

type ScheduleStatus = "planned" | "cancelled" | "unscheduled";

type BlockingSchoolBreak = {
  break_type: "summer" | "autumn" | "christmas" | "winter" | "easter";
  starts_on: string;
  ends_on: string;
};

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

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

function toIsoDate(value: Date) {
  return value.toISOString().slice(0, 10);
}

function addUtcDays(value: Date, days: number) {
  const nextDate = new Date(value);

  nextDate.setUTCDate(nextDate.getUTCDate() + days);

  return nextDate;
}

function getMeetingWeekday(meetingDay: string) {
  const normalizedDay = meetingDay.trim().toLocaleLowerCase("tr-TR");

  const weekdayByName: Record<string, number> = {
    pazartesi: 1,
    montag: 1,
    monday: 1,
    salı: 2,
    dienstag: 2,
    tuesday: 2,
    çarşamba: 3,
    mittwoch: 3,
    wednesday: 3,
    perşembe: 4,
    donnerstag: 4,
    thursday: 4,
    cuma: 5,
    freitag: 5,
    friday: 5,
    cumartesi: 6,
    samstag: 6,
    saturday: 6,
    pazar: 7,
    sonntag: 7,
    sunday: 7,
  };

  return weekdayByName[normalizedDay] ?? null;
}

function getIsoWeekday(value: Date) {
  const utcDay = value.getUTCDay();

  return utcDay === 0 ? 7 : utcDay;
}

function isBlockedLessonDate(
  isoDate: string,
  schoolBreaks: BlockingSchoolBreak[],
) {
  return schoolBreaks.some(
    (schoolBreak) =>
      isoDate >= schoolBreak.starts_on &&
      isoDate <= schoolBreak.ends_on,
  );
}

function hasRequiredSchoolBreaks(schoolBreaks: BlockingSchoolBreak[]) {
  const breakTypes = new Set(
    schoolBreaks.map((schoolBreak) => schoolBreak.break_type),
  );

  return (
    breakTypes.has("summer") &&
    breakTypes.has("autumn") &&
    (breakTypes.has("christmas") || breakTypes.has("winter")) &&
    breakTypes.has("easter")
  );
}

function generateLessonDates({
  startsOn,
  endsOn,
  meetingWeekday,
  schoolBreaks,
}: {
  startsOn: string;
  endsOn: string;
  meetingWeekday: number;
  schoolBreaks: BlockingSchoolBreak[];
}) {
  const dates: string[] = [];
  let currentDate = new Date(`${startsOn}T00:00:00Z`);
  const endDate = new Date(`${endsOn}T00:00:00Z`);

  while (currentDate <= endDate) {
    const isoDate = toIsoDate(currentDate);

    if (
      getIsoWeekday(currentDate) === meetingWeekday &&
      !isBlockedLessonDate(isoDate, schoolBreaks)
    ) {
      dates.push(isoDate);
    }

    currentDate = addUtcDays(currentDate, 1);
  }

  return dates;
}

function redirectToCurriculumSuccess(
  classId: string,
  successCode: string,
  weekNumber?: number,
): never {
  const weekQuery = weekNumber ? `&week=${weekNumber}` : "";
  const weekHash = weekNumber ? `#week-${weekNumber}` : "";

  redirect(
    `/siniflar/${classId}/mufredat?success=${encodeURIComponent(
      successCode,
    )}${weekQuery}${weekHash}`,
  );
}

function redirectToCurriculumError(
  classId: string,
  errorCode: string,
): never {
  redirect(
    `/siniflar/${classId}/mufredat?error=${encodeURIComponent(errorCode)}`,
  );
}

export async function assignCurriculumToClass(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const classId = getTextValue(formData, "classId");
  const curriculumProgramId = getTextValue(
    formData,
    "curriculumProgramId",
  );

  if (!isValidUuid(classId) || !isValidUuid(curriculumProgramId)) {
    redirect("/siniflar");
  }

  const [classResponse, programResponse, existingAssignmentResponse] =
    await Promise.all([
      supabaseAdmin
        .from("classes")
        .select("id, name, education_level_id, is_active")
        .eq("id", classId)
        .maybeSingle(),
      supabaseAdmin
        .from("curriculum_programs")
        .select("id, title, education_level_id, status")
        .eq("id", curriculumProgramId)
        .maybeSingle(),
      supabaseAdmin
        .from("class_curriculum_assignments")
        .select("id, curriculum_program_id")
        .eq("class_id", classId)
        .eq("is_active", true)
        .maybeSingle(),
    ]);

  if (
    classResponse.error ||
    !classResponse.data ||
    !classResponse.data.is_active
  ) {
    console.error("[Müfredat atanacak sınıf bulunamadı]", {
      message: classResponse.error?.message,
      code: classResponse.error?.code,
    });

    redirectToCurriculumError(classId, "class-not-found");
  }

  if (programResponse.error || !programResponse.data) {
    console.error("[Atanacak müfredat programı bulunamadı]", {
      message: programResponse.error?.message,
      code: programResponse.error?.code,
    });

    redirectToCurriculumError(classId, "program-not-found");
  }

  if (programResponse.data.status !== "published") {
    console.error("[Atanacak müfredat programı kullanıma açık değil]", {
      programId: programResponse.data.id,
      status: programResponse.data.status,
    });

    redirectToCurriculumError(classId, "program-not-published");
  }

  if (existingAssignmentResponse.error) {
    console.error("[Mevcut müfredat ataması kontrol edilemedi]", {
      message: existingAssignmentResponse.error.message,
      code: existingAssignmentResponse.error.code,
    });

    redirectToCurriculumError(classId, "assignment-check-failed");
  }

  if (existingAssignmentResponse.data) {
    redirect(
      `/siniflar/${classId}/mufredat?success=already-assigned`,
    );
  }

  if (
    classResponse.data.education_level_id &&
    classResponse.data.education_level_id !==
      programResponse.data.education_level_id
  ) {
    redirectToCurriculumError(classId, "education-level-mismatch");
  }

  if (!classResponse.data.education_level_id) {
    const { error: classUpdateError } = await supabaseAdmin
      .from("classes")
      .update({
        education_level_id: programResponse.data.education_level_id,
      })
      .eq("id", classId);

    if (classUpdateError) {
      console.error("[Sınıf eğitim seviyesi güncellenemedi]", {
        message: classUpdateError.message,
        code: classUpdateError.code,
        details: classUpdateError.details,
      });

      redirectToCurriculumError(classId, "class-level-update-failed");
    }
  }

  const { error: assignmentError } = await supabaseAdmin
    .from("class_curriculum_assignments")
    .insert({
      class_id: classId,
      curriculum_program_id: curriculumProgramId,
      assigned_by_user_id: currentUser.id,
      is_active: true,
    });

  if (assignmentError) {
    console.error("[Müfredat sınıfa atanamadı]", {
      message: assignmentError.message,
      code: assignmentError.code,
      details: assignmentError.details,
      hint: assignmentError.hint,
    });

    redirectToCurriculumError(
      classId,
      assignmentError.code === "23505"
        ? "assignment-already-exists"
        : "assignment-failed",
    );
  }

  revalidatePath("/mufredat");
  revalidatePath(`/mufredat/${curriculumProgramId}`);
  revalidatePath("/siniflar");
  revalidatePath(`/siniflar/${classId}`);
  revalidatePath(`/siniflar/${classId}/mufredat`);

  redirect(`/siniflar/${classId}/mufredat?success=assigned`);
}


export async function generateCurriculumLessonSchedule(
  formData: FormData,
) {
  const currentUser = await requireAnyRole("admin");

  const classId = getTextValue(formData, "classId");
  const assignmentId = getTextValue(formData, "assignmentId");

  if (!isValidUuid(classId) || !isValidUuid(assignmentId)) {
    redirect("/siniflar");
  }

  const [classResponse, assignmentResponse, existingScheduleResponse] =
    await Promise.all([
      supabaseAdmin
        .from("classes")
        .select("id, meeting_day, is_active")
        .eq("id", classId)
        .maybeSingle(),
      supabaseAdmin
        .from("class_curriculum_assignments")
        .select("id, class_id, curriculum_program_id, is_active")
        .eq("id", assignmentId)
        .eq("class_id", classId)
        .eq("is_active", true)
        .maybeSingle(),
      supabaseAdmin
        .from("class_curriculum_lesson_schedule")
        .select("id", { count: "exact", head: true })
        .eq("class_curriculum_assignment_id", assignmentId),
    ]);

  if (
    classResponse.error ||
    !classResponse.data ||
    !classResponse.data.is_active
  ) {
    console.error("[Ders takvimi için sınıf bulunamadı]", {
      message: classResponse.error?.message,
      code: classResponse.error?.code,
    });

    redirectToCurriculumError(classId, "calendar-class-not-found");
  }

  if (assignmentResponse.error || !assignmentResponse.data) {
    console.error("[Ders takvimi için müfredat ataması bulunamadı]", {
      message: assignmentResponse.error?.message,
      code: assignmentResponse.error?.code,
    });

    redirectToCurriculumError(classId, "calendar-assignment-not-found");
  }

  if (existingScheduleResponse.error) {
    console.error("[Mevcut ders takvimi kontrol edilemedi]", {
      message: existingScheduleResponse.error.message,
      code: existingScheduleResponse.error.code,
    });

    redirectToCurriculumError(classId, "calendar-check-failed");
  }

  if ((existingScheduleResponse.count ?? 0) > 0) {
    redirectToCurriculumSuccess(classId, "calendar-already-generated");
  }

  const meetingWeekday = getMeetingWeekday(
    classResponse.data.meeting_day,
  );

  if (!meetingWeekday) {
    redirectToCurriculumError(classId, "calendar-day-unsupported");
  }

  const programResponse = await supabaseAdmin
    .from("curriculum_programs")
    .select("id, total_weeks, academic_year_id")
    .eq("id", assignmentResponse.data.curriculum_program_id)
    .maybeSingle();

  if (programResponse.error || !programResponse.data) {
    console.error("[Ders takvimi için müfredat programı bulunamadı]", {
      message: programResponse.error?.message,
      code: programResponse.error?.code,
    });

    redirectToCurriculumError(classId, "calendar-program-not-found");
  }

  const [academicYearResponse, weeksResponse, schoolBreaksResponse] =
    await Promise.all([
      supabaseAdmin
        .from("academic_years")
        .select("id, association_start_date, association_end_date")
        .eq("id", programResponse.data.academic_year_id)
        .maybeSingle(),
      supabaseAdmin
        .from("curriculum_weeks")
        .select("id, week_number")
        .eq(
          "curriculum_program_id",
          assignmentResponse.data.curriculum_program_id,
        )
        .order("week_number"),
      supabaseAdmin
        .from("school_breaks")
        .select("break_type, starts_on, ends_on")
        .eq("academic_year_id", programResponse.data.academic_year_id)
        .eq("blocks_lessons", true)
        .in("break_type", [
          "summer",
          "autumn",
          "christmas",
          "winter",
          "easter",
        ])
        .order("starts_on"),
    ]);

  if (academicYearResponse.error || !academicYearResponse.data) {
    console.error("[Ders takvimi için eğitim yılı bulunamadı]", {
      message: academicYearResponse.error?.message,
      code: academicYearResponse.error?.code,
    });

    redirectToCurriculumError(classId, "calendar-academic-year-not-found");
  }

  if (weeksResponse.error || (weeksResponse.data ?? []).length === 0) {
    console.error("[Ders takvimi için müfredat haftaları alınamadı]", {
      message: weeksResponse.error?.message,
      code: weeksResponse.error?.code,
    });

    redirectToCurriculumError(classId, "calendar-weeks-not-found");
  }

  const schoolBreaks =
    (schoolBreaksResponse.data ?? []) as BlockingSchoolBreak[];

  if (
    schoolBreaksResponse.error ||
    !hasRequiredSchoolBreaks(schoolBreaks)
  ) {
    console.error("[Ders takvimi için temel tatil kayıtları eksik]", {
      message: schoolBreaksResponse.error?.message,
      code: schoolBreaksResponse.error?.code,
      breakTypes: schoolBreaks.map((schoolBreak) => schoolBreak.break_type),
    });

    redirectToCurriculumError(classId, "calendar-breaks-missing");
  }
  const availableLessonDates = generateLessonDates({
    startsOn: academicYearResponse.data.association_start_date,
    endsOn: academicYearResponse.data.association_end_date,
    meetingWeekday,
    schoolBreaks,
  });

  if (availableLessonDates.length === 0) {
    redirectToCurriculumError(classId, "calendar-no-available-dates");
  }

  const weeks = (weeksResponse.data ?? []) as {
    id: string;
    week_number: number;
  }[];
  const scheduleRows = weeks.map((week, index) => {
    const plannedDate = availableLessonDates[index] ?? null;

    return {
      class_curriculum_assignment_id: assignmentId,
      curriculum_week_id: week.id,
      planned_date: plannedDate,
      schedule_status: plannedDate ? "planned" : "unscheduled",
      is_manual: false,
      created_by_user_id: currentUser.id,
      last_updated_by_user_id: currentUser.id,
    };
  });

  const { error: insertError } = await supabaseAdmin
    .from("class_curriculum_lesson_schedule")
    .insert(scheduleRows);

  if (insertError) {
    console.error("[Sınıf ders takvimi oluşturulamadı]", {
      message: insertError.message,
      code: insertError.code,
      details: insertError.details,
      hint: insertError.hint,
    });

    redirectToCurriculumError(classId, "calendar-generate-failed");
  }

  revalidatePath(`/siniflar/${classId}`);
  revalidatePath(`/siniflar/${classId}/mufredat`);

  redirectToCurriculumSuccess(classId, "calendar-generated");
}

export async function updateCurriculumWeekSchedule(
  formData: FormData,
) {
  const currentUser = await requireAnyRole("admin");

  const classId = getTextValue(formData, "classId");
  const assignmentId = getTextValue(formData, "assignmentId");
  const curriculumWeekId = getTextValue(formData, "curriculumWeekId");
  const plannedDateInput = getTextValue(formData, "plannedDate");
  const scheduleStatus = getTextValue(
    formData,
    "scheduleStatus",
  ) as ScheduleStatus;
  const adminNote = getTextValue(formData, "adminNote");

  if (
    !isValidUuid(classId) ||
    !isValidUuid(assignmentId) ||
    !isValidUuid(curriculumWeekId)
  ) {
    redirect("/siniflar");
  }

  if (
    !["planned", "cancelled", "unscheduled"].includes(scheduleStatus)
  ) {
    redirectToCurriculumError(classId, "calendar-invalid-status");
  }

  if (adminNote.length > 500) {
    redirectToCurriculumError(classId, "calendar-note-too-long");
  }

  const plannedDate =
    scheduleStatus === "unscheduled" ? null : plannedDateInput;

  if (
    scheduleStatus !== "unscheduled" &&
    !isValidIsoDate(plannedDateInput)
  ) {
    redirectToCurriculumError(classId, "calendar-date-required");
  }

  const assignmentResponse = await supabaseAdmin
    .from("class_curriculum_assignments")
    .select("id, class_id, curriculum_program_id, is_active")
    .eq("id", assignmentId)
    .eq("class_id", classId)
    .eq("is_active", true)
    .maybeSingle();

  if (assignmentResponse.error || !assignmentResponse.data) {
    console.error("[Ders takvimi ataması doğrulanamadı]", {
      message: assignmentResponse.error?.message,
      code: assignmentResponse.error?.code,
    });

    redirectToCurriculumError(classId, "calendar-assignment-not-found");
  }

  const [weekResponse, programResponse] = await Promise.all([
    supabaseAdmin
      .from("curriculum_weeks")
      .select("id, curriculum_program_id, week_number")
      .eq("id", curriculumWeekId)
      .eq(
        "curriculum_program_id",
        assignmentResponse.data.curriculum_program_id,
      )
      .maybeSingle(),
    supabaseAdmin
      .from("curriculum_programs")
      .select("id, academic_year_id")
      .eq("id", assignmentResponse.data.curriculum_program_id)
      .maybeSingle(),
  ]);

  if (weekResponse.error || !weekResponse.data) {
    console.error("[Takvimde güncellenecek müfredat haftası bulunamadı]", {
      message: weekResponse.error?.message,
      code: weekResponse.error?.code,
    });

    redirectToCurriculumError(classId, "calendar-week-not-found");
  }

  if (programResponse.error || !programResponse.data) {
    console.error("[Takvim güncellemesi için program bulunamadı]", {
      message: programResponse.error?.message,
      code: programResponse.error?.code,
    });

    redirectToCurriculumError(classId, "calendar-program-not-found");
  }

  const [academicYearResponse, schoolBreaksResponse] = await Promise.all([
    supabaseAdmin
      .from("academic_years")
      .select("association_start_date, association_end_date")
      .eq("id", programResponse.data.academic_year_id)
      .maybeSingle(),
    supabaseAdmin
      .from("school_breaks")
      .select("break_type, starts_on, ends_on")
      .eq("academic_year_id", programResponse.data.academic_year_id)
      .eq("blocks_lessons", true)
      .in("break_type", [
        "summer",
        "autumn",
        "christmas",
        "winter",
        "easter",
      ]),
  ]);

  if (academicYearResponse.error || !academicYearResponse.data) {
    redirectToCurriculumError(classId, "calendar-academic-year-not-found");
  }

  if (schoolBreaksResponse.error) {
    redirectToCurriculumError(classId, "calendar-breaks-missing");
  }

  if (plannedDate) {
    const { association_start_date, association_end_date } =
      academicYearResponse.data;

    if (
      plannedDate < association_start_date ||
      plannedDate > association_end_date
    ) {
      redirectToCurriculumError(classId, "calendar-date-outside-year");
    }

    if (
      scheduleStatus === "planned" &&
      isBlockedLessonDate(
        plannedDate,
        (schoolBreaksResponse.data ?? []) as BlockingSchoolBreak[],
      )
    ) {
      redirectToCurriculumError(classId, "calendar-date-blocked");
    }
  }

  const { error: upsertError } = await supabaseAdmin
    .from("class_curriculum_lesson_schedule")
    .upsert(
      {
        class_curriculum_assignment_id: assignmentId,
        curriculum_week_id: curriculumWeekId,
        planned_date: plannedDate,
        schedule_status: scheduleStatus,
        is_manual: true,
        admin_note: adminNote || null,
        created_by_user_id: currentUser.id,
        last_updated_by_user_id: currentUser.id,
      },
      {
        onConflict:
          "class_curriculum_assignment_id,curriculum_week_id",
      },
    );

  if (upsertError) {
    console.error("[Müfredat haftası ders tarihi güncellenemedi]", {
      message: upsertError.message,
      code: upsertError.code,
      details: upsertError.details,
      hint: upsertError.hint,
    });

    redirectToCurriculumError(classId, "calendar-update-failed");
  }

  revalidatePath(`/siniflar/${classId}`);
  revalidatePath(`/siniflar/${classId}/mufredat`);

  redirectToCurriculumSuccess(
    classId,
    "calendar-updated",
    weekResponse.data.week_number,
  );
}

export async function saveCurriculumWeekProgress(formData: FormData) {
  const classId = getTextValue(formData, "classId");
  const assignmentId = getTextValue(formData, "assignmentId");
  const curriculumWeekId = getTextValue(formData, "curriculumWeekId");
  const teacherNote = getTextValue(formData, "teacherNote");
  const requestedCompleted = getTextValue(formData, "completed") === "1";

  if (
    !isValidUuid(classId) ||
    !isValidUuid(assignmentId) ||
    !isValidUuid(curriculumWeekId)
  ) {
    redirect("/siniflar");
  }

  if (teacherNote.length > 1000) {
    redirectToCurriculumError(classId, "note-too-long");
  }

  const currentUser = await requireClassCurriculumAccess(classId);

  const assignmentResponse = await supabaseAdmin
    .from("class_curriculum_assignments")
    .select("id, class_id, curriculum_program_id, is_active")
    .eq("id", assignmentId)
    .eq("class_id", classId)
    .eq("is_active", true)
    .maybeSingle();

  if (assignmentResponse.error || !assignmentResponse.data) {
    console.error("[Sınıf müfredat ataması doğrulanamadı]", {
      message: assignmentResponse.error?.message,
      code: assignmentResponse.error?.code,
    });

    redirectToCurriculumError(classId, "assignment-not-found");
  }

  const weekResponse = await supabaseAdmin
    .from("curriculum_weeks")
    .select("id, curriculum_program_id, week_number, main_theme")
    .eq("id", curriculumWeekId)
    .eq(
      "curriculum_program_id",
      assignmentResponse.data.curriculum_program_id,
    )
    .maybeSingle();

  if (weekResponse.error || !weekResponse.data) {
    console.error("[Müfredat haftası doğrulanamadı]", {
      message: weekResponse.error?.message,
      code: weekResponse.error?.code,
    });

    redirectToCurriculumError(classId, "week-not-found");
  }

  const existingProgressResponse = await supabaseAdmin
    .from("class_curriculum_week_progress")
    .select(
      "id, is_completed, completed_at, completed_by_user_id, teacher_note",
    )
    .eq("class_curriculum_assignment_id", assignmentId)
    .eq("curriculum_week_id", curriculumWeekId)
    .maybeSingle();

  if (existingProgressResponse.error) {
    console.error("[Müfredat hafta ilerlemesi alınamadı]", {
      message: existingProgressResponse.error.message,
      code: existingProgressResponse.error.code,
    });

    redirectToCurriculumError(classId, "progress-check-failed");
  }

  const existingProgress = existingProgressResponse.data;
  const wasCompleted = existingProgress?.is_completed ?? false;
  const completedAt = requestedCompleted
    ? existingProgress?.completed_at ?? new Date().toISOString()
    : null;
  const completedByUserId = requestedCompleted
    ? existingProgress?.completed_by_user_id ?? currentUser.id
    : null;

  const { error: progressError } = await supabaseAdmin
    .from("class_curriculum_week_progress")
    .upsert(
      {
        class_curriculum_assignment_id: assignmentId,
        curriculum_week_id: curriculumWeekId,
        is_completed: requestedCompleted,
        completed_at: completedAt,
        completed_by_user_id: completedByUserId,
        last_updated_by_user_id: currentUser.id,
        teacher_note: teacherNote || null,
      },
      {
        onConflict:
          "class_curriculum_assignment_id,curriculum_week_id",
      },
    );

  if (progressError) {
    console.error("[Müfredat hafta ilerlemesi kaydedilemedi]", {
      message: progressError.message,
      code: progressError.code,
      details: progressError.details,
      hint: progressError.hint,
    });

    redirectToCurriculumError(classId, "progress-save-failed");
  }

  let successCode = "note-saved";

  if (!wasCompleted && requestedCompleted) {
    successCode = "week-completed";
  } else if (wasCompleted && !requestedCompleted) {
    successCode = "week-reopened";
  }

  revalidatePath(`/siniflar/${classId}`);
  revalidatePath(`/siniflar/${classId}/mufredat`);
  revalidatePath(
    `/mufredat/${assignmentResponse.data.curriculum_program_id}`,
  );

  const requestedWeekQuery =
    successCode === "note-saved"
      ? `&week=${weekResponse.data.week_number}`
      : "";

  redirect(
    `/siniflar/${classId}/mufredat?success=${successCode}${requestedWeekQuery}#week-${weekResponse.data.week_number}`,
  );
}