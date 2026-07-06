"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T12:00:00`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function redirectToDeactivatePage(teacherId: string, message: string): never {
  redirect(
    `/ogretmenler/${teacherId}/pasife-al?error=${encodeURIComponent(message)}`
  );
}

export async function deactivateTeacher(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const teacherId = getTextValue(formData, "teacherId");
  const inactiveDate = getTextValue(formData, "inactiveDate");
  const reason = getTextValue(formData, "reason");

  if (!teacherId || !inactiveDate || !isValidDate(inactiveDate) || !reason) {
    redirectToDeactivatePage(
      teacherId,
      "Ayrılma tarihi ve pasife alma nedeni zorunludur."
    );
  }

  const { data: teacher, error: teacherError } = await supabaseAdmin
    .from("teachers")
    .select("id, display_name, is_active")
    .eq("id", teacherId)
    .maybeSingle();

  if (teacherError || !teacher || !teacher.is_active) {
    console.error("[Öğretmen pasife alma ön kontrol hatası]", teacherError);

    redirectToDeactivatePage(
      teacherId,
      "Öğretmen bulunamadı veya zaten pasif durumda."
    );
  }

  const { error } = await supabaseAdmin.rpc("deactivate_teacher", {
    p_teacher_id: teacherId,
    p_inactive_date: inactiveDate,
    p_reason: reason,
    p_actor_user_id: currentUser.id,
  });

  if (error) {
    console.error("[Öğretmen pasife alma hatası]", error);

    redirectToDeactivatePage(
      teacherId,
      "Öğretmen pasife alınamadı. Bilgileri kontrol edip tekrar deneyin."
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "teacher_deactivated",
    entityType: "teacher",
    entityId: teacherId,
    summary: `Öğretmen pasife alındı: ${teacher.display_name}.`,
    metadata: {
      inactive_date: inactiveDate,
      reason,
    },
  });

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/ogretmenler");
  revalidatePath("/siniflar");
  revalidatePath("/kullanicilar");
  revalidatePath("/islem-gecmisi");

  redirect("/ogretmenler?success=teacher-deactivated");
}

export async function restoreTeacher(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const teacherId = getTextValue(formData, "teacherId");

  if (!teacherId) {
    redirect("/ogretmenler");
  }

  const { data: teacher, error: teacherError } = await supabaseAdmin
    .from("teachers")
    .select(
      "id, display_name, is_active, inactive_at, inactive_reason"
    )
    .eq("id", teacherId)
    .maybeSingle();

  if (teacherError || !teacher || teacher.is_active) {
    console.error("[Öğretmen aktifleştirme ön kontrol hatası]", teacherError);

    redirect(
      `/ogretmenler?error=${encodeURIComponent(
        "Öğretmen bulunamadı veya zaten aktif durumda."
      )}`
    );
  }

  const { error } = await supabaseAdmin.rpc("restore_teacher", {
    p_teacher_id: teacherId,
  });

  if (error) {
    console.error("[Öğretmen yeniden aktifleştirme hatası]", error);

    redirect(
      `/ogretmenler?error=${encodeURIComponent(
        "Öğretmen yeniden aktifleştirilemedi."
      )}`
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "teacher_restored",
    entityType: "teacher",
    entityId: teacherId,
    summary: `Öğretmen yeniden aktifleştirildi: ${teacher.display_name}.`,
    metadata: {
      previous_inactive_date: teacher.inactive_at,
      previous_inactive_reason: teacher.inactive_reason,
    },
  });

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/ogretmenler");
  revalidatePath("/siniflar");
  revalidatePath("/kullanicilar");
  revalidatePath("/islem-gecmisi");

  redirect("/ogretmenler?success=teacher-restored");
}