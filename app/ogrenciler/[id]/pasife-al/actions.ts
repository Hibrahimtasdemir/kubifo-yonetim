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

function redirectToDeactivatePage(studentId: string, message: string): never {
  redirect(
    `/ogrenciler/${studentId}/pasife-al?error=${encodeURIComponent(message)}`
  );
}

export async function deactivateStudent(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const studentId = getTextValue(formData, "studentId");
  const inactiveDate = getTextValue(formData, "inactiveDate");
  const reason = getTextValue(formData, "reason");

  if (!studentId || !inactiveDate || !isValidDate(inactiveDate) || !reason) {
    redirectToDeactivatePage(
      studentId,
      "Ayrılma tarihi ve pasife alma nedeni zorunludur."
    );
  }

  const { error } = await supabaseAdmin.rpc("deactivate_student", {
    p_student_id: studentId,
    p_inactive_date: inactiveDate,
    p_reason: reason,
    p_actor_user_id: currentUser.id,
  });

  if (error) {
    console.error("[Öğrenci pasife alma hatası]", error);

    redirectToDeactivatePage(
      studentId,
      "Öğrenci pasife alınamadı. Lütfen bilgileri kontrol edin."
    );
  }

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/ogrenciler");
  revalidatePath(`/ogrenciler/${studentId}`);
  revalidatePath("/siniflar");

  redirect(`/ogrenciler/${studentId}`);
}

export async function restoreStudent(formData: FormData) {
  await requireAnyRole("admin");

  const studentId = getTextValue(formData, "studentId");

  if (!studentId) {
    redirect("/ogrenciler");
  }

  const { error } = await supabaseAdmin.rpc("restore_student", {
    p_student_id: studentId,
  });

  if (error) {
    console.error("[Öğrenci yeniden aktifleştirme hatası]", error);

    redirect(
      `/ogrenciler/${studentId}?error=${encodeURIComponent(
        "Öğrenci yeniden aktifleştirilemedi."
      )}`
    );
  }

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/ogrenciler");
  revalidatePath(`/ogrenciler/${studentId}`);
  revalidatePath("/siniflar");

  redirect(`/ogrenciler/${studentId}`);
}