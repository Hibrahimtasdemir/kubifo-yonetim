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

function getTodayDate() {
  return new Date().toISOString().slice(0, 10);
}

function redirectWithError(studentId: string, message: string): never {
  redirect(
    `/ogrenciler/${studentId}/sinif-kurs?error=${encodeURIComponent(message)}`
  );
}

export async function updateStudentClassCourse(formData: FormData) {
  await requireAnyRole("admin");

  const studentId = getTextValue(formData, "studentId");
  const courseId = getTextValue(formData, "courseId");
  const classId = getTextValue(formData, "classId");
  const enrollmentStartDate = getTextValue(formData, "enrollmentStartDate");

  const monthlyFeeText = getTextValue(formData, "monthlyFee");
  const monthlyFee = Number(monthlyFeeText.replace(",", "."));

  if (!studentId) {
    redirect("/ogrenciler");
  }

  if (
    !courseId ||
    !classId ||
    !monthlyFeeText ||
    !enrollmentStartDate ||
    !isValidDate(enrollmentStartDate) ||
    !Number.isFinite(monthlyFee) ||
    monthlyFee < 0
  ) {
    redirectWithError(
      studentId,
      "Lütfen sınıf, kurs, aidat ve başlangıç tarihini doğru şekilde doldur."
    );
  }

  const [studentResponse, courseResponse, classResponse] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("id, is_active")
      .eq("id", studentId)
      .maybeSingle(),

    supabaseAdmin.from("courses").select("id").eq("id", courseId).maybeSingle(),

    supabaseAdmin
      .from("classes")
      .select("id")
      .eq("id", classId)
      .eq("is_active", true)
      .maybeSingle(),
  ]);

  if (studentResponse.error || !studentResponse.data) {
    redirect("/ogrenciler?error=student-not-found");
  }

  if (!studentResponse.data.is_active) {
    redirectWithError(
      studentId,
      "Pasif öğrenci için sınıf/kurs kaydı güncellenemez. Önce öğrenciyi yeniden aktifleştir."
    );
  }

  if (courseResponse.error || !courseResponse.data) {
    redirectWithError(studentId, "Seçilen kurs bulunamadı.");
  }

  if (classResponse.error || !classResponse.data) {
    redirectWithError(studentId, "Seçilen sınıf bulunamadı veya pasif durumda.");
  }

  const activeEnrollmentResponse = await supabaseAdmin
    .from("enrollments")
    .select("id")
    .eq("student_id", studentId)
    .eq("is_active", true)
    .order("start_date", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (activeEnrollmentResponse.error) {
    console.error("[Aktif enrollment kontrol edilemedi]", {
      message: activeEnrollmentResponse.error.message,
      code: activeEnrollmentResponse.error.code,
    });

    redirectWithError(
      studentId,
      "Öğrencinin mevcut sınıf/kurs kaydı kontrol edilemedi."
    );
  }

  const today = getTodayDate();

  if (activeEnrollmentResponse.data) {
    const closeEnrollmentResponse = await supabaseAdmin
      .from("enrollments")
      .update({
        is_active: false,
        end_date: today,
      })
      .eq("id", activeEnrollmentResponse.data.id);

    if (closeEnrollmentResponse.error) {
      console.error("[Eski enrollment pasife alınamadı]", {
        message: closeEnrollmentResponse.error.message,
        code: closeEnrollmentResponse.error.code,
      });

      redirectWithError(
        studentId,
        "Mevcut sınıf/kurs kaydı kapatılamadı. Lütfen tekrar dene."
      );
    }
  }

  const createEnrollmentResponse = await supabaseAdmin
    .from("enrollments")
    .insert({
      student_id: studentId,
      course_id: courseId,
      class_id: classId,
      monthly_fee: monthlyFee,
      start_date: enrollmentStartDate,
      end_date: null,
      is_active: true,
    });

  if (createEnrollmentResponse.error) {
    console.error("[Yeni enrollment oluşturulamadı]", {
      message: createEnrollmentResponse.error.message,
      code: createEnrollmentResponse.error.code,
      details: createEnrollmentResponse.error.details,
      hint: createEnrollmentResponse.error.hint,
    });

    redirectWithError(
      studentId,
      "Yeni sınıf/kurs kaydı oluşturulamadı. Lütfen tekrar dene."
    );
  }

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/ogrenciler");
  revalidatePath(`/ogrenciler/${studentId}`);
  revalidatePath(`/ogrenciler/${studentId}/sinif-kurs`);
  revalidatePath("/siniflar");
  revalidatePath("/finans-raporlari");

  redirect(`/ogrenciler/${studentId}?success=class-course-updated`);
}