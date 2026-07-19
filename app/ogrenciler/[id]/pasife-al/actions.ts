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

function redirectToDeactivatePage(
  studentId: string,
  message: string
): never {
  redirect(
    `/ogrenciler/${studentId}/pasife-al?error=${encodeURIComponent(
      message
    )}`
  );
}

export async function deactivateStudent(
  formData: FormData
) {
  const [currentUser, t] =
    await Promise.all([
      requireAnyRole("admin"),
      getTranslations(
        "Students.deactivate"
      ),
    ]);

  const studentId = getTextValue(
    formData,
    "studentId"
  );

  if (!studentId) {
    redirect("/ogrenciler");
  }

  const inactiveDate = getTextValue(
    formData,
    "inactiveDate"
  );

  const reason = getTextValue(
    formData,
    "reason"
  );

  const confirmDeactivation =
    getTextValue(
      formData,
      "confirmDeactivation"
    );

  if (
    !inactiveDate ||
    !isValidDate(inactiveDate)
  ) {
    redirectToDeactivatePage(
      studentId,
      t(
        "serverErrors.invalidInactiveDate"
      )
    );
  }

  if (
    inactiveDate >
    getTodayInBerlin()
  ) {
    redirectToDeactivatePage(
      studentId,
      t(
        "serverErrors.futureDateNotAllowed"
      )
    );
  }

  if (
    reason.length < 10 ||
    reason.length > 500
  ) {
    redirectToDeactivatePage(
      studentId,
      t(
        "serverErrors.invalidReasonLength"
      )
    );
  }

  if (confirmDeactivation !== "yes") {
    redirectToDeactivatePage(
      studentId,
      t(
        "serverErrors.confirmationRequired"
      )
    );
  }

  const [
    studentResponse,
    activeEnrollmentsResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select(
        "id, first_name, last_name, is_active, created_at"
      )
      .eq("id", studentId)
      .maybeSingle(),

    supabaseAdmin
      .from("enrollments")
      .select(
        "id, course_id, class_id, start_date"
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
    activeEnrollmentsResponse.error;

  if (validationError) {
    console.error(
      "[Öğrenci pasife alma ön kontrol hatası]",
      {
        studentError:
          studentResponse.error,
        activeEnrollmentError:
          activeEnrollmentsResponse.error,
      }
    );

    redirectToDeactivatePage(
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
    redirect(
      `/ogrenciler/${studentId}`
    );
  }

  const activeEnrollments =
    activeEnrollmentsResponse.data ?? [];

  if (activeEnrollments.length > 1) {
    redirectToDeactivatePage(
      studentId,
      t(
        "serverErrors.multipleActiveEnrollments"
      )
    );
  }

  const activeEnrollment =
    activeEnrollments[0] ?? null;

  const studentRegistrationDate =
    student.created_at.slice(0, 10);

  if (
    inactiveDate <
    studentRegistrationDate
  ) {
    redirectToDeactivatePage(
      studentId,
      t(
        "serverErrors.inactiveDateBeforeRegistration"
      )
    );
  }

  if (
    activeEnrollment &&
    inactiveDate <
      activeEnrollment.start_date
  ) {
    redirectToDeactivatePage(
      studentId,
      t(
        "serverErrors.inactiveDateBeforeEnrollment"
      )
    );
  }

  const { error: deactivateError } =
    await supabaseAdmin.rpc(
      "deactivate_student",
      {
        p_student_id: studentId,
        p_inactive_date:
          inactiveDate,
        p_reason: reason,
        p_actor_user_id:
          currentUser.id,
      }
    );

  if (deactivateError) {
    console.error(
      "[Öğrenci pasife alma hatası]",
      {
        code: deactivateError.code,
        message:
          deactivateError.message,
        details:
          deactivateError.details,
        hint: deactivateError.hint,
      }
    );

    const {
      data: latestStudent,
      error: latestStudentError,
    } = await supabaseAdmin
      .from("students")
      .select("is_active")
      .eq("id", studentId)
      .maybeSingle();

    if (latestStudentError) {
      console.error(
        "[Pasife alma sonrası öğrenci durumu alınamadı]",
        latestStudentError
      );
    }

    if (
      latestStudent &&
      !latestStudent.is_active
    ) {
      redirect(
        `/ogrenciler/${studentId}?success=student-deactivated`
      );
    }

    redirectToDeactivatePage(
      studentId,
      t(
        "serverErrors.deactivateFailed"
      )
    );
  }

  try {
    await createAuditLog({
      actorUserId: currentUser.id,
      action:
        "student_deactivated",
      entityType: "student",
      entityId: studentId,
      summary: `Öğrenci pasife alındı: ${student.first_name} ${student.last_name}.`,
      metadata: {
        inactive_date:
          inactiveDate,
        reason,
        previous_enrollment_id:
          activeEnrollment?.id ??
          null,
        previous_course_id:
          activeEnrollment?.course_id ??
          null,
        previous_class_id:
          activeEnrollment?.class_id ??
          null,
        previous_enrollment_start_date:
          activeEnrollment?.start_date ??
          null,
      },
    });
  } catch (auditError) {
    console.error(
      "[Öğrenci pasife alma audit kaydı oluşturulamadı]",
      auditError
    );
  }

  revalidateStudentRelatedPaths(
    studentId,
    activeEnrollment?.class_id ??
      null
  );

  redirect(
    `/ogrenciler/${studentId}?success=student-deactivated`
  );
}

export async function restoreStudent(
  formData: FormData
) {
  const [currentUser, t] =
    await Promise.all([
      requireAnyRole("admin"),
      getTranslations(
        "Students.deactivate"
      ),
    ]);

  const studentId = getTextValue(
    formData,
    "studentId"
  );

  if (!studentId) {
    redirect("/ogrenciler");
  }

  const {
    data: student,
    error: studentError,
  } = await supabaseAdmin
    .from("students")
    .select(
      "id, first_name, last_name, is_active, inactive_at, inactive_reason"
    )
    .eq("id", studentId)
    .maybeSingle();

  if (studentError) {
    console.error(
      "[Öğrenci aktifleştirme ön kontrol hatası]",
      studentError
    );

    redirect(
      `/ogrenciler/${studentId}`
    );
  }

  if (!student) {
    redirect("/ogrenciler");
  }

  if (student.is_active) {
    redirect(
      `/ogrenciler/${studentId}`
    );
  }

  const { error: restoreError } =
    await supabaseAdmin.rpc(
      "restore_student",
      {
        p_student_id: studentId,
      }
    );

  if (restoreError) {
    console.error(
      "[Öğrenci yeniden aktifleştirme hatası]",
      {
        code: restoreError.code,
        message:
          restoreError.message,
        details:
          restoreError.details,
        hint: restoreError.hint,
      }
    );

    redirect(
      `/ogrenciler/${studentId}?error=${encodeURIComponent(
        t(
          "serverErrors.restoreFailed"
        )
      )}`
    );
  }

  try {
    await createAuditLog({
      actorUserId: currentUser.id,
      action: "student_restored",
      entityType: "student",
      entityId: studentId,
      summary: `Öğrenci yeniden aktifleştirildi: ${student.first_name} ${student.last_name}.`,
      metadata: {
        previous_inactive_date:
          student.inactive_at,
        previous_inactive_reason:
          student.inactive_reason,
      },
    });
  } catch (auditError) {
    console.error(
      "[Öğrenci aktifleştirme audit kaydı oluşturulamadı]",
      auditError
    );
  }

  revalidateStudentRelatedPaths(
    studentId,
    null
  );

  redirect(
    `/ogrenciler/${studentId}?success=student-restored`
  );
}

function revalidateStudentRelatedPaths(
  studentId: string,
  classId: string | null
) {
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
    `/ogrenciler/${studentId}/pasife-al`
  );
  revalidatePath(
    `/ogrenciler/${studentId}/sinif-kurs`
  );
  revalidatePath(
    `/ogrenciler/${studentId}/kayit-formu`
  );
  revalidatePath("/siniflar");
  revalidatePath("/yoklama");
  revalidatePath("/aidat-takip");
  revalidatePath("/odemeler");
  revalidatePath("/kasa-banka");
  revalidatePath(
    "/donem-yonetimi"
  );
  revalidatePath(
    "/finans-raporlari"
  );
  revalidatePath("/islem-gecmisi");

  if (classId) {
    revalidatePath(
      `/siniflar/${classId}`
    );
  }
}