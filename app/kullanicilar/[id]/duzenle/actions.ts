"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { getKubifoOwnerEmail } from "@/lib/env/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";

const manageableRoles = ["admin", "finance", "teacher", "guardian"] as const;

type ManageableRole = (typeof manageableRoles)[number];

type ManagedUserProfile = {
  id: string;
  full_name: string | null;
  role: ManageableRole;
  teacher_id: string | null;
  guardian_id: string | null;
  is_active: boolean;
};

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
  const guardianId = getTextValue(formData, "guardianId");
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

  if (role === "guardian" && !guardianId) {
    redirectToEditUserForm(
      userId,
      "Veli rolü için listeden mevcut bir veli kaydı seçmelisin."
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

  const { data: targetProfileData, error: targetProfileError } =
    await supabaseAdmin
      .from("user_profiles")
      .select("id, full_name, role, teacher_id, guardian_id, is_active")
      .eq("id", userId)
      .maybeSingle();

  const targetProfile =
    targetProfileData as unknown as ManagedUserProfile | null;

  if (targetProfileError || !targetProfile) {
    console.error("[Kullanıcı profili bulunamadı]", targetProfileError);

    redirect("/kullanicilar?error=Kullanıcı bulunamadı.");
  }

  const ownerEmail = getKubifoOwnerEmail();
  const ownerSensitiveChange = Boolean(
    ownerEmail && (!isActive || role !== "admin" || newPassword)
  );

  if (ownerSensitiveChange) {
    const { data: targetAuthUser, error: targetAuthUserError } =
      await supabaseAdmin.auth.admin.getUserById(userId);

    if (targetAuthUserError) {
      console.error("[Ana yönetici hesabı doğrulanamadı]", {
        userId,
        message: targetAuthUserError.message,
        status: targetAuthUserError.status,
      });

      redirectToEditUserForm(
        userId,
        "Ana yönetici hesabı doğrulanamadığı için hassas hesap değişikliği yapılamadı."
      );
    }

    const targetEmail = targetAuthUser.user?.email?.trim().toLowerCase() ?? "";
    const currentEmail = currentUser.email.trim().toLowerCase();
    const targetIsOwner = targetEmail === ownerEmail;
    const currentUserIsOwner = currentEmail === ownerEmail;

    if (targetIsOwner && (!isActive || role !== "admin")) {
      redirectToEditUserForm(
        userId,
        "Ana yönetici hesabı pasif yapılamaz veya yönetici rolünden çıkarılamaz."
      );
    }

    if (targetIsOwner && newPassword && !currentUserIsOwner) {
      redirectToEditUserForm(
        userId,
        "Ana yönetici hesabının şifresini yalnızca ana yönetici değiştirebilir."
      );
    }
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

  if (role === "guardian") {
    const { data: guardian, error: guardianError } = await supabaseAdmin
      .from("guardians")
      .select("id")
      .eq("id", guardianId)
      .maybeSingle();

    if (guardianError || !guardian) {
      redirectToEditUserForm(
        userId,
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
      .neq("id", userId)
      .maybeSingle();

    if (existingGuardianConnectionError) {
      console.error(
        "[Veli bağlantısı kontrol hatası]",
        existingGuardianConnectionError
      );

      redirectToEditUserForm(
        userId,
        "Veli bağlantısı kontrol edilemedi."
      );
    }

    if (existingGuardianConnection) {
      redirectToEditUserForm(
        userId,
        "Bu veli zaten başka bir kullanıcı hesabına bağlı."
      );
    }
  }

  const newTeacherId = role === "teacher" ? teacherId : null;
  const newGuardianId = role === "guardian" ? guardianId : null;

  const { data: updatedProfile, error: profileUpdateError } =
    await supabaseAdmin
      .from("user_profiles")
      .update({
        full_name: fullName,
        role,
        teacher_id: newTeacherId,
        guardian_id: newGuardianId,
        is_active: isActive,
      })
      .eq("id", userId)
      .select("id")
      .maybeSingle();

  if (profileUpdateError || !updatedProfile) {
    console.error("[Kullanıcı profil güncelleme hatası]", {
      userId,
      message: profileUpdateError?.message,
      code: profileUpdateError?.code,
      details: profileUpdateError?.details,
      profileFound: Boolean(updatedProfile),
    });

    redirectToEditUserForm(
      userId,
      "Kullanıcı rolü veya profil bilgileri kaydedilemedi."
    );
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
    console.error("[Auth kullanıcı güncelleme hatası]", {
      userId,
      message: authUpdateError.message,
      status: authUpdateError.status,
    });

    const { data: rolledBackProfile, error: profileRollbackError } =
      await supabaseAdmin
        .from("user_profiles")
        .update({
          full_name: targetProfile.full_name,
          role: targetProfile.role,
          teacher_id: targetProfile.teacher_id,
          guardian_id: targetProfile.guardian_id,
          is_active: targetProfile.is_active,
        })
        .eq("id", userId)
        .select("id")
        .maybeSingle();

    if (profileRollbackError || !rolledBackProfile) {
      console.error("[Kullanıcı profil geri alma hatası]", {
        userId,
        message: profileRollbackError?.message,
        code: profileRollbackError?.code,
        details: profileRollbackError?.details,
        profileFound: Boolean(rolledBackProfile),
      });

      redirectToEditUserForm(
        userId,
        "Kullanıcı hesabı güncellenemedi ve profil değişiklikleri otomatik olarak geri alınamadı. Yöneticiye haber verin."
      );
    }

    redirectToEditUserForm(
      userId,
      "Kullanıcı hesabı güncellenemedi. Profil değişiklikleri geri alındı; lütfen tekrar deneyin."
    );
  }

  const changes: string[] = [];

  if (targetProfile.full_name !== fullName) {
    changes.push("ad bilgisi güncellendi");
  }

  if (targetProfile.role !== role) {
    changes.push(
      `rol değişti (${roleLabel(targetProfile.role)} → ${roleLabel(role)})`
    );
  }

  if (targetProfile.is_active !== isActive) {
    changes.push(isActive ? "hesap aktifleştirildi" : "hesap pasife alındı");
  }

  if (targetProfile.teacher_id !== newTeacherId) {
    changes.push("öğretmen bağlantısı değiştirildi");
  }

  if (targetProfile.guardian_id !== newGuardianId) {
    changes.push("veli bağlantısı değiştirildi");
  }

  if (newPassword) {
    changes.push("şifre yenilendi");
  }

  if (changes.length > 0) {
    await createAuditLog({
      actorUserId: currentUser.id,
      action: "user_updated",
      entityType: "user",
      entityId: userId,
      summary: `Kullanıcı güncellendi: ${fullName} · ${changes.join(", ")}.`,
      metadata: {
        previous: {
          full_name: targetProfile.full_name,
          role: targetProfile.role,
          teacher_id: targetProfile.teacher_id,
          guardian_id: targetProfile.guardian_id,
          is_active: targetProfile.is_active,
        },
        current: {
          full_name: fullName,
          role,
          teacher_id: newTeacherId,
          guardian_id: newGuardianId,
          is_active: isActive,
        },
        password_changed: Boolean(newPassword),
      },
    });
  }

  revalidatePath("/");
  revalidatePath("/kullanicilar");
  revalidatePath(`/kullanicilar/${userId}/duzenle`);
  revalidatePath("/islem-gecmisi");

  redirect(`/kullanicilar/${userId}/duzenle?success=1`);
}