"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";

const manageableRoles = ["admin", "finance", "teacher", "guardian"] as const;

type ManageableRole = (typeof manageableRoles)[number];

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

function isManageableRole(value: string): value is ManageableRole {
  return manageableRoles.includes(value as ManageableRole);
}

function roleLabel(role: ManageableRole) {
  const labels: Record<ManageableRole, string> = {
    admin: "Yönetici",
    finance: "Finans",
    teacher: "Öğretmen",
    guardian: "Veli",
  };

  return labels[role];
}

function redirectToNewUserForm(message: string): never {
  redirect(`/kullanicilar/yeni?error=${encodeURIComponent(message)}`);
}

export async function createManagedUser(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const fullName = getTextValue(formData, "fullName");
  const email = getTextValue(formData, "email").toLowerCase();
  const password = getTextValue(formData, "password");
  const roleValue = getTextValue(formData, "role");
  const teacherId = getTextValue(formData, "teacherId");
  const guardianId = getTextValue(formData, "guardianId");
  const isActive = formData.get("isActive") === "on";

  if (!fullName || !email || !password || !roleValue) {
    redirectToNewUserForm("Lütfen tüm zorunlu alanları doldurun.");
  }

  if (!email.includes("@")) {
    redirectToNewUserForm("Geçerli bir e-posta adresi girin.");
  }

  if (password.length < 8) {
    redirectToNewUserForm("İlk şifre en az 8 karakter olmalı.");
  }

  if (!isManageableRole(roleValue)) {
    redirectToNewUserForm("Geçerli bir rol seçin.");
  }

  const role = roleValue;

  if (role === "teacher" && !teacherId) {
    redirectToNewUserForm(
      "Öğretmen rolü için listeden bir öğretmen seçmelisin."
    );
  }

  if (role === "guardian" && !guardianId) {
    redirectToNewUserForm(
      "Veli rolü için listeden mevcut bir veli kaydı seçmelisin."
    );
  }

  if (role === "teacher") {
    const { data: teacher, error: teacherError } = await supabaseAdmin
      .from("teachers")
      .select("id")
      .eq("id", teacherId)
      .eq("is_active", true)
      .maybeSingle();

    if (teacherError) {
      console.error("[Öğretmen kaydı doğrulama hatası]", teacherError);
      redirectToNewUserForm("Öğretmen kaydı doğrulanamadı.");
    }

    if (!teacher) {
      redirectToNewUserForm(
        "Seçilen öğretmen bulunamadı veya aktif değil."
      );
    }

    const { data: existingTeacherUser, error: existingTeacherUserError } =
      await supabaseAdmin
        .from("user_profiles")
        .select("id")
        .eq("teacher_id", teacherId)
        .maybeSingle();

    if (existingTeacherUserError) {
      console.error(
        "[Öğretmen kullanıcı bağlantısı kontrol hatası]",
        existingTeacherUserError
      );

      redirectToNewUserForm("Öğretmen bağlantısı kontrol edilemedi.");
    }

    if (existingTeacherUser) {
      redirectToNewUserForm(
        "Bu öğretmen zaten başka bir kullanıcı hesabına bağlı."
      );
    }
  }

  if (role === "guardian") {
    const { data: guardian, error: guardianError } = await supabaseAdmin
      .from("guardians")
      .select("id")
      .eq("id", guardianId)
      .maybeSingle();

    if (guardianError || !guardian) {
      redirectToNewUserForm(
        "Seçilen veli kaydı bulunamadı."
      );
    }

    const {
      data: existingGuardianConnection,
      error: existingGuardianConnectionError,
    } = await supabaseAdmin
      .from("user_profiles")
      .select("id")
      .eq("guardian_id", guardianId)
      .maybeSingle();

    if (existingGuardianConnectionError) {
      console.error(
        "[Veli kullanıcı bağlantısı kontrol hatası]",
        existingGuardianConnectionError
      );

      redirectToNewUserForm(
        "Veli bağlantısı kontrol edilemedi."
      );
    }

    if (existingGuardianConnection) {
      redirectToNewUserForm(
        "Bu veli zaten başka bir kullanıcı hesabına bağlı."
      );
    }
  }

  const { data: createdUserData, error: createUserError } =
    await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
      },
    });

  if (createUserError || !createdUserData.user) {
    console.error("[Kullanıcı oluşturma hatası]", createUserError);

    redirectToNewUserForm(
      "Kullanıcı oluşturulamadı. Bu e-posta daha önce kullanılmış olabilir."
    );
  }

  const userId = createdUserData.user.id;

  const { data: updatedProfile, error: profileError } = await supabaseAdmin
    .from("user_profiles")
    .update({
      full_name: fullName,
      role,
      teacher_id: role === "teacher" ? teacherId : null,
      guardian_id: role === "guardian" ? guardianId : null,
      is_active: isActive,
    })
    .eq("id", userId)
    .select("id")
    .maybeSingle();

  if (profileError || !updatedProfile) {
    console.error("[Kullanıcı profili güncelleme hatası]", {
      userId,
      message: profileError?.message,
      code: profileError?.code,
      details: profileError?.details,
      profileFound: Boolean(updatedProfile),
    });

    const { error: cleanupError } =
      await supabaseAdmin.auth.admin.deleteUser(userId);

    if (cleanupError) {
      console.error("[Eksik kullanıcı hesabı temizlenemedi]", {
        userId,
        message: cleanupError.message,
        status: cleanupError.status,
      });

      redirectToNewUserForm(
        "Kullanıcı profili kaydedilemedi ve oluşturulan hesap otomatik olarak temizlenemedi. Yöneticiye haber verin."
      );
    }

    redirectToNewUserForm(
      "Kullanıcı profili kaydedilemedi. Oluşturulan hesap geri alındı; lütfen tekrar deneyin."
    );
  }

  try {
    await createAuditLog({
      actorUserId: currentUser.id,
      action: "user_created",
      entityType: "user",
      entityId: userId,
      summary: `Yeni kullanıcı oluşturuldu: ${fullName} · ${roleLabel(role)}.`,
      metadata: {
        role,
        teacher_id: role === "teacher" ? teacherId : null,
        guardian_id: role === "guardian" ? guardianId : null,
        is_active: isActive,
      },
    });
  } catch (auditError) {
    console.error(
      "[Kullanıcı oluşturma audit kaydı oluşturulamadı]",
      auditError
    );
  }

  revalidatePath("/kullanicilar");
  revalidatePath("/islem-gecmisi");

  redirect("/kullanicilar?success=1");
}