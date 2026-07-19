"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  getLocale,
  getTranslations,
} from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";

function getStringValue(
  formData: FormData,
  key: string
) {
  const value = formData.get(key);

  return typeof value === "string"
    ? value.trim()
    : "";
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

function getIntlLocale(locale: string) {
  return locale === "de"
    ? "de-DE"
    : "tr-TR";
}

function redirectWithError(
  studentId: string,
  message: string
): never {
  redirect(
    `/ogrenciler/${studentId}/sil?error=${encodeURIComponent(
      message
    )}`
  );
}

export async function deleteStudentPermanently(
  formData: FormData
) {
  const [
    currentUser,
    locale,
    t,
  ] = await Promise.all([
    requireAnyRole("admin"),
    getLocale(),
    getTranslations("Students.delete"),
  ]);

  const studentId = getStringValue(
    formData,
    "studentId"
  );

  if (!studentId) {
    redirect("/ogrenciler");
  }

  const confirmed =
    getStringValue(
      formData,
      "confirmDelete"
    ) === "yes";

  const intlLocale =
    getIntlLocale(locale);

  const confirmationText =
    getStringValue(
      formData,
      "deleteConfirmationText"
    ).toLocaleUpperCase(intlLocale);

  const expectedConfirmationText =
    t(
      "permanentDelete.confirmationWord"
    ).toLocaleUpperCase(intlLocale);

  if (!confirmed) {
    redirectWithError(
      studentId,
      t(
        "serverErrors.deleteConfirmationRequired"
      )
    );
  }

  if (
    confirmationText !==
    expectedConfirmationText
  ) {
    redirectWithError(
      studentId,
      t(
        "serverErrors.invalidConfirmationWord",
        {
          word:
            expectedConfirmationText,
        }
      )
    );
  }

  const [
    studentResponse,
    paymentsResponse,
    attendanceResponse,
    enrollmentsResponse,
    guardianLinksResponse,
    registrationDetailsResponse,
    courseSelectionsResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select(
        "id, first_name, last_name, is_active"
      )
      .eq("id", studentId)
      .maybeSingle(),

    supabaseAdmin
      .from("payments")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", studentId),

    supabaseAdmin
      .from("attendance_records")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", studentId),

    supabaseAdmin
      .from("enrollments")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", studentId),

    supabaseAdmin
      .from("student_guardians")
      .select("student_id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", studentId),

    supabaseAdmin
      .from(
        "student_registration_details"
      )
      .select("student_id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", studentId),

    supabaseAdmin
      .from(
        "student_course_selections"
      )
      .select("student_id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", studentId),
  ]);

  const validationError =
    studentResponse.error ||
    paymentsResponse.error ||
    attendanceResponse.error ||
    enrollmentsResponse.error ||
    guardianLinksResponse.error ||
    registrationDetailsResponse.error ||
    courseSelectionsResponse.error;

  if (validationError) {
    console.error(
      "[Öğrenci kalıcı silme ön kontrol hatası]",
      {
        studentError:
          studentResponse.error,
        paymentsError:
          paymentsResponse.error,
        attendanceError:
          attendanceResponse.error,
        enrollmentsError:
          enrollmentsResponse.error,
        guardianLinksError:
          guardianLinksResponse.error,
        registrationDetailsError:
          registrationDetailsResponse.error,
        courseSelectionsError:
          courseSelectionsResponse.error,
      }
    );

    redirectWithError(
      studentId,
      t(
        "serverErrors.relationsValidationFailed"
      )
    );
  }

  const student =
    studentResponse.data;

  if (!student) {
    redirect("/ogrenciler");
  }

  const paymentCount =
    paymentsResponse.count ?? 0;

  const attendanceCount =
    attendanceResponse.count ?? 0;

  if (
    paymentCount > 0 ||
    attendanceCount > 0
  ) {
    redirectWithError(
      studentId,
      t(
        "serverErrors.protectedHistory"
      )
    );
  }

  const deleteCourseSelectionsResponse =
    await supabaseAdmin
      .from(
        "student_course_selections"
      )
      .delete()
      .eq("student_id", studentId);

  if (
    deleteCourseSelectionsResponse.error
  ) {
    console.error(
      "[Öğrenci eğitim seçimleri silinemedi]",
      deleteCourseSelectionsResponse.error
    );

    redirectWithError(
      studentId,
      t(
        "serverErrors.courseSelectionsDeleteFailed"
      )
    );
  }

  const deleteRegistrationDetailsResponse =
    await supabaseAdmin
      .from(
        "student_registration_details"
      )
      .delete()
      .eq("student_id", studentId);

  if (
    deleteRegistrationDetailsResponse.error
  ) {
    console.error(
      "[Öğrenci kayıt detayları silinemedi]",
      deleteRegistrationDetailsResponse.error
    );

    redirectWithError(
      studentId,
      t(
        "serverErrors.registrationDetailsDeleteFailed"
      )
    );
  }

  const deleteGuardianLinksResponse =
    await supabaseAdmin
      .from("student_guardians")
      .delete()
      .eq("student_id", studentId);

  if (
    deleteGuardianLinksResponse.error
  ) {
    console.error(
      "[Öğrenci veli bağlantıları silinemedi]",
      deleteGuardianLinksResponse.error
    );

    redirectWithError(
      studentId,
      t(
        "serverErrors.guardianLinksDeleteFailed"
      )
    );
  }

  const deleteEnrollmentsResponse =
    await supabaseAdmin
      .from("enrollments")
      .delete()
      .eq("student_id", studentId);

  if (
    deleteEnrollmentsResponse.error
  ) {
    console.error(
      "[Öğrenci eğitim kayıtları silinemedi]",
      deleteEnrollmentsResponse.error
    );

    redirectWithError(
      studentId,
      t(
        "serverErrors.enrollmentsDeleteFailed"
      )
    );
  }

  const {
    data: deletedStudent,
    error: studentDeleteError,
  } = await supabaseAdmin
    .from("students")
    .delete()
    .eq("id", studentId)
    .select("id")
    .maybeSingle();

  if (
    studentDeleteError ||
    !deletedStudent
  ) {
    console.error(
      "[Öğrenci tamamen silinemedi]",
      studentDeleteError
    );

    redirectWithError(
      studentId,
      t(
        "serverErrors.studentDeleteFailed"
      )
    );
  }

  try {
    await createAuditLog({
      actorUserId: currentUser.id,
      action:
        "student_permanently_deleted",
      entityType: "student",
      entityId: studentId,
      summary: `Öğrenci kalıcı olarak silindi: ${student.first_name} ${student.last_name}.`,
      metadata: {
        student_id: studentId,
        student_name:
          `${student.first_name} ${student.last_name}`.trim(),
        was_active:
          student.is_active,
        deleted_enrollment_count:
          enrollmentsResponse.count ??
          0,
        deleted_guardian_link_count:
          guardianLinksResponse.count ??
          0,
        deleted_registration_detail_count:
          registrationDetailsResponse.count ??
          0,
        deleted_course_selection_count:
          courseSelectionsResponse.count ??
          0,
      },
    });
  } catch (auditError) {
    console.error(
      "[Kalıcı öğrenci silme audit kaydı oluşturulamadı]",
      auditError
    );
  }

  revalidateStudentRelatedPaths(
    studentId
  );

  redirect(
    "/ogrenciler?success=student-deleted"
  );
}

export async function archiveStudentInstead(
  formData: FormData
) {
  const [
    currentUser,
    t,
  ] = await Promise.all([
    requireAnyRole("admin"),
    getTranslations("Students.delete"),
  ]);

  const studentId = getStringValue(
    formData,
    "studentId"
  );

  if (!studentId) {
    redirect("/ogrenciler");
  }

  const reason = getStringValue(
    formData,
    "inactiveReason"
  );

  const confirmed =
    getStringValue(
      formData,
      "confirmArchive"
    ) === "yes";

  if (
    reason.length < 10 ||
    reason.length > 500
  ) {
    redirectWithError(
      studentId,
      t(
        "serverErrors.invalidArchiveReason"
      )
    );
  }

  if (!confirmed) {
    redirectWithError(
      studentId,
      t(
        "serverErrors.archiveConfirmationRequired"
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
        "id, first_name, last_name, is_active"
      )
      .eq("id", studentId)
      .maybeSingle(),

    supabaseAdmin
      .from("enrollments")
      .select(
        "id, class_id, course_id, start_date"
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
      "[Silme ekranı arşivleme ön kontrol hatası]",
      {
        studentError:
          studentResponse.error,
        activeEnrollmentError:
          activeEnrollmentsResponse.error,
      }
    );

    redirectWithError(
      studentId,
      t(
        "serverErrors.archiveValidationFailed"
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
    redirectWithError(
      studentId,
      t(
        "serverErrors.multipleActiveEnrollments"
      )
    );
  }

  const inactiveAt =
    getTodayInBerlin();

  const {
    error: deactivateError,
  } = await supabaseAdmin.rpc(
    "deactivate_student",
    {
      p_student_id: studentId,
      p_inactive_date: inactiveAt,
      p_reason: reason,
      p_actor_user_id:
        currentUser.id,
    }
  );

  if (deactivateError) {
    console.error(
      "[Öğrenci arşivlenemedi]",
      {
        code: deactivateError.code,
        message:
          deactivateError.message,
        details:
          deactivateError.details,
        hint: deactivateError.hint,
      }
    );

    redirectWithError(
      studentId,
      t(
        "serverErrors.archiveFailed"
      )
    );
  }

  const activeEnrollment =
    activeEnrollments[0] ?? null;

  try {
    await createAuditLog({
      actorUserId: currentUser.id,
      action:
        "student_archived_from_delete_check",
      entityType: "student",
      entityId: studentId,
      summary: `Öğrenci silme kontrolünden pasife alındı: ${student.first_name} ${student.last_name}.`,
      metadata: {
        inactive_date: inactiveAt,
        reason,
        previous_enrollment_id:
          activeEnrollment?.id ??
          null,
        previous_class_id:
          activeEnrollment?.class_id ??
          null,
        previous_course_id:
          activeEnrollment?.course_id ??
          null,
      },
    });
  } catch (auditError) {
    console.error(
      "[Öğrenci arşivleme audit kaydı oluşturulamadı]",
      auditError
    );
  }

  revalidateStudentRelatedPaths(
    studentId
  );

  if (activeEnrollment?.class_id) {
    revalidatePath(
      `/siniflar/${activeEnrollment.class_id}`
    );
  }

  redirect(
    `/ogrenciler/${studentId}?success=student-archived`
  );
}

function revalidateStudentRelatedPaths(
  studentId: string
) {
  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/ogrenciler");
  revalidatePath(
    `/ogrenciler/${studentId}`
  );
  revalidatePath(
    `/ogrenciler/${studentId}/sil`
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
}