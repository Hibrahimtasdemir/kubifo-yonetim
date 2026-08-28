import "server-only";

import { redirect } from "next/navigation";
import { getKubifoOwnerEmail } from "@/lib/env/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  hasAnyPermission,
  hasPermission,
  isAppUserRole,
  type AppPermission,
  type AppUserRole,
} from "@/lib/permissions";

export { APP_USER_ROLES, hasPermission } from "@/lib/permissions";
export type {
  AppPermission,
  AppUserRole,
} from "@/lib/permissions";

export type AppUser = {
  id: string;
  email: string;
  fullName: string;
  role: AppUserRole;
  teacherId: string | null;
  guardianId: string | null;
  isActive: boolean;
};

type UserProfileRow = {
  id: string;
  full_name: string;
  role: string;
  teacher_id: string | null;
  guardian_id: string | null;
  is_active: boolean;
};

export function roleLabel(role: AppUserRole) {
  const labels: Record<AppUserRole, string> = {
    admin: "Yönetici",
    finance: "Kasa Sorumlusu",
    teacher: "Öğretmen",
    guardian: "Veli",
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
    .select("id, full_name, role, teacher_id, guardian_id, is_active")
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
      getKubifoOwnerEmail();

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
          .select("id, full_name, role, teacher_id, guardian_id, is_active")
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
        guardianId: null,
        isActive: true,
      };
    }

    return {
      id: userId,
      email,
      fullName: "",
      role: "pending",
      teacherId: null,
      guardianId: null,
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
    guardianId: profile.guardian_id,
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

export async function requirePermission(permission: AppPermission) {
  const user = await requireActiveAppUser();

  if (!hasPermission(user.role, permission)) {
    redirect("/yetkisiz");
  }

  return user;
}

export async function requireAnyPermission(
  ...permissions: AppPermission[]
) {
  const user = await requireActiveAppUser();

  if (!hasAnyPermission(user.role, permissions)) {
    redirect("/yetkisiz");
  }

  return user;
}

export async function getTeacherAssignedClassIds(
  user: AppUser
): Promise<string[]> {
  if (
    !user.teacherId ||
    !hasAnyPermission(user.role, [
      "education.students.viewAssigned",
      "education.classes.viewAssigned",
      "education.curriculum.manageAssigned",
      "education.lessonPreparations.manageAssigned",
      "education.studentProgress.viewAssigned",
      "education.studentProgress.manageAssigned",
      "education.quranTracking.viewAssigned",
      "education.quranTracking.manageAssigned",
      "education.attendance.manageAssigned",
      "education.campaigns.viewAssigned",
      "education.campaigns.manageAssigned",
      "education.campaigns.trackAssigned",
      "education.calendar.viewAssigned",
      "education.calendar.manageAssigned",
    ])
  ) {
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

  if (hasPermission(user.role, "education.classes.viewAll")) {
    return user;
  }

  if (hasPermission(user.role, "education.classes.viewAssigned")) {
    return requireTeacherClassAssignment(user, classId);
  }

  redirect("/yetkisiz");
}

export async function requireClassCurriculumAccess(classId: string) {
  const user = await requireActiveAppUser();

  if (hasPermission(user.role, "education.curriculum.manageAll")) {
    return user;
  }

  // Sorumlu / TDB öğretmeni ve Kur’an öğretmeni aynı sınıfın
  // müfredatını birlikte takip eder. Aktif sınıf ataması bulunan
  // her öğretmen müfredatı görüntüleyebilir ve ilerlemeyi güncelleyebilir.
  if (
    hasPermission(user.role, "education.curriculum.manageAssigned")
  ) {
    return requireTeacherClassAssignment(user, classId);
  }

  redirect("/yetkisiz");
}

export async function requireClassLessonPreparationAccess(classId: string) {
  const user = await requireActiveAppUser();

  if (
    hasPermission(user.role, "education.lessonPreparations.manageAll")
  ) {
    return user;
  }

  if (
    hasPermission(user.role, "education.lessonPreparations.manageAssigned")
  ) {
    return requireTeacherClassAssignment(user, classId);
  }

  redirect("/yetkisiz");
}

type StudentActiveEnrollmentClassRow = {
  class_id: string | null;
};

async function requireTeacherStudentAssignment(
  user: AppUser,
  studentId: string
) {
  const { data, error } = await supabaseAdmin
    .from("enrollments")
    .select("class_id")
    .eq("student_id", studentId)
    .eq("is_active", true)
    .not("class_id", "is", null);

  if (error) {
    console.error("[Öğrenci aktif sınıf erişimi kontrol edilemedi]", {
      studentId,
      message: error.message,
      code: error.code,
    });

    redirect("/yetkisiz");
  }

  const enrollmentClassIds = Array.from(
    new Set(
      ((data ?? []) as StudentActiveEnrollmentClassRow[])
        .map((enrollment) => enrollment.class_id)
        .filter((classId): classId is string => Boolean(classId))
    )
  );

  if (enrollmentClassIds.length === 0) {
    redirect("/yetkisiz");
  }

  const assignedClassIds =
    await getTeacherAssignedClassIds(user);

  const hasAssignedEnrollment =
    enrollmentClassIds.some((classId) =>
      assignedClassIds.includes(classId)
    );

  if (!hasAssignedEnrollment) {
    redirect("/yetkisiz");
  }

  return user;
}

export async function requireStudentLearningProgressViewAccess(
  studentId: string
) {
  const user = await requireActiveAppUser();

  if (
    hasAnyPermission(user.role, [
      "education.studentProgress.viewAll",
      "education.studentProgress.manageAll",
    ])
  ) {
    return user;
  }

  if (
    hasAnyPermission(user.role, [
      "education.studentProgress.viewAssigned",
      "education.studentProgress.manageAssigned",
    ])
  ) {
    return requireTeacherStudentAssignment(user, studentId);
  }

  redirect("/yetkisiz");
}

export async function requireStudentLearningProgressManageAccess(
  studentId: string
) {
  const user = await requireActiveAppUser();

  if (hasPermission(user.role, "education.studentProgress.manageAll")) {
    return user;
  }

  if (
    hasPermission(user.role, "education.studentProgress.manageAssigned")
  ) {
    return requireTeacherStudentAssignment(user, studentId);
  }

  redirect("/yetkisiz");
}

export async function requireClassLearningProgressViewAccess(
  classId: string
) {
  const user = await requireActiveAppUser();

  if (
    hasAnyPermission(user.role, [
      "education.studentProgress.viewAll",
      "education.studentProgress.manageAll",
    ])
  ) {
    return user;
  }

  if (
    hasAnyPermission(user.role, [
      "education.studentProgress.viewAssigned",
      "education.studentProgress.manageAssigned",
    ])
  ) {
    return requireTeacherClassAssignment(user, classId);
  }

  redirect("/yetkisiz");
}

export async function requireClassLearningProgressManageAccess(
  classId: string
) {
  const user = await requireActiveAppUser();

  if (hasPermission(user.role, "education.studentProgress.manageAll")) {
    return user;
  }

  if (
    hasPermission(user.role, "education.studentProgress.manageAssigned")
  ) {
    return requireTeacherClassAssignment(user, classId);
  }

  redirect("/yetkisiz");
}

export async function requireStudentEducationOverviewAccess(
  studentId: string
) {
  const user = await requireActiveAppUser();

  const canViewAllLearningProgress = hasAnyPermission(user.role, [
    "education.studentProgress.viewAll",
    "education.studentProgress.manageAll",
  ]);
  const canViewAllQuranTracking = hasAnyPermission(user.role, [
    "education.quranTracking.viewAll",
    "education.quranTracking.manageAll",
  ]);

  if (canViewAllLearningProgress && canViewAllQuranTracking) {
    return user;
  }

  const canViewAssignedLearningProgress = hasAnyPermission(user.role, [
    "education.studentProgress.viewAssigned",
    "education.studentProgress.manageAssigned",
  ]);
  const canViewAssignedQuranTracking = hasAnyPermission(user.role, [
    "education.quranTracking.viewAssigned",
    "education.quranTracking.manageAssigned",
  ]);

  if (
    canViewAssignedLearningProgress &&
    canViewAssignedQuranTracking
  ) {
    return requireTeacherStudentAssignment(user, studentId);
  }

  redirect("/yetkisiz");
}

export async function requireStudentQuranTrackingViewAccess(
  studentId: string
) {
  const user = await requireActiveAppUser();

  if (
    hasAnyPermission(user.role, [
      "education.quranTracking.viewAll",
      "education.quranTracking.manageAll",
    ])
  ) {
    return user;
  }

  if (
    hasAnyPermission(user.role, [
      "education.quranTracking.viewAssigned",
      "education.quranTracking.manageAssigned",
    ])
  ) {
    return requireTeacherStudentAssignment(user, studentId);
  }

  redirect("/yetkisiz");
}

export async function requireStudentQuranTrackingManageAccess(
  studentId: string
) {
  const user = await requireActiveAppUser();

  if (hasPermission(user.role, "education.quranTracking.manageAll")) {
    return user;
  }

  if (
    hasPermission(user.role, "education.quranTracking.manageAssigned")
  ) {
    return requireTeacherStudentAssignment(user, studentId);
  }

  redirect("/yetkisiz");
}

export async function requireClassQuranTrackingViewAccess(
  classId: string
) {
  const user = await requireActiveAppUser();

  if (
    hasAnyPermission(user.role, [
      "education.quranTracking.viewAll",
      "education.quranTracking.manageAll",
    ])
  ) {
    return user;
  }

  if (
    hasAnyPermission(user.role, [
      "education.quranTracking.viewAssigned",
      "education.quranTracking.manageAssigned",
    ])
  ) {
    return requireTeacherClassAssignment(user, classId);
  }

  redirect("/yetkisiz");
}

export async function requireClassQuranTrackingManageAccess(
  classId: string
) {
  const user = await requireActiveAppUser();

  if (hasPermission(user.role, "education.quranTracking.manageAll")) {
    return user;
  }

  if (
    hasPermission(user.role, "education.quranTracking.manageAssigned")
  ) {
    return requireTeacherClassAssignment(user, classId);
  }

  redirect("/yetkisiz");
}

export async function requireClassAttendanceAccess(classId: string) {
  const user = await requireActiveAppUser();

  if (hasPermission(user.role, "education.attendance.manageAll")) {
    return user;
  }

  if (
    hasPermission(user.role, "education.attendance.manageAssigned")
  ) {
    return requireTeacherClassAssignment(user, classId);
  }

  redirect("/yetkisiz");
}

export async function requireFacilityBookingManagementAccess(
  bookingId: string
) {
  const user = await requireActiveAppUser();

  if (hasPermission(user.role, "venue.bookings.manageAll")) {
    return {
      user,
      canManageAll: true as const,
    };
  }

  if (!hasPermission(user.role, "venue.bookings.manageOwn")) {
    redirect("/yetkisiz");
  }

  const { data, error } = await supabaseAdmin
    .from("facility_bookings")
    .select("id, created_by_user_id")
    .eq("id", bookingId)
    .maybeSingle();

  if (error) {
    console.error("[Rezervasyon sahiplik kontrolü yapılamadı]", {
      bookingId,
      message: error.message,
      code: error.code,
    });

    redirect("/yetkisiz");
  }

  if (!data || data.created_by_user_id !== user.id) {
    redirect("/yetkisiz");
  }

  return {
    user,
    canManageAll: false as const,
  };
}