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

type PermanentDeleteResult = {
  deleted: boolean;
  reason: string;
  protected_history_count?: number;
  payment_count?: number;
  attendance_count?: number;
  sepa_mandate_count?: number;
  learning_assessment_count?: number;
  memorization_progress_count?: number;
  quran_stage_progress_count?: number;
  quran_reading_profile_count?: number;
  quran_reading_log_count?: number;
  tajweed_progress_count?: number;
  family_campaign_progress_count?: number;
  deleted_enrollment_count?: number;
  deleted_guardian_link_count?: number;
  deleted_registration_detail_count?: number;
  deleted_course_selection_count?: number;
  deleted_orphan_guardian_count?: number;
  preserved_guardian_count?: number;
  orphan_guardian_count?: number;
};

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

function isPermanentDeleteResult(
  value: unknown
): value is PermanentDeleteResult {
  if (
    typeof value !== "object" ||
    value === null
  ) {
    return false;
  }

  const result = value as Record<
    string,
    unknown
  >;

  return (
    typeof result.deleted ===
      "boolean" &&
    typeof result.reason === "string"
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

  const {
    data: student,
    error: studentError,
  } = await supabaseAdmin
    .from("students")
    .select(
      "id, first_name, last_name, is_active"
    )
    .eq("id", studentId)
    .maybeSingle();

  if (studentError) {
    console.error(
      "[Kalıcı silinecek öğrenci alınamadı]",
      {
        message: studentError.message,
        code: studentError.code,
      }
    );

    redirectWithError(
      studentId,
      t(
        "serverErrors.relationsValidationFailed"
      )
    );
  }

  if (!student) {
    redirect("/ogrenciler");
  }

  const {
    data: rawDeleteResult,
    error: deleteError,
  } = await supabaseAdmin.rpc(
    "delete_student_permanently_atomic",
    {
      p_student_id: studentId,
    }
  );

  if (deleteError) {
    console.error(
      "[Öğrenci atomik olarak tamamen silinemedi]",
      {
        code: deleteError.code,
        message: deleteError.message,
        details: deleteError.details,
        hint: deleteError.hint,
      }
    );

    redirectWithError(
      studentId,
      t(
        "serverErrors.studentDeleteFailed"
      )
    );
  }

  if (
    !isPermanentDeleteResult(
      rawDeleteResult
    )
  ) {
    console.error(
      "[Öğrenci kalıcı silme RPC geçersiz sonuç döndürdü]",
      rawDeleteResult
    );

    redirectWithError(
      studentId,
      t(
        "serverErrors.studentDeleteFailed"
      )
    );
  }

  if (!rawDeleteResult.deleted) {
    if (
      rawDeleteResult.reason ===
      "protected_history"
    ) {
      redirectWithError(
        studentId,
        t(
          "serverErrors.protectedHistory"
        )
      );
    }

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
      summary:
        "Öğrenci kaydı kalıcı olarak silindi.",
      metadata: {
        student_id: studentId,
        was_active:
          student.is_active,
        deletion_mode:
          "atomic_hard_delete",
        deleted_enrollment_count:
          rawDeleteResult.deleted_enrollment_count ??
          0,
        deleted_guardian_link_count:
          rawDeleteResult.deleted_guardian_link_count ??
          0,
        deleted_registration_detail_count:
          rawDeleteResult.deleted_registration_detail_count ??
          0,
        deleted_course_selection_count:
          rawDeleteResult.deleted_course_selection_count ??
          0,
        deleted_orphan_guardian_count:
          rawDeleteResult.deleted_orphan_guardian_count ??
          0,
        preserved_guardian_count:
          rawDeleteResult.preserved_guardian_count ??
          0,
        orphan_guardian_count:
          rawDeleteResult.orphan_guardian_count ??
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