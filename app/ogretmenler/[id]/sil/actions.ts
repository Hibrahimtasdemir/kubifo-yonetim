"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { supabaseAdmin } from "@/lib/supabase/admin";

function getStringValue(formData: FormData, key: string) {
  const value = formData.get(key);

  return typeof value === "string" ? value.trim() : "";
}

function getTodayInBerlin() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

function redirectWithError(teacherId: string, message: string): never {
  redirect(
    `/ogretmenler/${teacherId}/sil?error=${encodeURIComponent(message)}`
  );
}

function revalidateTeacherLifecyclePaths(teacherId: string) {
  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/ogretmenler");
  revalidatePath(`/ogretmenler/${teacherId}`);
  revalidatePath("/siniflar");
  revalidatePath("/yoklama");
  revalidatePath("/kullanicilar");
  revalidatePath("/islem-gecmisi");
}

export async function deleteTeacherPermanently(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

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
      .select("id, display_name")
      .eq("id", teacherId)
      .maybeSingle(),

    supabaseAdmin
      .from("class_teacher_assignments")
      .select("teacher_id", { count: "exact", head: true })
      .eq("teacher_id", teacherId),
  ]);

  if (teacherResponse.error || !teacherResponse.data) {
    if (teacherResponse.error) {
      console.error("[Silinecek öğretmen alınamadı]", teacherResponse.error);
    }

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

  const {
    data: deactivatedLinkedProfileCount,
    error: deleteError,
  } = await supabaseAdmin.rpc(
    "delete_teacher_permanently_atomic",
    {
      p_teacher_id: teacherId,
    }
  );

  if (deleteError) {
    console.error("[Öğretmen tamamen silinemedi]", {
      message: deleteError.message,
      code: deleteError.code,
      details: deleteError.details,
      hint: deleteError.hint,
    });

    redirectWithError(
      teacherId,
      "Öğretmen tamamen silinemedi. Lütfen tekrar dene."
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "teacher_deleted",
    entityType: "teacher",
    entityId: teacherId,
    summary: `Öğretmen tamamen silindi: ${teacherResponse.data.display_name}.`,
    metadata: {
      deletion_mode: "hard_delete",
      had_class_assignment_history: false,
      deactivated_linked_user_profile_count:
        typeof deactivatedLinkedProfileCount === "number"
          ? deactivatedLinkedProfileCount
          : 0,
    },
  });

  revalidateTeacherLifecyclePaths(teacherId);

  redirect("/ogretmenler?success=teacher-deleted");
}

export async function archiveTeacherInstead(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const teacherId = getStringValue(formData, "teacherId");
  const reason =
    getStringValue(formData, "inactiveReason") ||
    "Silme kontrolü sonucunda arşivlendi.";

  if (!teacherId) {
    redirect("/ogretmenler");
  }

  const { data: teacher, error: teacherError } = await supabaseAdmin
    .from("teachers")
    .select("id, display_name, is_active")
    .eq("id", teacherId)
    .maybeSingle();

  if (teacherError || !teacher) {
    if (teacherError) {
      console.error("[Pasife alınacak öğretmen alınamadı]", teacherError);
    }

    redirect("/ogretmenler?error=teacher-not-found");
  }

  if (!teacher.is_active) {
    redirectWithError(
      teacherId,
      "Öğretmen zaten pasif durumda."
    );
  }

  const inactiveAt = getTodayInBerlin();

  const { error: deactivateError } = await supabaseAdmin.rpc(
    "deactivate_teacher",
    {
      p_teacher_id: teacherId,
      p_inactive_date: inactiveAt,
      p_reason: reason,
      p_actor_user_id: currentUser.id,
    }
  );

  if (deactivateError) {
    console.error("[Öğretmen arşivlenemedi]", {
      message: deactivateError.message,
      code: deactivateError.code,
      details: deactivateError.details,
      hint: deactivateError.hint,
    });

    redirectWithError(
      teacherId,
      "Öğretmen pasife alınamadı. Lütfen tekrar dene."
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "teacher_deactivated",
    entityType: "teacher",
    entityId: teacherId,
    summary: `Öğretmen pasife alındı: ${teacher.display_name}.`,
    metadata: {
      inactive_date: inactiveAt,
      reason,
      source: "safe_delete_flow",
    },
  });

  revalidateTeacherLifecyclePaths(teacherId);

  redirect("/ogretmenler?success=teacher-deactivated");
}