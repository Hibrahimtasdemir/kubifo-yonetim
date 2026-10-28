"use server";

import { readRoleSelection, persistManagedRoles, isManageableRole, type ManageableRole } from "@/lib/managed-user-roles";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { getKubifoOwnerEmail } from "@/lib/env/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";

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

function redirectToEditUserForm(userId: string, message: string): never {
  redirect(
    `/kullanicilar/${userId}/duzenle?error=${encodeURIComponent(message)}`
  );
}

export async function updateManagedUser(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const userId = getTextValue(formData, "userId");
  const fullName = getTextValue(formData, "fullName");
  let selection: ReturnType<typeof readRoleSelection>;
  try { selection = readRoleSelection(formData); } catch (error) { redirectToEditUserForm(userId, (error as Error).message); }
  const newPassword = getTextValue(formData, "newPassword");
  const isActive = formData.get("isActive") === "on";

  if (!userId || !fullName) {
    redirectToEditUserForm(
      userId,
      "Lütfen tüm zorunlu alanları doğru şekilde doldurun."
    );
  }

  const role = selection.primary;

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

    if (!selection.roles.includes("admin")) {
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
    ownerEmail && (!isActive || !selection.roles.includes("admin") || newPassword)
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

    if (targetIsOwner && (!isActive || !selection.roles.includes("admin"))) {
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

  const { data: oldRolesData, error: oldRolesError } = await supabaseAdmin
    .from("user_roles").select("role").eq("user_id", userId);
  if (oldRolesError) redirectToEditUserForm(userId, "Eski rol bilgileri okunamadı.");
  const oldRoles = (oldRolesData ?? []).map((row) => row.role).filter(isManageableRole);
  const oldSelection = {
    roles: oldRoles.length ? oldRoles : [targetProfile.role],
    primary: targetProfile.role,
    teacherId: targetProfile.teacher_id,
    guardianId: targetProfile.guardian_id,
    studentId: null,
  } as ReturnType<typeof readRoleSelection>;
  const { data: oldStudentLink, error: oldStudentError } = await supabaseAdmin
    .from("student_accounts").select("student_id").eq("user_id", userId).maybeSingle();
  if (oldStudentError) redirectToEditUserForm(userId, "Eski öğrenci bağlantısı okunamadı.");
  oldSelection.studentId = oldStudentLink?.student_id ?? null;
  try {
    await persistManagedRoles(userId, fullName, selection, isActive);
  } catch (error) { redirectToEditUserForm(userId, (error as Error).message); }
  const newTeacherId = selection.teacherId;
  const newGuardianId = selection.guardianId;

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

    try {
      await persistManagedRoles(userId, targetProfile.full_name ?? "", oldSelection, targetProfile.is_active);
    } catch (rollbackError) {
      console.error("[Profil ve roller geri alınamadı]", rollbackError);
      redirectToEditUserForm(userId, "Auth güncellemesi başarısız ve eski roller geri alınamadı. Yöneticiye haber verin.");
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
      `ana rol değişti (${targetProfile.role} → ${role})`
    );
  }

  if ([...oldRoles].sort().join() !== [...selection.roles].sort().join()) {
    changes.push("atanan roller değiştirildi");
  }
  if (targetProfile.is_active !== isActive) {
    changes.push(isActive ? "hesap aktifleştirildi" : "hesap pasife alındı");
  }

  if (targetProfile.teacher_id !== newTeacherId) {
    changes.push("öğretmen bağlantısı değiştirildi");
  }

  if (oldSelection.studentId !== selection.studentId) {
    changes.push("öğrenci bağlantısı değiştirildi");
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
          roles: oldRoles,
          teacher_id: targetProfile.teacher_id,
          guardian_id: targetProfile.guardian_id,
          student_id: oldSelection.studentId,
          is_active: targetProfile.is_active,
        },
        current: {
          full_name: fullName,
          role,
          roles: selection.roles,
          teacher_id: newTeacherId,
          guardian_id: newGuardianId,
          student_id: selection.studentId,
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