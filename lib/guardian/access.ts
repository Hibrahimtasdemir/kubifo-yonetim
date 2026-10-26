import "server-only";

import { redirect } from "next/navigation";
import type { AppUser } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

type StudentGuardianRow = {
  student_id: string;
};

type ActiveStudentRow = {
  id: string;
};

type EnrollmentRow = {
  student_id: string;
  class_id: string | null;
};

function requireGuardianLink(user: AppUser) {
  if (!user.roles.includes("guardian") || !user.guardianId) {
    redirect("/yetkisiz");
  }

  return user.guardianId;
}

export async function getGuardianStudentIds(
  user: AppUser,
): Promise<string[]> {
  const guardianId = requireGuardianLink(user);

  const {
    data: guardianLinks,
    error: guardianLinksError,
  } = await supabaseAdmin
    .from("student_guardians")
    .select("student_id")
    .eq("guardian_id", guardianId);

  if (guardianLinksError) {
    console.error("[Veli öğrenci bağlantıları alınamadı]", {
      guardianId,
      message: guardianLinksError.message,
      code: guardianLinksError.code,
    });

    redirect("/yetkisiz");
  }

  const linkedStudentIds = Array.from(
    new Set(
      ((guardianLinks ?? []) as StudentGuardianRow[]).map(
        (row) => row.student_id,
      ),
    ),
  );

  if (linkedStudentIds.length === 0) {
    return [];
  }

  const {
    data: activeStudents,
    error: activeStudentsError,
  } = await supabaseAdmin
    .from("students")
    .select("id")
    .in("id", linkedStudentIds)
    .eq("is_active", true);

  if (activeStudentsError) {
    console.error("[Veli aktif öğrenci bağlantıları alınamadı]", {
      guardianId,
      message: activeStudentsError.message,
      code: activeStudentsError.code,
    });

    redirect("/yetkisiz");
  }

  return Array.from(
    new Set(
      ((activeStudents ?? []) as ActiveStudentRow[]).map(
        (student) => student.id,
      ),
    ),
  );
}

export async function getGuardianActiveClassIds(
  user: AppUser,
): Promise<string[]> {
  const studentIds = await getGuardianStudentIds(user);

  if (studentIds.length === 0) {
    return [];
  }

  const { data, error } = await supabaseAdmin
    .from("enrollments")
    .select("student_id, class_id")
    .in("student_id", studentIds)
    .eq("is_active", true);

  if (error) {
    console.error("[Veli aktif sınıf bağlantıları alınamadı]", {
      guardianId: user.guardianId,
      message: error.message,
      code: error.code,
    });

    redirect("/yetkisiz");
  }

  return Array.from(
    new Set(
      ((data ?? []) as EnrollmentRow[])
        .map((row) => row.class_id)
        .filter((classId): classId is string => Boolean(classId)),
    ),
  );
}

export async function guardianOwnsStudent(
  user: AppUser,
  studentId: string,
) {
  const studentIds = await getGuardianStudentIds(user);

  return studentIds.includes(studentId);
}