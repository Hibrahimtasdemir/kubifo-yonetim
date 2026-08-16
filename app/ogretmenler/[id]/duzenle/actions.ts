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

function isValidOptionalDate(value: string) {
  if (!value) {
    return true;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T12:00:00Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function isValidOptionalEmail(value: string) {
  if (!value) {
    return true;
  }

  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function redirectToEditPage(
  teacherId: string,
  message: string
): never {
  redirect(
    `/ogretmenler/${teacherId}/duzenle?error=${encodeURIComponent(
      message
    )}`
  );
}

export async function updateTeacher(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const teacherId = getTextValue(formData, "teacherId");
  const displayName = getTextValue(formData, "displayName");
  const phone = getTextValue(formData, "phone");
  const email = getTextValue(formData, "email").toLowerCase();
  const startDate = getTextValue(formData, "startDate");
  const notes = getTextValue(formData, "notes");

  if (!teacherId) {
    redirect("/ogretmenler");
  }

  if (displayName.length < 2 || displayName.length > 120) {
    redirectToEditPage(
      teacherId,
      "Öğretmen adı soyadı 2 ile 120 karakter arasında olmalıdır."
    );
  }

  if (phone.length > 50) {
    redirectToEditPage(
      teacherId,
      "Telefon numarası en fazla 50 karakter olabilir."
    );
  }

  if (!isValidOptionalEmail(email) || email.length > 254) {
    redirectToEditPage(
      teacherId,
      "Lütfen geçerli bir e-posta adresi girin."
    );
  }

  if (!isValidOptionalDate(startDate)) {
    redirectToEditPage(
      teacherId,
      "Lütfen geçerli bir göreve başlama tarihi girin."
    );
  }

  if (notes.length > 2000) {
    redirectToEditPage(
      teacherId,
      "Notlar en fazla 2000 karakter olabilir."
    );
  }

  const { data: currentTeacher, error: currentTeacherError } =
    await supabaseAdmin
      .from("teachers")
      .select(
        "id, display_name, phone, email, start_date, notes, is_active"
      )
      .eq("id", teacherId)
      .maybeSingle();

  if (currentTeacherError || !currentTeacher) {
    console.error(
      "[Öğretmen güncelleme ön kontrol hatası]",
      currentTeacherError
    );

    redirectToEditPage(
      teacherId,
      "Öğretmen bulunamadı veya bilgileri alınamadı."
    );
  }

  const {
    data: linkedUserProfileCount,
    error: updateError,
  } = await supabaseAdmin.rpc(
    "update_teacher_profile_atomic",
    {
      p_teacher_id: teacherId,
      p_display_name: displayName,
      p_phone: phone || null,
      p_email: email || null,
      p_start_date: startDate || null,
      p_notes: notes || null,
    }
  );

  if (updateError) {
    console.error("[Öğretmen atomik olarak güncellenemedi]", {
      message: updateError.message,
      code: updateError.code,
      details: updateError.details,
      hint: updateError.hint,
    });

    redirectToEditPage(
      teacherId,
      "Öğretmen bilgileri güncellenemedi. Hiçbir kısmi değişiklik kaydedilmedi; lütfen tekrar deneyin."
    );
  }

  const nextValues = {
    display_name: displayName,
    phone: phone || null,
    email: email || null,
    start_date: startDate || null,
    notes: notes || null,
  };

  try {
    await createAuditLog({
      actorUserId: currentUser.id,
      action: "teacher_updated",
      entityType: "teacher",
      entityId: teacherId,
      summary: `Öğretmen bilgileri güncellendi: ${displayName}.`,
      metadata: {
        before: {
          display_name: currentTeacher.display_name,
          start_date: currentTeacher.start_date,
          had_phone: Boolean(currentTeacher.phone),
          had_email: Boolean(currentTeacher.email),
          had_notes: Boolean(currentTeacher.notes),
        },
        after: {
          display_name: nextValues.display_name,
          start_date: nextValues.start_date,
          has_phone: Boolean(nextValues.phone),
          has_email: Boolean(nextValues.email),
          has_notes: Boolean(nextValues.notes),
        },
        teacher_status: currentTeacher.is_active ? "active" : "inactive",
        linked_user_profile_count:
          typeof linkedUserProfileCount === "number"
            ? linkedUserProfileCount
            : 0,
      },
    });
  } catch (auditError) {
    console.error(
      "[Öğretmen güncelleme audit kaydı oluşturulamadı]",
      auditError
    );
  }

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/ogretmenler");
  revalidatePath(`/ogretmenler/${teacherId}/duzenle`);
  revalidatePath("/siniflar");
  revalidatePath("/yoklama");
  revalidatePath("/kullanicilar");
  revalidatePath("/islem-gecmisi");

  redirect("/ogretmenler?success=teacher-updated");
}