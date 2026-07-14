"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T12:00:00`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function redirectToEditFormWithError(
  studentId: string,
  message: string
): never {
  redirect(
    `/ogrenciler/${studentId}/duzenle?error=${encodeURIComponent(message)}`
  );
}

export async function updateStudentRegistration(formData: FormData) {
  await requireAnyRole("admin");

  const studentId = getTextValue(formData, "studentId");
  const guardianId = getTextValue(formData, "guardianId");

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
  const enrollmentStartDate = getTextValue(
    formData,
    "enrollmentStartDate"
  );

  const monthlyFeeText = getTextValue(formData, "monthlyFee");
  const monthlyFee = Number(monthlyFeeText.replace(",", "."));

  if (
    !studentId ||
    !guardianId ||
    !studentFirstName ||
    !studentLastName ||
    !guardianFirstName ||
    !guardianLastName ||
    !guardianPhone ||
    !courseId ||
    !classId ||
    !monthlyFeeText ||
    !enrollmentStartDate ||
    !isValidDate(enrollmentStartDate) ||
    !Number.isFinite(monthlyFee) ||
    monthlyFee < 0
  ) {
    redirectToEditFormWithError(
      studentId,
      "Lütfen tüm zorunlu alanları doğru şekilde doldurun."
    );
  }

  const { error } = await supabaseAdmin.rpc(
    "update_or_create_student_registration",
    {
      p_student_id: studentId,
      p_guardian_id: guardianId,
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
      p_enrollment_start_date: enrollmentStartDate,
    }
  );

  if (error) {
    console.error("Öğrenci güncellenirken hata oluştu:", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });

    redirectToEditFormWithError(
      studentId,
      `Kayıt güncellenemedi: ${error.message}`
    );
  }

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/ogrenciler");
  revalidatePath(`/ogrenciler/${studentId}`);
  revalidatePath(`/ogrenciler/${studentId}/duzenle`);
  revalidatePath("/siniflar");
  revalidatePath("/finans-raporlari");

  redirect(`/ogrenciler/${studentId}?success=student-updated`);
}