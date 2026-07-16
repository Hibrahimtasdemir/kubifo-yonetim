"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";

const DEFAULT_MONTHLY_FEE = 30;
const DEFAULT_REGISTRATION_FEE = 30;
const DEFAULT_MATERIAL_FEE = 20;

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

function redirectToFormWithError(message: string): never {
  redirect(`/ogrenciler/yeni?error=${encodeURIComponent(message)}`);
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T12:00:00Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

export async function createStudentRegistration(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const studentFirstName = getTextValue(
    formData,
    "studentFirstName"
  );
  const studentLastName = getTextValue(
    formData,
    "studentLastName"
  );
  const birthDate = getTextValue(formData, "birthDate");
  const schoolName = getTextValue(formData, "schoolName");
  const schoolGrade = getTextValue(formData, "schoolGrade");
  const studentNotes = getTextValue(formData, "studentNotes");

  const guardianFirstName = getTextValue(
    formData,
    "guardianFirstName"
  );
  const guardianLastName = getTextValue(
    formData,
    "guardianLastName"
  );
  const guardianPhone = getTextValue(
    formData,
    "guardianPhone"
  );
  const guardianEmail = getTextValue(
    formData,
    "guardianEmail"
  );
  const guardianStreetAddress = getTextValue(
    formData,
    "guardianStreetAddress"
  );
  const guardianPostalCode = getTextValue(
    formData,
    "guardianPostalCode"
  );
  const guardianCity = getTextValue(
    formData,
    "guardianCity"
  );

  const classId = getTextValue(formData, "classId");
  const registrationDate = getTextValue(
    formData,
    "registrationDate"
  );

  const gdprConsent =
    formData.get("gdprConsent") === "on";

  const missingFields: string[] = [];

  if (!studentFirstName) {
    missingFields.push("Öğrenci adı");
  }

  if (!studentLastName) {
    missingFields.push("Öğrenci soyadı");
  }

  if (!guardianFirstName) {
    missingFields.push("Veli adı");
  }

  if (!guardianLastName) {
    missingFields.push("Veli soyadı");
  }

  if (!guardianPhone) {
    missingFields.push("Telefon numarası");
  }

  if (!guardianStreetAddress) {
    missingFields.push("Adres");
  }

  if (!guardianPostalCode) {
    missingFields.push("Posta kodu");
  }

  if (!guardianCity) {
    missingFields.push("Şehir");
  }

  if (!classId) {
    missingFields.push("Kubifo sınıfı");
  }

  if (
    !registrationDate ||
    !isValidDate(registrationDate)
  ) {
    missingFields.push("Geçerli kayıt tarihi");
  }

  if (missingFields.length > 0) {
    redirectToFormWithError(
      `Lütfen şu alanları kontrol edin: ${missingFields.join(", ")}.`
    );
  }

  if (birthDate && !isValidDate(birthDate)) {
    redirectToFormWithError(
      "Doğum tarihi geçerli değil."
    );
  }

  if (
    guardianEmail &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
      guardianEmail
    )
  ) {
    redirectToFormWithError(
      "Geçerli bir e-posta adresi girin."
    );
  }

  if (!gdprConsent) {
    redirectToFormWithError(
      "Kayıt için veri koruma bilgilendirmesini onaylamalısın."
    );
  }

  const [programResponse, classResponse] =
    await Promise.all([
      supabaseAdmin
        .from("courses")
        .select("id, name")
        .eq("is_active", true)
        .limit(2),

      supabaseAdmin
        .from("classes")
        .select("id, name")
        .eq("id", classId)
        .eq("is_active", true)
        .maybeSingle(),
    ]);

  if (programResponse.error) {
    console.error(
      "[Aktif eğitim programı alınamadı]",
      {
        code: programResponse.error.code,
        message: programResponse.error.message,
        details: programResponse.error.details,
        hint: programResponse.error.hint,
      }
    );

    redirectToFormWithError(
      "Eğitim programı alınamadı. Lütfen tekrar deneyin."
    );
  }

  const activePrograms = programResponse.data ?? [];

  if (activePrograms.length === 0) {
    redirectToFormWithError(
      "Aktif eğitim programı bulunamadı."
    );
  }

  if (activePrograms.length > 1) {
    redirectToFormWithError(
      "Birden fazla aktif eğitim programı bulundu. Sistem ayarlarını kontrol edin."
    );
  }

  if (
    classResponse.error ||
    !classResponse.data
  ) {
    console.error("[Seçilen sınıf bulunamadı]", {
      code: classResponse.error?.code,
      message: classResponse.error?.message,
      details: classResponse.error?.details,
      hint: classResponse.error?.hint,
    });

    redirectToFormWithError(
      "Seçilen sınıf bulunamadı veya aktif değil."
    );
  }

  const activeProgram = activePrograms[0];

  const { data: studentId, error } =
    await supabaseAdmin.rpc(
      "create_student_registration_v2",
      {
        p_student_first_name:
          studentFirstName,
        p_student_last_name:
          studentLastName,
        p_birth_date: birthDate || null,
        p_student_notes:
          studentNotes || null,

        p_school_name:
          schoolName || null,
        p_school_grade:
          schoolGrade || null,

        p_guardian_first_name:
          guardianFirstName,
        p_guardian_last_name:
          guardianLastName,
        p_guardian_phone:
          guardianPhone,
        p_guardian_email:
          guardianEmail || null,
        p_guardian_street_address:
          guardianStreetAddress,
        p_guardian_postal_code:
          guardianPostalCode,
        p_guardian_city:
          guardianCity,

        p_course_id_1:
          activeProgram.id,
        p_course_id_2: null,
        p_course_id_3: null,
        p_course_id_4: null,

        p_class_id: classId,
        p_monthly_fee:
          DEFAULT_MONTHLY_FEE,
        p_registration_fee:
          DEFAULT_REGISTRATION_FEE,

        // Veritabanındaki mevcut kolon adı korunuyor.
        // Uygulamada bir defalık materyal ücreti olarak kullanılır.
        p_annual_material_fee:
          DEFAULT_MATERIAL_FEE,

        p_gdpr_consent:
          gdprConsent,
        p_registration_date:
          registrationDate,
      }
    );

  if (error || !studentId) {
    console.error(
      "[Öğrenci kayıt v2 hatası]",
      {
        code: error?.code,
        message: error?.message,
        details: error?.details,
        hint: error?.hint,
      }
    );

    redirectToFormWithError(
      "Kayıt oluşturulamadı. Bilgileri kontrol edip tekrar deneyin."
    );
  }

  const studentName =
    `${studentFirstName} ${studentLastName}`.trim();

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "student_created",
    entityType: "student",
    entityId:
      typeof studentId === "string"
        ? studentId
        : null,
    summary: `Yeni öğrenci kaydı oluşturuldu: ${studentName}.`,
    metadata: {
      student_name: studentName,
      class_id: classId,
      class_name: classResponse.data.name,
      program_id: activeProgram.id,
      program_name: activeProgram.name,
      monthly_fee: DEFAULT_MONTHLY_FEE,
      registration_fee:
        DEFAULT_REGISTRATION_FEE,
      material_fee:
        DEFAULT_MATERIAL_FEE,
      registration_date:
        registrationDate,
    },
  });

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/ogrenciler");
  revalidatePath("/siniflar");
  revalidatePath("/aidat-takip");
  revalidatePath("/donem-yonetimi");
  revalidatePath("/islem-gecmisi");

  redirect(
    `/ogrenciler/${studentId}?success=student-created`
  );
}