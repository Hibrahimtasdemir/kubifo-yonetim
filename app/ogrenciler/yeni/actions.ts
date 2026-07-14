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

function parseAmount(value: string) {
  const cleanedValue = value.replace(/\s/g, "");

  const normalizedValue =
    cleanedValue.includes(",") && cleanedValue.includes(".")
      ? cleanedValue.replace(/\./g, "").replace(",", ".")
      : cleanedValue.replace(",", ".");

  const amount = Number(normalizedValue);

  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T12:00:00Z`);

  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export async function createStudentRegistration(formData: FormData) {
  await requireAnyRole("admin");

  const studentFirstName = getTextValue(formData, "studentFirstName");
  const studentLastName = getTextValue(formData, "studentLastName");
  const birthDate = getTextValue(formData, "birthDate");
  const schoolName = getTextValue(formData, "schoolName");
  const schoolGrade = getTextValue(formData, "schoolGrade");
  const studentNotes = getTextValue(formData, "studentNotes");

  const guardianFirstName = getTextValue(formData, "guardianFirstName");
  const guardianLastName = getTextValue(formData, "guardianLastName");
  const guardianPhone = getTextValue(formData, "guardianPhone");
  const guardianEmail = getTextValue(formData, "guardianEmail");
  const guardianStreetAddress = getTextValue(
    formData,
    "guardianStreetAddress"
  );
  const guardianPostalCode = getTextValue(formData, "guardianPostalCode");
  const guardianCity = getTextValue(formData, "guardianCity");

  const courseId1 = getTextValue(formData, "courseId1");
  const courseId2 = getTextValue(formData, "courseId2");
  const courseId3 = getTextValue(formData, "courseId3");
  const courseId4 = getTextValue(formData, "courseId4");

  const classId = getTextValue(formData, "classId");

  const monthlyFee = parseAmount(getTextValue(formData, "monthlyFee"));

const registrationFeeText = getTextValue(formData, "registrationFee");
const registrationFee = registrationFeeText
  ? parseAmount(registrationFeeText)
  : 0;

const annualMaterialFeeText = getTextValue(
  formData,
  "annualMaterialFee"
);

const annualMaterialFee = annualMaterialFeeText
  ? parseAmount(annualMaterialFeeText)
  : 20;

  const registrationDate = getTextValue(formData, "registrationDate");
  const gdprConsent = formData.get("gdprConsent") === "on";

const missingFields: string[] = [];

if (!studentFirstName) missingFields.push("Öğrenci adı");
if (!studentLastName) missingFields.push("Öğrenci soyadı");
if (!guardianFirstName) missingFields.push("Veli adı");
if (!guardianLastName) missingFields.push("Veli soyadı");
if (!guardianPhone) missingFields.push("Telefon numarası");
if (!guardianStreetAddress) missingFields.push("Adres");
if (!guardianPostalCode) missingFields.push("Posta kodu");
if (!guardianCity) missingFields.push("Şehir");
if (!courseId1) missingFields.push("1. kurs");
if (!classId) missingFields.push("Kubifo sınıfı");
if (monthlyFee === null) missingFields.push("Aylık aidat");
if (registrationFee === null) missingFields.push("Kayıt ücreti");
if (annualMaterialFee === null) missingFields.push("Yıllık materyal ücreti");

if (!registrationDate || !isValidDate(registrationDate)) {
  missingFields.push("Geçerli kayıt tarihi");
}

if (missingFields.length > 0) {
  redirectToFormWithError(
    `Lütfen şu alanları kontrol edin: ${missingFields.join(", ")}.`
  );
}

  if (birthDate && !isValidDate(birthDate)) {
    redirectToFormWithError("Doğum tarihi geçerli değil.");
  }

  if (guardianEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guardianEmail)) {
    redirectToFormWithError("Geçerli bir e-posta adresi girin.");
  }

  if (!gdprConsent) {
    redirectToFormWithError(
      "Kayıt için veri koruma bilgilendirmesini onaylamalısın."
    );
  }

  const selectedCourseIds = [courseId1, courseId2, courseId3, courseId4].filter(
    Boolean
  );

  if (new Set(selectedCourseIds).size !== selectedCourseIds.length) {
    redirectToFormWithError(
      "Aynı kursu birden fazla kez seçemezsin."
    );
  }

  const { data: studentId, error } = await supabaseAdmin.rpc(
    "create_student_registration_v2",
    {
      p_student_first_name: studentFirstName,
      p_student_last_name: studentLastName,
      p_birth_date: birthDate || null,
      p_student_notes: studentNotes || null,

      p_school_name: schoolName || null,
      p_school_grade: schoolGrade || null,

      p_guardian_first_name: guardianFirstName,
      p_guardian_last_name: guardianLastName,
      p_guardian_phone: guardianPhone,
      p_guardian_email: guardianEmail || null,
      p_guardian_street_address: guardianStreetAddress,
      p_guardian_postal_code: guardianPostalCode,
      p_guardian_city: guardianCity,

      p_course_id_1: courseId1,
      p_course_id_2: courseId2 || null,
      p_course_id_3: courseId3 || null,
      p_course_id_4: courseId4 || null,

      p_class_id: classId,
      p_monthly_fee: monthlyFee,
      p_registration_fee: registrationFee,
      p_annual_material_fee: annualMaterialFee,

      p_gdpr_consent: gdprConsent,
      p_registration_date: registrationDate,
    }
  );

  if (error || !studentId) {
    console.error("[Öğrenci kayıt v2 hatası]", {
      code: error?.code,
      message: error?.message,
      details: error?.details,
      hint: error?.hint,
    });

    redirectToFormWithError(
      "Kayıt oluşturulamadı. Bilgileri kontrol edip tekrar deneyin."
    );
  }

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/ogrenciler");
  revalidatePath("/siniflar");

  redirect(`/ogrenciler/${studentId}?success=student-created`);
}