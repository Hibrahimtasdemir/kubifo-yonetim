"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";

function getStringValue(formData: FormData, key: string) {
  const value = formData.get(key);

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

function redirectToNewTeacher(message: string): never {
  redirect(
    `/ogretmenler/yeni?error=${encodeURIComponent(message)}`
  );
}

export async function createTeacher(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const displayName = getStringValue(formData, "displayName");
  const phone = getStringValue(formData, "phone");
  const email = getStringValue(formData, "email").toLowerCase();
  const startDate = getStringValue(formData, "startDate");
  const notes = getStringValue(formData, "notes");

  if (displayName.length < 2 || displayName.length > 120) {
    redirectToNewTeacher(
      "Öğretmen adı soyadı 2 ile 120 karakter arasında olmalıdır."
    );
  }

  if (phone.length > 50) {
    redirectToNewTeacher(
      "Telefon numarası en fazla 50 karakter olabilir."
    );
  }

  if (!isValidOptionalEmail(email) || email.length > 254) {
    redirectToNewTeacher(
      "Lütfen geçerli bir e-posta adresi girin."
    );
  }

  if (!isValidOptionalDate(startDate)) {
    redirectToNewTeacher(
      "Lütfen geçerli bir göreve başlama tarihi girin."
    );
  }

  if (notes.length > 2000) {
    redirectToNewTeacher(
      "Notlar en fazla 2000 karakter olabilir."
    );
  }

  const { data: teacher, error } = await supabaseAdmin
    .from("teachers")
    .insert({
      display_name: displayName,
      phone: phone || null,
      email: email || null,
      start_date: startDate || null,
      notes: notes || null,
      is_active: true,
    })
    .select("id")
    .single();

  if (error || !teacher) {
    console.error("[Öğretmen oluşturulamadı]", {
      message: error?.message,
      code: error?.code,
      details: error?.details,
      hint: error?.hint,
    });

    redirectToNewTeacher(
      "Öğretmen oluşturulamadı. Lütfen tekrar deneyin."
    );
  }

  try {
    await createAuditLog({
      actorUserId: currentUser.id,
      action: "teacher_created",
      entityType: "teacher",
      entityId: teacher.id,
      summary: `Öğretmen oluşturuldu: ${displayName}.`,
      metadata: {
        start_date: startDate || null,
        has_phone: Boolean(phone),
        has_email: Boolean(email),
        has_notes: Boolean(notes),
      },
    });
  } catch (auditError) {
    console.error(
      "[Öğretmen oluşturma audit kaydı oluşturulamadı]",
      auditError
    );
  }

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/ogretmenler");
  revalidatePath("/siniflar");
  revalidatePath("/kullanicilar");
  revalidatePath("/islem-gecmisi");

  redirect("/ogretmenler?success=teacher-created");
}