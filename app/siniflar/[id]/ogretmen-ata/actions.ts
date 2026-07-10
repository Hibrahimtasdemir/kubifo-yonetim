"use server";

import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

type AssignmentRole = "responsible_tdb" | "quran_teacher";

function getStringValue(formData: FormData, key: string) {
  const value = formData.get(key);

  return typeof value === "string" ? value.trim() : "";
}

function isAssignmentRole(value: string): value is AssignmentRole {
  return value === "responsible_tdb" || value === "quran_teacher";
}

function redirectWithError(classId: string, message: string) {
  redirect(
    `/siniflar/${classId}/ogretmen-ata?error=${encodeURIComponent(message)}`
  );
}

export async function assignTeacherToClass(formData: FormData) {
  await requireAnyRole("admin");

  const classId = getStringValue(formData, "classId");
  const teacherId = getStringValue(formData, "teacherId");
  const assignmentRole = getStringValue(formData, "assignmentRole");

  if (!classId) {
    redirect("/siniflar?success=");
  }

  if (!teacherId) {
    redirectWithError(classId, "Lütfen bir öğretmen seç.");
  }

  if (!isAssignmentRole(assignmentRole)) {
    redirectWithError(classId, "Lütfen geçerli bir görev seç.");
  }

  const [classResponse, teacherResponse, existingAssignmentResponse] =
    await Promise.all([
      supabaseAdmin
        .from("classes")
        .select("id")
        .eq("id", classId)
        .eq("is_active", true)
        .maybeSingle(),

      supabaseAdmin
        .from("teachers")
        .select("id")
        .eq("id", teacherId)
        .eq("is_active", true)
        .maybeSingle(),

      supabaseAdmin
        .from("class_teacher_assignments")
        .select("id")
        .eq("class_id", classId)
        .eq("teacher_id", teacherId)
        .eq("assignment_role", assignmentRole)
        .eq("is_active", true)
        .maybeSingle(),
    ]);

  if (classResponse.error || !classResponse.data) {
    redirectWithError(classId, "Sınıf bulunamadı veya pasif durumda.");
  }

  if (teacherResponse.error || !teacherResponse.data) {
    redirectWithError(classId, "Öğretmen bulunamadı veya pasif durumda.");
  }

  if (existingAssignmentResponse.error) {
    console.error("[Öğretmen ataması kontrol edilemedi]", {
      message: existingAssignmentResponse.error.message,
      code: existingAssignmentResponse.error.code,
    });

    redirectWithError(classId, "Mevcut görev kontrol edilemedi.");
  }

  if (existingAssignmentResponse.data) {
    redirectWithError(
      classId,
      "Bu öğretmen bu sınıfa aynı görevle zaten atanmış."
    );
  }

  const { error } = await supabaseAdmin
    .from("class_teacher_assignments")
    .insert({
      class_id: classId,
      teacher_id: teacherId,
      assignment_role: assignmentRole,
      is_active: true,
    });

  if (error) {
    console.error("[Öğretmen sınıfa atanamadı]", {
      message: error.message,
      code: error.code,
    });

    redirectWithError(
      classId,
      "Öğretmen sınıfa atanamadı. Lütfen tekrar dene."
    );
  }

  redirect(`/siniflar/${classId}?success=teacher-assigned`);
}