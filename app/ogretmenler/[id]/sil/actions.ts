"use server";

import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

function getStringValue(formData: FormData, key: string) {
  const value = formData.get(key);

  return typeof value === "string" ? value.trim() : "";
}

function getTodayDate() {
  return new Date().toISOString().slice(0, 10);
}

function redirectWithError(teacherId: string, message: string) {
  redirect(
    `/ogretmenler/${teacherId}/sil?error=${encodeURIComponent(message)}`
  );
}

export async function deleteTeacherPermanently(formData: FormData) {
  await requireAnyRole("admin");

  const teacherId = getStringValue(formData, "teacherId");
  const confirmed = formData.get("confirmDelete") === "on";

  if (!teacherId) {
    redirect("/ogretmenler");
  }

  if (!confirmed) {
    redirectWithError(
      teacherId,
      "Öğretmeni tamamen silmek için onay kutusunu işaretlemelisin."
    );
  }

  const [teacherResponse, assignmentsResponse] = await Promise.all([
    supabaseAdmin
      .from("teachers")
      .select("id")
      .eq("id", teacherId)
      .maybeSingle(),

    supabaseAdmin
      .from("class_teacher_assignments")
      .select("teacher_id", { count: "exact", head: true })
      .eq("teacher_id", teacherId),
  ]);

  if (teacherResponse.error || !teacherResponse.data) {
    redirect("/ogretmenler?error=teacher-not-found");
  }

  if (assignmentsResponse.error) {
    console.error("[Öğretmen silme kontrolü yapılamadı]", {
      assignmentsError: assignmentsResponse.error,
    });

    redirectWithError(
      teacherId,
      "Öğretmenin sınıf görevleri kontrol edilemedi. Lütfen tekrar dene."
    );
  }

  const assignmentCount = assignmentsResponse.count ?? 0;

  if (assignmentCount > 0) {
    redirectWithError(
      teacherId,
      "Bu öğretmenin sınıf görevi geçmişi olduğu için tamamen silinemez. Bunun yerine pasife alınmalıdır."
    );
  }

  const teacherDeleteResponse = await supabaseAdmin
    .from("teachers")
    .delete()
    .eq("id", teacherId);

  if (teacherDeleteResponse.error) {
    console.error("[Öğretmen tamamen silinemedi]", {
      message: teacherDeleteResponse.error.message,
      code: teacherDeleteResponse.error.code,
    });

    redirectWithError(
      teacherId,
      "Öğretmen tamamen silinemedi. Lütfen tekrar dene."
    );
  }

  redirect("/ogretmenler?success=teacher-deleted");
}

export async function archiveTeacherInstead(formData: FormData) {
  await requireAnyRole("admin");

  const teacherId = getStringValue(formData, "teacherId");
  const reason =
    getStringValue(formData, "inactiveReason") ||
    "Silme kontrolü sonucunda arşivlendi.";

  if (!teacherId) {
    redirect("/ogretmenler");
  }

  const inactiveAt = getTodayDate();

  const [teacherResponse, assignmentsResponse] = await Promise.all([
    supabaseAdmin
      .from("teachers")
      .update({
        is_active: false,
        inactive_at: inactiveAt,
        inactive_reason: reason,
      })
      .eq("id", teacherId),

    supabaseAdmin
      .from("class_teacher_assignments")
      .update({
        is_active: false,
      })
      .eq("teacher_id", teacherId)
      .eq("is_active", true),
  ]);

  if (teacherResponse.error || assignmentsResponse.error) {
    console.error("[Öğretmen arşivlenemedi]", {
      teacherError: teacherResponse.error,
      assignmentsError: assignmentsResponse.error,
    });

    redirectWithError(
      teacherId,
      "Öğretmen pasife alınamadı. Lütfen tekrar dene."
    );
  }

  redirect("/ogretmenler?success=teacher-deactivated");
}