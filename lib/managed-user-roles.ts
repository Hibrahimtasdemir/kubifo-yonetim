import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const manageableRoles = ["admin", "finance", "teacher", "guardian", "student"] as const;
export type ManageableRole = (typeof manageableRoles)[number];
export const isManageableRole = (s: string): s is ManageableRole =>
  manageableRoles.includes(s as ManageableRole);
export function readRoleSelection(form: FormData) {
  const raw = form.getAll("roles");
  if (raw.some((v) => typeof v !== "string" || !isManageableRole(v)))
    throw new Error("Geçersiz rol gönderildi.");
  const roles = [...new Set(raw)] as ManageableRole[];
  const primary = form.get("role");
  if (roles.length === 0 || typeof primary !== "string" || !isManageableRole(primary) || !roles.includes(primary))
    throw new Error("En az bir rol seçin ve ana rolü bu roller arasından belirleyin.");
  const teacherId = (form.get("teacherId") ?? "").toString().trim();
  const guardianId = (form.get("guardianId") ?? "").toString().trim();
  const studentId = (form.get("studentId") ?? "").toString().trim();
  if (roles.includes("teacher") && !teacherId) throw new Error("Öğretmen bağlantısı seçilmelidir.");
  if (roles.includes("guardian") && !guardianId) throw new Error("Veli bağlantısı seçilmelidir.");
  if (roles.includes("student") && !studentId) throw new Error("Öğrenci bağlantısı seçilmelidir.");
  return { roles, primary, teacherId: roles.includes("teacher") ? teacherId : null, guardianId: roles.includes("guardian") ? guardianId : null, studentId: roles.includes("student") ? studentId : null };
}
export async function persistManagedRoles(userId: string, fullName: string, roleSelection: ReturnType<typeof readRoleSelection>, isActive: boolean) {
  const { error } = await supabaseAdmin.rpc("save_managed_user_roles_with_student", {
    p_user_id: userId,
    p_full_name: fullName,
    p_primary_role: roleSelection.primary,
    p_roles: roleSelection.roles,
    p_teacher_id: roleSelection.teacherId,
    p_guardian_id: roleSelection.guardianId,
    p_student_id: roleSelection.studentId,
    p_is_active: isActive,
  });
  if (error) { console.error("[Çoklu rol kaydetme hatası]", { userId, code: error.code, message: error.message }); throw new Error("Kullanıcı rolleri kaydedilemedi."); }
}
