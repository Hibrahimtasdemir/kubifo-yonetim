"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";

function getTextValue(
  formData: FormData,
  fieldName: string
) {
  const value = formData.get(fieldName);

  return typeof value === "string"
    ? value.trim()
    : "";
}

function isValidDate(value: string) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = new Date(
    `${value}T12:00:00`
  );

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) ===
      value
  );
}

function isValidEmail(value: string) {
  return (
    !value ||
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
      value
    )
  );
}

function parseMoney(value: string) {
  const normalizedValue = value
    .replace(/\s/g, "")
    .replace(",", ".");

  const amount = Number(normalizedValue);

  return Number.isFinite(amount)
    ? Math.round(amount * 100) / 100
    : Number.NaN;
}

function redirectToEditFormWithError(
  studentId: string,
  message: string
): never {
  redirect(
    `/ogrenciler/${studentId}/duzenle?error=${encodeURIComponent(
      message
    )}`
  );
}

export async function updateStudentRegistration(
  formData: FormData
) {
  const [currentUser, t] =
    await Promise.all([
      requireAnyRole("admin"),
      getTranslations("Students.edit"),
    ]);

  const studentId = getTextValue(
    formData,
    "studentId"
  );

  const guardianId = getTextValue(
    formData,
    "guardianId"
  );

  if (!studentId) {
    redirect("/ogrenciler");
  }

  const studentFirstName =
    getTextValue(
      formData,
      "studentFirstName"
    );

  const studentLastName =
    getTextValue(
      formData,
      "studentLastName"
    );

  const birthDate = getTextValue(
    formData,
    "birthDate"
  );

  const studentNotes = getTextValue(
    formData,
    "studentNotes"
  );

  const guardianFirstName =
    getTextValue(
      formData,
      "guardianFirstName"
    );

  const guardianLastName =
    getTextValue(
      formData,
      "guardianLastName"
    );

  const guardianPhone =
    getTextValue(
      formData,
      "guardianPhone"
    );

  const guardianEmail =
    getTextValue(
      formData,
      "guardianEmail"
    );

  const courseId = getTextValue(
    formData,
    "courseId"
  );

  const classId = getTextValue(
    formData,
    "classId"
  );

  const submittedEnrollmentStartDate =
    getTextValue(
      formData,
      "enrollmentStartDate"
    );

  const monthlyFeeText =
    getTextValue(
      formData,
      "monthlyFee"
    );

  const monthlyFee =
    parseMoney(monthlyFeeText);

  if (!guardianId) {
    redirectToEditFormWithError(
      studentId,
      t(
        "serverErrors.primaryGuardianLinkMissing"
      )
    );
  }

  if (
    !studentFirstName ||
    studentFirstName.length > 100 ||
    !studentLastName ||
    studentLastName.length > 100
  ) {
    redirectToEditFormWithError(
      studentId,
      t(
        "serverErrors.invalidStudentName"
      )
    );
  }

  if (
    birthDate &&
    !isValidDate(birthDate)
  ) {
    redirectToEditFormWithError(
      studentId,
      t(
        "serverErrors.invalidBirthDate"
      )
    );
  }

  if (
    !guardianFirstName ||
    guardianFirstName.length > 100 ||
    !guardianLastName ||
    guardianLastName.length > 100
  ) {
    redirectToEditFormWithError(
      studentId,
      t(
        "serverErrors.invalidGuardianName"
      )
    );
  }

  if (
    !guardianPhone ||
    guardianPhone.length > 40
  ) {
    redirectToEditFormWithError(
      studentId,
      t(
        "serverErrors.invalidGuardianPhone"
      )
    );
  }

  if (
    guardianEmail.length > 254 ||
    !isValidEmail(guardianEmail)
  ) {
    redirectToEditFormWithError(
      studentId,
      t(
        "serverErrors.invalidGuardianEmail"
      )
    );
  }

  if (studentNotes.length > 2000) {
    redirectToEditFormWithError(
      studentId,
      t(
        "serverErrors.notesTooLong"
      )
    );
  }

  if (!courseId || !classId) {
    redirectToEditFormWithError(
      studentId,
      t(
        "serverErrors.courseAndClassRequired"
      )
    );
  }

  if (
    !monthlyFeeText ||
    !Number.isFinite(monthlyFee) ||
    monthlyFee < 0
  ) {
    redirectToEditFormWithError(
      studentId,
      t(
        "serverErrors.invalidMonthlyFee"
      )
    );
  }

  const [
    studentResponse,
    guardianLinkResponse,
    courseResponse,
    classResponse,
    activeEnrollmentResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select(
        "id, first_name, last_name, is_active"
      )
      .eq("id", studentId)
      .maybeSingle(),

    supabaseAdmin
      .from("student_guardians")
      .select("guardian_id")
      .eq("student_id", studentId)
      .eq("guardian_id", guardianId)
      .eq("is_primary", true)
      .maybeSingle(),

    supabaseAdmin
      .from("courses")
      .select(
        "id, name, is_active"
      )
      .eq("id", courseId)
      .eq("is_active", true)
      .maybeSingle(),

    supabaseAdmin
      .from("classes")
      .select(
        "id, name, is_active"
      )
      .eq("id", classId)
      .eq("is_active", true)
      .maybeSingle(),

    supabaseAdmin
      .from("enrollments")
      .select(
        "id, start_date, is_active"
      )
      .eq("student_id", studentId)
      .eq("is_active", true)
      .order("start_date", {
        ascending: false,
      })
      .limit(1)
      .maybeSingle(),
  ]);

  const validationError =
    studentResponse.error ||
    guardianLinkResponse.error ||
    courseResponse.error ||
    classResponse.error ||
    activeEnrollmentResponse.error;

  if (validationError) {
    console.error(
      "[Öğrenci güncelleme ön kontrol hatası]",
      {
        studentError:
          studentResponse.error,
        guardianLinkError:
          guardianLinkResponse.error,
        courseError:
          courseResponse.error,
        classError:
          classResponse.error,
        activeEnrollmentError:
          activeEnrollmentResponse.error,
      }
    );

    redirectToEditFormWithError(
      studentId,
      t(
        "serverErrors.validationFailed"
      )
    );
  }

  const student =
    studentResponse.data;

  if (!student) {
    redirect("/ogrenciler");
  }

  if (!student.is_active) {
    redirectToEditFormWithError(
      studentId,
      t(
        "serverErrors.inactiveStudent"
      )
    );
  }

  if (!guardianLinkResponse.data) {
    redirectToEditFormWithError(
      studentId,
      t(
        "serverErrors.notPrimaryGuardian"
      )
    );
  }

  if (!courseResponse.data) {
    redirectToEditFormWithError(
      studentId,
      t(
        "serverErrors.courseNotAvailable"
      )
    );
  }

  if (!classResponse.data) {
    redirectToEditFormWithError(
      studentId,
      t(
        "serverErrors.classNotAvailable"
      )
    );
  }

  const activeEnrollment =
    activeEnrollmentResponse.data;

  const effectiveEnrollmentStartDate =
    activeEnrollment?.start_date ??
    submittedEnrollmentStartDate;

  if (
    !effectiveEnrollmentStartDate ||
    !isValidDate(
      effectiveEnrollmentStartDate
    )
  ) {
    redirectToEditFormWithError(
      studentId,
      t(
        "serverErrors.invalidEnrollmentStartDate"
      )
    );
  }

  const { error: updateError } =
    await supabaseAdmin.rpc(
      "update_or_create_student_registration",
      {
        p_student_id: studentId,
        p_guardian_id: guardianId,
        p_student_first_name:
          studentFirstName,
        p_student_last_name:
          studentLastName,
        p_birth_date:
          birthDate || null,
        p_student_notes:
          studentNotes || null,
        p_guardian_first_name:
          guardianFirstName,
        p_guardian_last_name:
          guardianLastName,
        p_guardian_phone:
          guardianPhone,
        p_guardian_email:
          guardianEmail || null,
        p_course_id: courseId,
        p_class_id: classId,
        p_monthly_fee: monthlyFee,
        p_enrollment_start_date:
          effectiveEnrollmentStartDate,
      }
    );

  if (updateError) {
    console.error(
      "[Öğrenci kaydı güncellenemedi]",
      {
        code: updateError.code,
        message: updateError.message,
        details: updateError.details,
        hint: updateError.hint,
      }
    );

    redirectToEditFormWithError(
      studentId,
      t(
        "serverErrors.updateFailed"
      )
    );
  }

  try {
    await createAuditLog({
      actorUserId: currentUser.id,
      action:
        "student_registration_updated",
      entityType: "student",
      entityId: studentId,
      summary: `Öğrenci kaydı güncellendi: ${studentFirstName} ${studentLastName}.`,
      metadata: {
        previous_student_name:
          `${student.first_name} ${student.last_name}`.trim(),
        student_name:
          `${studentFirstName} ${studentLastName}`.trim(),
        guardian_id: guardianId,
        guardian_name:
          `${guardianFirstName} ${guardianLastName}`.trim(),
        course_id: courseId,
        course_name:
          courseResponse.data.name,
        class_id: classId,
        class_name:
          classResponse.data.name,
        monthly_fee: monthlyFee,
        enrollment_start_date:
          effectiveEnrollmentStartDate,
        created_new_enrollment:
          !activeEnrollment,
      },
    });
  } catch (auditError) {
    console.error(
      "[Öğrenci güncelleme audit kaydı oluşturulamadı]",
      auditError
    );
  }

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/ogrenciler");
  revalidatePath(
    `/ogrenciler/${studentId}`
  );
  revalidatePath(
    `/ogrenciler/${studentId}/duzenle`
  );
  revalidatePath(
    `/ogrenciler/${studentId}/kayit-formu`
  );
  revalidatePath("/siniflar");
  revalidatePath("/aidat-takip");
  revalidatePath("/odemeler");
  revalidatePath("/kasa-banka");
  revalidatePath(
    "/finans-raporlari"
  );
  revalidatePath("/islem-gecmisi");

  redirect(
    `/ogrenciler/${studentId}?success=student-updated`
  );
}