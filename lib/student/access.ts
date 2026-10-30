import "server-only";

import { redirect } from "next/navigation";
import { requireAnyRole, type AppUser } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** A student role alone never provides access to a student record. */
export async function getStudentIdForAccount(user: AppUser): Promise<string | null> {
  if (!user.isActive || !user.roles.includes("student")) return null;

  const { data, error } = await supabaseAdmin
    .from("student_accounts")
    .select("student_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("[Öğrenci hesap bağlantısı sorgulanamadı]", {
      userId: user.id,
      code: error.code,
    });
    return null;
  }

  return data?.student_id ?? null;
}

/** Guard for future student pages; must run before fetching any child data. */
export async function requireOwnStudentRecord(studentId: string) {
  const user = await requireAnyRole("student");
  const ownStudentId = await getStudentIdForAccount(user);
  if (!ownStudentId || ownStudentId !== studentId) redirect("/yetkisiz");
  return user;
}

export async function requireStudentAccount() {
  const user = await requireAnyRole("student");
  const studentId = await getStudentIdForAccount(user);
  if (!studentId) redirect("/yetkisiz");
  return { user, studentId };
}
