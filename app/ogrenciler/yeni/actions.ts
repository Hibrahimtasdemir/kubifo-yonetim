"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

function redirectToFormWithError(message: string): never {
  redirect(`/ogrenciler/yeni?error=${encodeURIComponent(message)}`);
}

export async function createStudentRegistration(formData: FormData) {
  await requireAnyRole("admin");

  const studentFirstName = getTextValue(formData, "studentFirstName");
  const studentLastName = getTextValue(formData, "studentLastName");
  const birthDate = getTextValue(formData, "birthDate");
  const studentNotes = getTextValue(formData, "studentNotes");

  const guardianFirstName = getTextValue(formData, "guardianFirstName");
  const guardianLastName = getTextValue(formData, "guardianLastName");
  const guardianPhone = getTextValue(formData, "guardianPhone");
  const guardianEmail = getTextValue(formData, "guardianEmail");

  const courseId = getTextValue(formData, "courseId");
  const classId = getTextValue(formData, "classId");
  const monthlyFeeText = getTextValue(formData, "monthlyFee");
  const monthlyFee = Number(monthlyFeeText.replace(",", "."));

  if (
    !studentFirstName ||
    !studentLastName ||
    !guardianFirstName ||
    !guardianLastName ||
    !guardianPhone ||
!courseId ||
!classId ||
!monthlyFeeText ||
    Number.isNaN(monthlyFee) ||
    monthlyFee < 0
  ) {
    redirectToFormWithError(
      "Lütfen tüm zorunlu alanları doğru şekilde doldurun."
    );
  }

  const { error } = await supabaseAdmin.rpc(
    "create_student_registration",
    {
      p_student_first_name: studentFirstName,
      p_student_last_name: studentLastName,
      p_birth_date: birthDate || null,
      p_student_notes: studentNotes || null,
      p_guardian_first_name: guardianFirstName,
      p_guardian_last_name: guardianLastName,
      p_guardian_phone: guardianPhone,
      p_guardian_email: guardianEmail || null,
      p_course_id: courseId,
      p_class_id: classId,
      p_monthly_fee: monthlyFee,
    }
  );

 if (error) {
  console.error("Öğrenci kaydı sırasında hata oluştu:", {
    code: error.code,
    message: error.message,
    details: error.details,
    hint: error.hint,
  });

  redirectToFormWithError(
    `Kayıt oluşturulamadı: ${error.message}`
  );
}

revalidatePath("/ogrenciler");
revalidatePath("/");

redirect("/ogrenciler?success=1");
}