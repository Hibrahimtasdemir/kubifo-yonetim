import "server-only";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const APP_USER_ROLES = [
  "admin",
  "finance",
  "teacher",
  "pending",
] as const;

export type AppUserRole = (typeof APP_USER_ROLES)[number];

export type AppUser = {
  id: string;
  email: string;
  fullName: string;
  role: AppUserRole;
  teacherId: string | null;
  isActive: boolean;
};

type UserProfileRow = {
  id: string;
  full_name: string;
  role: string;
  teacher_id: string | null;
  is_active: boolean;
};

function isAppUserRole(value: string): value is AppUserRole {
  return APP_USER_ROLES.includes(value as AppUserRole);
}

export function roleLabel(role: AppUserRole) {
  const labels: Record<AppUserRole, string> = {
    admin: "Yönetici",
    finance: "Kasa Sorumlusu",
    teacher: "Öğretmen",
    pending: "Yetki Bekliyor",
  };

  return labels[role];
}

export async function getCurrentAppUser(): Promise<AppUser | null> {
  const supabase = await createClient();

  const { data, error: claimsError } = await supabase.auth.getClaims();

  const claims = data?.claims as Record<string, unknown> | undefined;

  const userId = typeof claims?.sub === "string" ? claims.sub : null;
  const email = typeof claims?.email === "string" ? claims.email : "";

  if (claimsError || !userId) {
    return null;
  }

  const { data: profileData, error: profileError } = await supabaseAdmin
    .from("user_profiles")
    .select("id, full_name, role, teacher_id, is_active")
    .eq("id", userId)
    .maybeSingle();

  if (profileError) {
    console.error("[Kullanıcı profili alınamadı]", {
      message: profileError.message,
      code: profileError.code,
    });

    return null;
  }

  if (!profileData) {
    const ownerEmail =
      process.env.KUBIFO_OWNER_EMAIL?.trim().toLowerCase() ?? "";

    const normalizedEmail = email.trim().toLowerCase();

    if (ownerEmail && normalizedEmail === ownerEmail) {
      const fallbackFullName =
        typeof claims?.user_metadata === "object" &&
        claims.user_metadata !== null &&
        "full_name" in claims.user_metadata &&
        typeof claims.user_metadata.full_name === "string"
          ? claims.user_metadata.full_name.trim()
          : email.split("@")[0];

      const { data: restoredProfile, error: restoreError } =
        await supabaseAdmin
          .from("user_profiles")
          .upsert(
            {
              id: userId,
              full_name: fallbackFullName,
              role: "admin",
              teacher_id: null,
              is_active: true,
            },
            {
              onConflict: "id",
            }
          )
          .select("id, full_name, role, teacher_id, is_active")
          .single();

      if (restoreError || !restoredProfile) {
        console.error("[Ana yönetici profili geri yüklenemedi]", {
          message: restoreError?.message,
          code: restoreError?.code,
          details: restoreError?.details,
          hint: restoreError?.hint,
        });

        return null;
      }

      return {
        id: restoredProfile.id,
        email,
        fullName: restoredProfile.full_name,
        role: "admin",
        teacherId: null,
        isActive: true,
      };
    }

    return {
      id: userId,
      email,
      fullName: "",
      role: "pending",
      teacherId: null,
      isActive: false,
    };
  }

  const profile = profileData as UserProfileRow;

  return {
    id: profile.id,
    email,
    fullName: profile.full_name,
    role: isAppUserRole(profile.role) ? profile.role : "pending",
    teacherId: profile.teacher_id,
    isActive: profile.is_active,
  };
}

export async function requireActiveAppUser() {
  const user = await getCurrentAppUser();

  if (!user) {
    redirect("/giris");
  }

  if (!user.isActive || user.role === "pending") {
    redirect("/beklemede");
  }

  return user;
}

export async function requireAnyRole(...allowedRoles: AppUserRole[]) {
  const user = await requireActiveAppUser();

  if (!allowedRoles.includes(user.role)) {
    redirect("/yetkisiz");
  }

  return user;
}

export async function getTeacherAssignedClassIds(
  user: AppUser
): Promise<string[]> {
  if (user.role !== "teacher" || !user.teacherId) {
    redirect("/yetkisiz");
  }

  const { data, error } = await supabaseAdmin
    .from("class_teacher_assignments")
    .select("class_id")
    .eq("teacher_id", user.teacherId)
    .eq("is_active", true);

  if (error) {
    console.error("[Öğretmen sınıf atamaları alınamadı]", {
      message: error.message,
      code: error.code,
    });

    redirect("/yetkisiz");
  }

  return Array.from(
    new Set((data ?? []).map((assignment) => assignment.class_id))
  );
}

async function requireTeacherClassAssignment(
  user: AppUser,
  classId: string
) {
  const assignedClassIds = await getTeacherAssignedClassIds(user);

  if (!assignedClassIds.includes(classId)) {
    redirect("/yetkisiz");
  }

  return user;
}

export async function requireClassViewAccess(classId: string) {
  const user = await requireActiveAppUser();

  if (user.role === "admin" || user.role === "finance") {
    return user;
  }

  return requireTeacherClassAssignment(user, classId);
}

export async function requireClassCurriculumAccess(classId: string) {
  const user = await requireActiveAppUser();

  if (user.role === "admin") {
    return user;
  }

  // Sorumlu / TDB öğretmeni ve Kur’an öğretmeni aynı sınıfın
  // müfredatını birlikte takip eder. Aktif sınıf ataması bulunan
  // her öğretmen müfredatı görüntüleyebilir ve ilerlemeyi güncelleyebilir.
  return requireTeacherClassAssignment(user, classId);
}

export async function requireClassAttendanceAccess(classId: string) {
  const user = await requireActiveAppUser();

  if (user.role === "admin") {
    return user;
  }

  return requireTeacherClassAssignment(user, classId);
}