"use server";

import { readRoleSelection, persistManagedRoles } from "@/lib/managed-user-roles";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

function redirectToNewUserForm(message: string): never {
  redirect(`/kullanicilar/yeni?error=${encodeURIComponent(message)}`);
}

export async function createManagedUser(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const fullName = getTextValue(formData, "fullName");
  const email = getTextValue(formData, "email").toLowerCase();
  const password = getTextValue(formData, "password");
  let selection: ReturnType<typeof readRoleSelection>;
  try { selection = readRoleSelection(formData); } catch (error) { redirectToNewUserForm((error as Error).message); }
  const isActive = formData.get("isActive") === "on";

  if (!fullName || !email || !password) {
    redirectToNewUserForm("Lütfen tüm zorunlu alanları doldurun.");
  }

  if (!email.includes("@")) {
    redirectToNewUserForm("Geçerli bir e-posta adresi girin.");
  }

  if (password.length < 8) {
    redirectToNewUserForm("İlk şifre en az 8 karakter olmalı.");
  }

  const role = selection.primary;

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

  try {
    await persistManagedRoles(userId, fullName, selection, isActive);
  } catch (error) {
    const { error: cleanupError } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (cleanupError) {
      console.error("[Oluşturulan kullanıcı temizlenemedi]", cleanupError);
      redirectToNewUserForm("Rol kaydı başarısız oldu ve kullanıcı temizlenemedi. Yöneticiye haber verin.");
    }
    redirectToNewUserForm((error as Error).message);
  }

  try {
    await createAuditLog({
      actorUserId: currentUser.id,
      action: "user_created",
      entityType: "user",
      entityId: userId,
      summary: `Yeni kullanıcı oluşturuldu: ${fullName} · ${selection.roles.join(", ")}.`,
      metadata: {
        role,
        roles: selection.roles,
        teacher_id: selection.teacherId,
        guardian_id: selection.guardianId,
        student_id: selection.studentId,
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