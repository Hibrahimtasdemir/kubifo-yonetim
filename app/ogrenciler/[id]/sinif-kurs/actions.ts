"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";

const FALLBACK_MONTHLY_FEE = 30;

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
    `${value}T12:00:00Z`
  );

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) ===
      value
  );
}

function getTodayInBerlin() {
  const parts = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "Europe/Berlin",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).formatToParts(new Date());

  const year = parts.find(
    (part) => part.type === "year"
  )?.value;

  const month = parts.find(
    (part) => part.type === "month"
  )?.value;

  const day = parts.find(
    (part) => part.type === "day"
  )?.value;

  return `${year}-${month}-${day}`;
}

function getPreviousDate(value: string) {
  const date = new Date(
    `${value}T12:00:00Z`
  );

  date.setUTCDate(
    date.getUTCDate() - 1
  );

  return date
    .toISOString()
    .slice(0, 10);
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
  const [currentUser, t] =
    await Promise.all([
      requireAnyRole("admin"),
      getTranslations(
        "Students.classCourse"
      ),
    ]);

  const studentId = getTextValue(
    formData,
    "studentId"
  );

  const classId = getTextValue(
    formData,
    "classId"
  );

  const enrollmentStartDate =
    getTextValue(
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
      t(
        "serverErrors.classAndStartDateRequired"
      )
    );
  }

  if (
    enrollmentStartDate >
    getTodayInBerlin()
  ) {
    redirectWithError(
      studentId,
      t(
        "serverErrors.futureDateNotAllowed"
      )
    );
  }

  const [
    studentResponse,
    classResponse,
    programResponse,
    activeEnrollmentsResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select(
        "id, first_name, last_name, is_active"
      )
      .eq("id", studentId)
      .maybeSingle(),

    supabaseAdmin
      .from("classes")
      .select(
        "id, name, academic_year, meeting_day, start_time, end_time, is_active"
      )
      .eq("id", classId)
      .eq("is_active", true)
      .maybeSingle(),

    supabaseAdmin
      .from("courses")
      .select(
        "id, name, default_monthly_fee"
      )
      .eq("is_active", true)
      .order("name")
      .limit(2),

    supabaseAdmin
      .from("enrollments")
      .select(
        "id, course_id, class_id, monthly_fee, start_date, end_date"
      )
      .eq("student_id", studentId)
      .eq("is_active", true)
      .order("start_date", {
        ascending: false,
      })
      .limit(2),
  ]);

  const validationError =
    studentResponse.error ||
    classResponse.error ||
    programResponse.error ||
    activeEnrollmentsResponse.error;

  if (validationError) {
    console.error(
      "[Sınıf güncelleme ön kontrol hatası]",
      {
        studentError:
          studentResponse.error,
        classError:
          classResponse.error,
        programError:
          programResponse.error,
        activeEnrollmentError:
          activeEnrollmentsResponse.error,
      }
    );

    redirectWithError(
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
    redirectWithError(
      studentId,
      t(
        "serverErrors.inactiveStudent"
      )
    );
  }

  const selectedClass =
    classResponse.data;

  if (!selectedClass) {
    redirectWithError(
      studentId,
      t(
        "serverErrors.classNotAvailable"
      )
    );
  }

  const activePrograms =
    programResponse.data ?? [];

  if (activePrograms.length === 0) {
    redirectWithError(
      studentId,
      t(
        "serverErrors.noActiveProgram"
      )
    );
  }

  if (activePrograms.length > 1) {
    redirectWithError(
      studentId,
      t(
        "serverErrors.multipleActivePrograms"
      )
    );
  }

  const activeEnrollments =
    activeEnrollmentsResponse.data ?? [];

  if (activeEnrollments.length > 1) {
    redirectWithError(
      studentId,
      t(
        "serverErrors.multipleActiveEnrollments"
      )
    );
  }

  const activeProgram =
    activePrograms[0];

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
      t(
        "serverErrors.invalidMonthlyFee"
      )
    );
  }

  const activeEnrollment =
    activeEnrollments[0] ?? null;

  if (
    activeEnrollment &&
    enrollmentStartDate <
      activeEnrollment.start_date
  ) {
    redirectWithError(
      studentId,
      t(
        "serverErrors.startDateBeforeCurrent"
      )
    );
  }

  if (
    activeEnrollment &&
    activeEnrollment.class_id ===
      classId &&
    activeEnrollment.course_id ===
      activeProgram.id
  ) {
    redirectWithError(
      studentId,
      t(
        "serverErrors.alreadyInSelectedClass"
      )
    );
  }

  let previousEnrollmentClosed = false;

  if (activeEnrollment) {
    const previousEnrollmentEndDate =
      getPreviousDate(
        enrollmentStartDate
      );

    const {
      data: closedEnrollment,
      error: closeEnrollmentError,
    } = await supabaseAdmin
      .from("enrollments")
      .update({
        is_active: false,
        end_date:
          previousEnrollmentEndDate,
      })
      .eq("id", activeEnrollment.id)
      .eq("is_active", true)
      .select("id")
      .maybeSingle();

    if (
      closeEnrollmentError ||
      !closedEnrollment
    ) {
      console.error(
        "[Eski eğitim kaydı kapatılamadı]",
        closeEnrollmentError
      );

      redirectWithError(
        studentId,
        t(
          "serverErrors.currentEnrollmentCloseFailed"
        )
      );
    }

    previousEnrollmentClosed = true;
  }

  const {
    data: newEnrollment,
    error: createEnrollmentError,
  } = await supabaseAdmin
    .from("enrollments")
    .insert({
      student_id: studentId,
      course_id: activeProgram.id,
      class_id: classId,
      monthly_fee: monthlyFeeValue,
      start_date:
        enrollmentStartDate,
      end_date: null,
      is_active: true,
    })
    .select("id")
    .single();

  if (
    createEnrollmentError ||
    !newEnrollment
  ) {
    console.error(
      "[Yeni eğitim kaydı oluşturulamadı]",
      {
        code:
          createEnrollmentError?.code,
        message:
          createEnrollmentError?.message,
        details:
          createEnrollmentError?.details,
        hint:
          createEnrollmentError?.hint,
      }
    );

    if (
      activeEnrollment &&
      previousEnrollmentClosed
    ) {
      const {
        error: rollbackError,
      } = await supabaseAdmin
        .from("enrollments")
        .update({
          is_active: true,
          end_date:
            activeEnrollment.end_date,
        })
        .eq("id", activeEnrollment.id)
        .eq("is_active", false);

      if (rollbackError) {
        console.error(
          "[Eski eğitim kaydı geri açılamadı]",
          rollbackError
        );

        redirectWithError(
          studentId,
          t(
            "serverErrors.createAndRollbackFailed"
          )
        );
      }
    }

    redirectWithError(
      studentId,
      t(
        "serverErrors.createFailedRolledBack"
      )
    );
  }

  const studentFullName =
    `${student.first_name} ${student.last_name}`.trim();

  try {
    await createAuditLog({
      actorUserId: currentUser.id,
      action:
        "student_class_updated",
      entityType: "student",
      entityId: studentId,
      summary: `Öğrencinin sınıf kaydı güncellendi: ${studentFullName} → ${selectedClass.name}.`,
      metadata: {
        student_id: studentId,
        student_name:
          studentFullName,
        previous_enrollment_id:
          activeEnrollment?.id ??
          null,
        previous_class_id:
          activeEnrollment?.class_id ??
          null,
        previous_course_id:
          activeEnrollment?.course_id ??
          null,
        new_enrollment_id:
          newEnrollment.id,
        new_class_id: classId,
        new_class_name:
          selectedClass.name,
        academic_year:
          selectedClass.academic_year,
        meeting_day:
          selectedClass.meeting_day,
        start_time:
          selectedClass.start_time,
        end_time:
          selectedClass.end_time,
        program_id:
          activeProgram.id,
        program_name:
          activeProgram.name,
        monthly_fee:
          monthlyFeeValue,
        enrollment_start_date:
          enrollmentStartDate,
        created_first_enrollment:
          !activeEnrollment,
      },
    });
  } catch (auditError) {
    console.error(
      "[Sınıf değişikliği audit kaydı oluşturulamadı]",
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
    `/ogrenciler/${studentId}/sinif-kurs`
  );
  revalidatePath(
    `/ogrenciler/${studentId}/kayit-formu`
  );
  revalidatePath("/siniflar");
  revalidatePath(
    `/siniflar/${classId}`
  );
  revalidatePath("/aidat-takip");
  revalidatePath("/odemeler");
  revalidatePath(
    "/donem-yonetimi"
  );
  revalidatePath(
    "/finans-raporlari"
  );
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