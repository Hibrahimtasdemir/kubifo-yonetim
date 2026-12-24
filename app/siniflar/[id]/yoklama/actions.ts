"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { createAuditLog } from "@/lib/audit";
import { requireClassAttendanceAccess } from "@/lib/auth";
import { getLessonDateIssue } from "@/lib/calendar/lesson-days";
import { getLessonBlockingBreaks } from "@/lib/calendar/school-breaks";
import { getTodayInBerlin } from "@/lib/format/berlin-month";
import { supabaseAdmin } from "@/lib/supabase/admin";

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

function isValidDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export async function saveClassAttendance(formData: FormData) {
  const classId = getTextValue(formData, "classId");
  const attendanceDate = getTextValue(formData, "attendanceDate");

  if (!classId || !isValidDate(attendanceDate)) {
    redirect("/siniflar");
  }

  // Admin her sınıfta yoklama alabilir.
  // Öğretmen yalnızca kendisine atanmış sınıfta işlem yapabilir.
  // Finance ve pending kullanıcıları burada yetkisiz ekranına gider.
  const currentUser = await requireClassAttendanceAccess(classId);

  const isGerman = (await getLocale()) === "de";

  const [
    { data: enrollments, error: enrollmentError },
    { data: classRoom },
    schoolBreaks,
  ] = await Promise.all([
    supabaseAdmin
      .from("enrollments")
      .select("student_id")
      .eq("class_id", classId)
      .eq("is_active", true),
    supabaseAdmin
      .from("classes")
      .select("meeting_day")
      .eq("id", classId)
      .maybeSingle(),
    getLessonBlockingBreaks(attendanceDate, attendanceDate),
  ]);

  const lessonDateIssue = classRoom
    ? getLessonDateIssue({
        meetingDay: classRoom.meeting_day,
        isoDate: attendanceDate,
        today: getTodayInBerlin(),
        schoolBreaks,
      })
    : null;

  if (enrollmentError) {
    console.error("Yoklama öğrenci listesi alınamadı:", enrollmentError);

    redirect(
      `/siniflar/${classId}/yoklama?date=${attendanceDate}&error=${encodeURIComponent(
        isGerman
          ? "Die Schülerliste konnte nicht geladen werden. Bitte versuche es erneut."
          : "Öğrenci listesi alınamadı. Lütfen tekrar deneyin."
      )}`
    );
  }

  const validStatuses = ["present", "absent", "excused", "late"];

  const attendanceRows = (enrollments ?? []).flatMap((enrollment) => {
    const studentId = enrollment.student_id;

    const requestedStatus = getTextValue(formData, `status_${studentId}`);

    // Form açıldıktan sonra sınıfa eklenen öğrenci sessizce "Geldi" sayılmaz.
    if (!requestedStatus) return [];

    const note = getTextValue(formData, `note_${studentId}`);

    const status = validStatuses.includes(requestedStatus)
      ? requestedStatus
      : "present";

    return [
      {
        class_id: classId,
        student_id: studentId,
        attendance_date: attendanceDate,
        status,
        note: note || null,
      },
    ];
  });

  const { data: previousRecords, error: previousRecordsError } =
    await supabaseAdmin
      .from("attendance_records")
      .select("student_id, status, note")
      .eq("class_id", classId)
      .eq("attendance_date", attendanceDate);

  if (previousRecordsError) {
    console.error("[Önceki yoklama kayıtları alınamadı]", {
      code: previousRecordsError.code,
      message: previousRecordsError.message,
    });
  }

  if (
    lessonDateIssue &&
    !previousRecordsError &&
    (previousRecords ?? []).length === 0 &&
    getTextValue(formData, "confirmLessonDate") !== "yes"
  ) {
    redirect(
      `/siniflar/${classId}/yoklama?date=${attendanceDate}&error=${encodeURIComponent(
        isGerman
          ? "An diesem Datum findet normalerweise kein Unterricht statt. Bitte bestätige das Datum."
          : "Bu tarihte normalde ders yok. Kaydetmek için tarihi onayla."
      )}`
    );
  }

  const previousRecordByStudentId = new Map(
    (previousRecords ?? []).map((record) => [record.student_id, record]),
  );
  const changedCount = attendanceRows.filter((row) => {
    const previous = previousRecordByStudentId.get(row.student_id);

    return (
      !previous ||
      previous.status !== row.status ||
      (previous.note || null) !== row.note
    );
  }).length;

  const { error } = await supabaseAdmin
    .from("attendance_records")
    .upsert(attendanceRows, {
      onConflict: "class_id,student_id,attendance_date",
    });

  if (error) {
    console.error("Yoklama kaydedilirken hata oluştu:", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });

    redirect(
      `/siniflar/${classId}/yoklama?date=${attendanceDate}&error=${encodeURIComponent(
        isGerman
          ? "Die Anwesenheit konnte nicht gespeichert werden. Bitte prüfe die Angaben."
          : "Yoklama kaydedilemedi. Bilgileri kontrol edip tekrar deneyin."
      )}`
    );
  }

  // Öğrenci bazında durum yazılmaz; değişmez kayıtta yalnızca sayılar tutulur.
  if (previousRecordsError || changedCount > 0) {
    await createAuditLog({
      actorUserId: currentUser.id,
      action: "class_attendance_saved",
      entityType: "class_attendance",
      entityId: classId,
      summary: "Sınıf yoklaması kaydedildi.",
      metadata: {
        class_id: classId,
        attendance_date: attendanceDate,
        student_count: attendanceRows.length,
        previous_record_count: previousRecordsError
          ? null
          : previousRecordByStudentId.size,
        changed_count: previousRecordsError ? null : changedCount,
      },
    });
  }

  revalidatePath("/islem-gecmisi");
  revalidatePath(`/siniflar/${classId}`);
  revalidatePath(`/siniflar/${classId}/yoklama`);
  revalidatePath("/yoklama");

  redirect(`/siniflar/${classId}/yoklama?date=${attendanceDate}&success=1`);
}