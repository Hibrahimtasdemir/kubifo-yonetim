"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { supabaseAdmin } from "@/lib/supabase/admin";

type AssignmentRole = "responsible_tdb" | "quran_teacher";

function getStringValue(formData: FormData, key: string) {
  const value = formData.get(key);

  return typeof value === "string" ? value.trim() : "";
}

function isAssignmentRole(value: string): value is AssignmentRole {
  return value === "responsible_tdb" || value === "quran_teacher";
}

function redirectWithError(classId: string, message: string): never {
  redirect(
    `/siniflar/${classId}/ogretmen-ata?error=${encodeURIComponent(message)}`
  );
}

function assignmentRoleLabel(role: AssignmentRole) {
  return role === "responsible_tdb"
    ? "Sorumlu TDB Öğretmeni"
    : "Kur’an Öğretmeni";
}

export async function assignTeacherToClass(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const classId = getStringValue(formData, "classId");
  const teacherId = getStringValue(formData, "teacherId");
  const assignmentRole = getStringValue(formData, "assignmentRole");

  if (!classId) {
    redirect("/siniflar");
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
        .select("id, name")
        .eq("id", classId)
        .eq("is_active", true)
        .maybeSingle(),

      supabaseAdmin
        .from("teachers")
        .select("id, display_name")
        .eq("id", teacherId)
        .eq("is_active", true)
        .maybeSingle(),

      supabaseAdmin
        .from("class_teacher_assignments")
        .select("id, is_active")
        .eq("class_id", classId)
        .eq("teacher_id", teacherId)
        .eq("assignment_role", assignmentRole)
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

  if (existingAssignmentResponse.data?.is_active) {
    redirectWithError(
      classId,
      "Bu öğretmen bu sınıfa aynı görevle zaten atanmış."
    );
  }

  if (assignmentRole === "responsible_tdb") {
    const {
      data: activeResponsibleAssignment,
      error: activeResponsibleAssignmentError,
    } = await supabaseAdmin
      .from("class_teacher_assignments")
      .select("id, teacher_id")
      .eq("class_id", classId)
      .eq("assignment_role", "responsible_tdb")
      .eq("is_active", true)
      .maybeSingle();

    if (activeResponsibleAssignmentError) {
      console.error("[Sorumlu öğretmen kontrol edilemedi]", {
        message: activeResponsibleAssignmentError.message,
        code: activeResponsibleAssignmentError.code,
      });

      redirectWithError(
        classId,
        "Sınıfın mevcut sorumlu öğretmeni kontrol edilemedi."
      );
    }

    if (
      activeResponsibleAssignment &&
      activeResponsibleAssignment.teacher_id !== teacherId
    ) {
      redirectWithError(
        classId,
        "Bu sınıfta zaten aktif bir sorumlu TDB öğretmeni var. Önce mevcut görevi kapatmalısın."
      );
    }
  }

  let assignmentId: string;
  const reactivatedHistoricalAssignment =
    Boolean(existingAssignmentResponse.data && !existingAssignmentResponse.data.is_active);

  if (existingAssignmentResponse.data) {
    const {
      data: reactivatedAssignment,
      error: reactivationError,
    } = await supabaseAdmin
      .from("class_teacher_assignments")
      .update({
        is_active: true,
        inactive_at: null,
        inactive_reason: null,
        deactivated_by_user_id: null,
      })
      .eq("id", existingAssignmentResponse.data.id)
      .eq("is_active", false)
      .select("id")
      .maybeSingle();

    if (reactivationError || !reactivatedAssignment) {
      console.error("[Geçmiş öğretmen görevi yeniden aktifleştirilemedi]", {
        message: reactivationError?.message,
        code: reactivationError?.code,
        assignmentFound: Boolean(reactivatedAssignment),
      });

      redirectWithError(
        classId,
        "Öğretmenin geçmiş görevi yeniden aktifleştirilemedi. Lütfen tekrar dene."
      );
    }

    assignmentId = reactivatedAssignment.id;
  } else {
    const {
      data: createdAssignment,
      error: insertError,
    } = await supabaseAdmin
      .from("class_teacher_assignments")
      .insert({
        class_id: classId,
        teacher_id: teacherId,
        assignment_role: assignmentRole,
        is_active: true,
      })
      .select("id")
      .single();

    if (insertError || !createdAssignment) {
      console.error("[Öğretmen sınıfa atanamadı]", {
        message: insertError?.message,
        code: insertError?.code,
        details: insertError?.details,
        hint: insertError?.hint,
      });

      redirectWithError(
        classId,
        "Öğretmen sınıfa atanamadı. Lütfen tekrar dene."
      );
    }

    assignmentId = createdAssignment.id;
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "class_teacher_assigned",
    entityType: "class_teacher_assignment",
    entityId: assignmentId,
    summary: `Öğretmen sınıfa atandı: ${teacherResponse.data.display_name} → ${classResponse.data.name}.`,
    metadata: {
      class_id: classId,
      class_name: classResponse.data.name,
      teacher_id: teacherId,
      teacher_name: teacherResponse.data.display_name,
      assignment_role: assignmentRole,
      assignment_role_label: assignmentRoleLabel(assignmentRole),
      reactivated_historical_assignment: reactivatedHistoricalAssignment,
    },
  });

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/siniflar");
  revalidatePath(`/siniflar/${classId}`);
  revalidatePath(`/siniflar/${classId}/ogretmen-ata`);
  revalidatePath("/ogretmenler");
  revalidatePath("/yoklama");
  revalidatePath("/islem-gecmisi");

  redirect(`/siniflar/${classId}?success=teacher-assigned`);
}