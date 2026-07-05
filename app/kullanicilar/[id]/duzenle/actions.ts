"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

const manageableRoles = ["admin", "finance", "teacher"] as const;

type ManageableRole = (typeof manageableRoles)[number];

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

function isManageableRole(value: string): value is ManageableRole {
  return manageableRoles.includes(value as ManageableRole);
}

function redirectToEditUserForm(userId: string, message: string): never {
  redirect(
    `/kullanicilar/${userId}/duzenle?error=${encodeURIComponent(message)}`
  );
}

export async function updateManagedUser(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const userId = getTextValue(formData, "userId");
  const fullName = getTextValue(formData, "fullName");
  const roleValue = getTextValue(formData, "role");
  const teacherId = getTextValue(formData, "teacherId");
  const newPassword = getTextValue(formData, "newPassword");
  const isActive = formData.get("isActive") === "on";

  if (!userId || !fullName || !roleValue) {
    redirectToEditUserForm(
      userId,
      "Lütfen tüm zorunlu alanları doğru şekilde doldurun."
    );
  }

  if (!isManageableRole(roleValue)) {
    redirectToEditUserForm(userId, "Geçerli bir rol seçin.");
  }

  const role = roleValue;

  if (role === "teacher" && !teacherId) {
    redirectToEditUserForm(
      userId,
      "Öğretmen rolü için listeden bir öğretmen seçmelisin."
    );
  }

  if (newPassword && newPassword.length < 8) {
    redirectToEditUserForm(
      userId,
      "Yeni şifre en az 8 karakter olmalı."
    );
  }

  if (currentUser.id === userId) {
    if (!isActive) {
      redirectToEditUserForm(
        userId,
        "Kendi hesabını bu ekrandan pasif yapamazsın."
      );
    }

    if (role !== "admin") {
      redirectToEditUserForm(
        userId,
        "Kendi yöneticilik rolünü bu ekrandan değiştiremezsin."
      );
    }
  }

  const { data: targetProfile, error: targetProfileError } =
    await supabaseAdmin
      .from("user_profiles")
      .select("id")
      .eq("id", userId)
      .maybeSingle();

  if (targetProfileError || !targetProfile) {
    console.error("[Kullanıcı profili bulunamadı]", targetProfileError);

    redirect("/kullanicilar?error=Kullanıcı bulunamadı.");
  }

  if (role === "teacher") {
    const { data: teacher, error: teacherError } = await supabaseAdmin
      .from("teachers")
      .select("id")
      .eq("id", teacherId)
      .eq("is_active", true)
      .maybeSingle();

    if (teacherError || !teacher) {
      redirectToEditUserForm(
        userId,
        "Seçilen öğretmen bulunamadı veya aktif değil."
      );
    }

    const {
      data: existingTeacherConnection,
      error: existingTeacherConnectionError,
    } = await supabaseAdmin
      .from("user_profiles")
      .select("id")
      .eq("teacher_id", teacherId)
      .neq("id", userId)
      .maybeSingle();

    if (existingTeacherConnectionError) {
      console.error(
        "[Öğretmen bağlantısı kontrol hatası]",
        existingTeacherConnectionError
      );

      redirectToEditUserForm(
        userId,
        "Öğretmen bağlantısı kontrol edilemedi."
      );
    }

    if (existingTeacherConnection) {
      redirectToEditUserForm(
        userId,
        "Bu öğretmen zaten başka bir kullanıcı hesabına bağlı."
      );
    }
  }

  const authUpdatePayload: {
    user_metadata: {
      full_name: string;
    };
    password?: string;
  } = {
    user_metadata: {
      full_name: fullName,
    },
  };

  if (newPassword) {
    authUpdatePayload.password = newPassword;
  }

  const { error: authUpdateError } =
    await supabaseAdmin.auth.admin.updateUserById(
      userId,
      authUpdatePayload
    );

  if (authUpdateError) {
    console.error("[Auth kullanıcı güncelleme hatası]", authUpdateError);

    redirectToEditUserForm(
      userId,
      "Kullanıcı hesabı güncellenemedi. Lütfen tekrar deneyin."
    );
  }

  const { error: profileUpdateError } = await supabaseAdmin
    .from("user_profiles")
    .update({
      full_name: fullName,
      role,
      teacher_id: role === "teacher" ? teacherId : null,
      is_active: isActive,
    })
    .eq("id", userId);

  if (profileUpdateError) {
    console.error("[Kullanıcı profil güncelleme hatası]", profileUpdateError);

    redirectToEditUserForm(
      userId,
      "Kullanıcı rolü veya profil bilgileri kaydedilemedi."
    );
  }

  revalidatePath("/");
  revalidatePath("/kullanicilar");
  revalidatePath(`/kullanicilar/${userId}/duzenle`);

  redirect(`/kullanicilar/${userId}/duzenle?success=1`);
}