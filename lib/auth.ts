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

async function requireTeacherClassAssignment(
  user: AppUser,
  classId: string
) {
  if (user.role !== "teacher" || !user.teacherId) {
    redirect("/yetkisiz");
  }

  const { data, error } = await supabaseAdmin
    .from("class_teacher_assignments")
    .select("class_id")
    .eq("class_id", classId)
    .eq("teacher_id", user.teacherId)
    .eq("is_active", true)
    .maybeSingle();

  if (error || !data) {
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

export async function requireClassAttendanceAccess(classId: string) {
  const user = await requireActiveAppUser();

  if (user.role === "admin") {
    return user;
  }

  return requireTeacherClassAssignment(user, classId);
}