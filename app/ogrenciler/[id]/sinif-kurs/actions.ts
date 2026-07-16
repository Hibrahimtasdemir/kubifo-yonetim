"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";

const FALLBACK_MONTHLY_FEE = 30;

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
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

function getPreviousDate(value: string) {
  const date = new Date(`${value}T12:00:00Z`);

  date.setUTCDate(date.getUTCDate() - 1);

  return date.toISOString().slice(0, 10);
}

function redirectWithError(
  studentId: string,
  message: string
): never {
  redirect(
    `/ogrenciler/${studentId}/sinif-kurs?error=${encodeURIComponent(
      message
    )}`
  );
}

export async function updateStudentClassCourse(
  formData: FormData
) {
  const currentUser = await requireAnyRole("admin");

  const studentId = getTextValue(formData, "studentId");
  const classId = getTextValue(formData, "classId");
  const enrollmentStartDate = getTextValue(
    formData,
    "enrollmentStartDate"
  );

  if (!studentId) {
    redirect("/ogrenciler");
  }

  if (
    !classId ||
    !enrollmentStartDate ||
    !isValidDate(enrollmentStartDate)
  ) {
    redirectWithError(
      studentId,
      "Lütfen sınıf ve başlangıç tarihini doğru şekilde doldur."
    );
  }

  const [
    studentResponse,
    classResponse,
    programResponse,
    activeEnrollmentResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name, is_active")
      .eq("id", studentId)
      .maybeSingle(),

    supabaseAdmin
      .from("classes")
      .select("id, name, is_active")
      .eq("id", classId)
      .eq("is_active", true)
      .maybeSingle(),

    supabaseAdmin
      .from("courses")
      .select("id, name, default_monthly_fee")
      .eq("is_active", true)
      .limit(2),

    supabaseAdmin
      .from("enrollments")
      .select(
        "id, course_id, class_id, monthly_fee, start_date"
      )
      .eq("student_id", studentId)
      .eq("is_active", true)
      .order("start_date", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (
    studentResponse.error ||
    !studentResponse.data
  ) {
    console.error("[Öğrenci bulunamadı]", {
      code: studentResponse.error?.code,
      message: studentResponse.error?.message,
      details: studentResponse.error?.details,
      hint: studentResponse.error?.hint,
    });

    redirect("/ogrenciler?error=student-not-found");
  }

  const student = studentResponse.data;

  if (!student.is_active) {
    redirectWithError(
      studentId,
      "Pasif öğrenci için sınıf kaydı güncellenemez. Önce öğrenciyi yeniden aktifleştir."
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

    redirectWithError(
      studentId,
      "Seçilen sınıf bulunamadı veya pasif durumda."
    );
  }

  if (programResponse.error) {
    console.error("[Eğitim programı alınamadı]", {
      code: programResponse.error.code,
      message: programResponse.error.message,
      details: programResponse.error.details,
      hint: programResponse.error.hint,
    });

    redirectWithError(
      studentId,
      "Eğitim programı alınamadı. Lütfen tekrar dene."
    );
  }

  const activePrograms = programResponse.data ?? [];

  if (activePrograms.length === 0) {
    redirectWithError(
      studentId,
      "Aktif eğitim programı bulunamadı."
    );
  }

  if (activePrograms.length > 1) {
    redirectWithError(
      studentId,
      "Birden fazla aktif eğitim programı bulundu. Sistem ayarlarını kontrol et."
    );
  }

  if (activeEnrollmentResponse.error) {
    console.error("[Aktif eğitim kaydı kontrol edilemedi]", {
      code: activeEnrollmentResponse.error.code,
      message: activeEnrollmentResponse.error.message,
      details: activeEnrollmentResponse.error.details,
      hint: activeEnrollmentResponse.error.hint,
    });

    redirectWithError(
      studentId,
      "Öğrencinin mevcut eğitim kaydı kontrol edilemedi."
    );
  }

  const activeProgram = activePrograms[0];

  const monthlyFeeValue = Number(
    activeProgram.default_monthly_fee ??
      FALLBACK_MONTHLY_FEE
  );

  if (
    !Number.isFinite(monthlyFeeValue) ||
    monthlyFeeValue < 0
  ) {
    redirectWithError(
      studentId,
      "Eğitim programının aylık aidat bilgisi geçerli değil."
    );
  }

  const activeEnrollment =
    activeEnrollmentResponse.data;

  if (
    activeEnrollment &&
    enrollmentStartDate <
      activeEnrollment.start_date
  ) {
    redirectWithError(
      studentId,
      "Yeni kayıt başlangıç tarihi mevcut kaydın başlangıç tarihinden önce olamaz."
    );
  }

  if (
    activeEnrollment &&
    activeEnrollment.class_id === classId &&
    activeEnrollment.course_id === activeProgram.id
  ) {
    redirectWithError(
      studentId,
      "Öğrenci zaten seçilen sınıfta aktif olarak kayıtlı."
    );
  }

  if (activeEnrollment) {
    const previousEnrollmentEndDate =
      getPreviousDate(enrollmentStartDate);

    const closeEnrollmentResponse =
      await supabaseAdmin
        .from("enrollments")
        .update({
          is_active: false,
          end_date: previousEnrollmentEndDate,
        })
        .eq("id", activeEnrollment.id)
        .eq("is_active", true);

    if (closeEnrollmentResponse.error) {
      console.error(
        "[Eski eğitim kaydı kapatılamadı]",
        {
          code: closeEnrollmentResponse.error.code,
          message:
            closeEnrollmentResponse.error.message,
          details:
            closeEnrollmentResponse.error.details,
          hint: closeEnrollmentResponse.error.hint,
        }
      );

      redirectWithError(
        studentId,
        "Mevcut sınıf kaydı kapatılamadı. Lütfen tekrar dene."
      );
    }
  }

  const createEnrollmentResponse =
    await supabaseAdmin
      .from("enrollments")
      .insert({
        student_id: studentId,
        course_id: activeProgram.id,
        class_id: classId,
        monthly_fee: monthlyFeeValue,
        start_date: enrollmentStartDate,
        end_date: null,
        is_active: true,
      })
      .select("id")
      .single();

  if (
    createEnrollmentResponse.error ||
    !createEnrollmentResponse.data
  ) {
    console.error(
      "[Yeni eğitim kaydı oluşturulamadı]",
      {
        code: createEnrollmentResponse.error?.code,
        message:
          createEnrollmentResponse.error?.message,
        details:
          createEnrollmentResponse.error?.details,
        hint: createEnrollmentResponse.error?.hint,
      }
    );

    /*
     * Not:
     * Mevcut kayıt kapatıldıktan sonra yeni kayıt oluşturulamazsa
     * öğrencinin aktif kaydı kalmayabilir. İleride bu iki işlemi
     * tek bir Supabase RPC transaction'ına taşıyacağız.
     */
    redirectWithError(
      studentId,
      "Yeni sınıf kaydı oluşturulamadı. Lütfen tekrar dene."
    );
  }

  const studentFullName =
    `${student.first_name} ${student.last_name}`.trim();

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "student_class_updated",
    entityType: "student",
    entityId: studentId,
    summary: `Öğrencinin sınıf kaydı güncellendi: ${studentFullName} → ${classResponse.data.name}.`,
    metadata: {
      student_id: studentId,
      student_name: studentFullName,
      previous_enrollment_id:
        activeEnrollment?.id ?? null,
      previous_class_id:
        activeEnrollment?.class_id ?? null,
      new_enrollment_id:
        createEnrollmentResponse.data.id,
      new_class_id: classId,
      new_class_name:
        classResponse.data.name,
      program_id: activeProgram.id,
      program_name: activeProgram.name,
      monthly_fee: monthlyFeeValue,
      enrollment_start_date:
        enrollmentStartDate,
    },
  });

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/ogrenciler");
  revalidatePath(`/ogrenciler/${studentId}`);
  revalidatePath(
    `/ogrenciler/${studentId}/sinif-kurs`
  );
  revalidatePath("/siniflar");
  revalidatePath(`/siniflar/${classId}`);
  revalidatePath("/aidat-takip");
  revalidatePath("/donem-yonetimi");
  revalidatePath("/finans-raporlari");
  revalidatePath("/islem-gecmisi");

  if (activeEnrollment?.class_id) {
    revalidatePath(
      `/siniflar/${activeEnrollment.class_id}`
    );
  }

  redirect(
    `/ogrenciler/${studentId}?success=class-course-updated`
  );
}