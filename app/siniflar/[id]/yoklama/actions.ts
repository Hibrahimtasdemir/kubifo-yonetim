"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireClassAttendanceAccess } from "@/lib/auth";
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
  await requireClassAttendanceAccess(classId);

  const { data: enrollments, error: enrollmentError } = await supabaseAdmin
    .from("enrollments")
    .select("student_id")
    .eq("class_id", classId)
    .eq("is_active", true);

  if (enrollmentError) {
    console.error("Yoklama öğrenci listesi alınamadı:", enrollmentError);

    redirect(
      `/siniflar/${classId}/yoklama?error=${encodeURIComponent(
        "Öğrenci listesi alınamadı. Lütfen tekrar deneyin."
      )}`
    );
  }

  const validStatuses = ["present", "absent", "excused", "late"];

  const attendanceRows = (enrollments ?? []).map((enrollment) => {
    const studentId = enrollment.student_id;

    const requestedStatus = getTextValue(formData, `status_${studentId}`);
    const note = getTextValue(formData, `note_${studentId}`);

    const status = validStatuses.includes(requestedStatus)
      ? requestedStatus
      : "present";

    return {
      class_id: classId,
      student_id: studentId,
      attendance_date: attendanceDate,
      status,
      note: note || null,
    };
  });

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
        "Yoklama kaydedilemedi. Bilgileri kontrol edip tekrar deneyin."
      )}`
    );
  }

  revalidatePath(`/siniflar/${classId}`);
  revalidatePath(`/siniflar/${classId}/yoklama`);
  revalidatePath("/yoklama");

  redirect(`/siniflar/${classId}/yoklama?date=${attendanceDate}&success=1`);
}