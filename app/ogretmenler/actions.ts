"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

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

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/ogretmenler");
  revalidatePath("/siniflar");
  revalidatePath("/kullanicilar");

  redirect("/ogretmenler?success=teacher-deactivated");
}

export async function restoreTeacher(formData: FormData) {
  await requireAnyRole("admin");

  const teacherId = getTextValue(formData, "teacherId");

  if (!teacherId) {
    redirect("/ogretmenler");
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

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/ogretmenler");
  revalidatePath("/siniflar");
  revalidatePath("/kullanicilar");

  redirect("/ogretmenler?success=teacher-restored");
}