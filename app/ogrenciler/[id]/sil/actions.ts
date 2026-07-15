"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

function getStringValue(formData: FormData, key: string) {
  const value = formData.get(key);

  return typeof value === "string" ? value.trim() : "";
}

function getTodayDate() {
  return new Date().toISOString().slice(0, 10);
}

function redirectWithError(studentId: string, message: string) {
  redirect(
    `/ogrenciler/${studentId}/sil?error=${encodeURIComponent(message)}`
  );
}

export async function deleteStudentPermanently(formData: FormData) {
  await requireAnyRole("admin");

  const studentId = getStringValue(formData, "studentId");
  const confirmed = formData.get("confirmDelete") === "on";

  if (!studentId) {
    redirect("/ogrenciler");
  }

  if (!confirmed) {
    redirectWithError(
      studentId,
      "Öğrenciyi tamamen silmek için onay kutusunu işaretlemelisin."
    );
  }

  const [studentResponse, paymentsResponse, attendanceResponse] =
    await Promise.all([
      supabaseAdmin
        .from("students")
        .select("id")
        .eq("id", studentId)
        .maybeSingle(),

      supabaseAdmin
  .from("payments")
  .select("id")
  .eq("student_id", studentId),

supabaseAdmin
  .from("attendance_records")
  .select("id")
  .eq("student_id", studentId),
    ]);

  if (studentResponse.error || !studentResponse.data) {
    redirect("/ogrenciler?error=student-not-found");
  }

  if (paymentsResponse.error || attendanceResponse.error) {
    console.error("[Öğrenci silme kontrolü yapılamadı]", {
      paymentsError: paymentsResponse.error,
      attendanceError: attendanceResponse.error,
    });

    redirectWithError(
      studentId,
      "Öğrencinin bağlı kayıtları kontrol edilemedi. Lütfen tekrar dene."
    );
  }

const paymentCount = paymentsResponse.data?.length ?? 0;
const attendanceCount = attendanceResponse.data?.length ?? 0;

  if (paymentCount > 0 || attendanceCount > 0) {
    redirectWithError(
      studentId,
      "Bu öğrencinin ödeme veya yoklama geçmişi olduğu için tamamen silinemez. Bunun yerine pasife alınmalıdır."
    );
  }

  const guardianLinksDeleteResponse = await supabaseAdmin
    .from("student_guardians")
    .delete()
    .eq("student_id", studentId);

  if (guardianLinksDeleteResponse.error) {
    console.error("[Öğrenci veli bağlantıları silinemedi]", {
      message: guardianLinksDeleteResponse.error.message,
      code: guardianLinksDeleteResponse.error.code,
    });

    redirectWithError(
      studentId,
      "Öğrencinin veli bağlantıları silinemedi."
    );
  }

  const enrollmentsDeleteResponse = await supabaseAdmin
    .from("enrollments")
    .delete()
    .eq("student_id", studentId);

  if (enrollmentsDeleteResponse.error) {
    console.error("[Öğrenci kurs/sınıf kayıtları silinemedi]", {
      message: enrollmentsDeleteResponse.error.message,
      code: enrollmentsDeleteResponse.error.code,
    });

    redirectWithError(
      studentId,
      "Öğrencinin sınıf/kurs kayıtları silinemedi."
    );
  }

  const studentDeleteResponse = await supabaseAdmin
    .from("students")
    .delete()
    .eq("id", studentId);

  if (studentDeleteResponse.error) {
  console.error("[Öğrenci tamamen silinemedi]", {
    message: studentDeleteResponse.error.message,
    code: studentDeleteResponse.error.code,
  });

  redirectWithError(
    studentId,
    "Öğrenci tamamen silinemedi. Lütfen tekrar dene."
  );
}

revalidatePath("/");
revalidatePath("/dashboard");
revalidatePath("/ogrenciler");
revalidatePath(`/ogrenciler/${studentId}`);
revalidatePath("/siniflar");
revalidatePath("/islem-gecmisi");

redirect("/ogrenciler?success=student-deleted");
}

export async function archiveStudentInstead(formData: FormData) {
  await requireAnyRole("admin");

  const studentId = getStringValue(formData, "studentId");
  const reason =
    getStringValue(formData, "inactiveReason") ||
    "Silme kontrolü sonucunda arşivlendi.";

  if (!studentId) {
    redirect("/ogrenciler");
  }

  const inactiveAt = getTodayDate();

  const [studentResponse, enrollmentsResponse] = await Promise.all([
    supabaseAdmin
      .from("students")
      .update({
        is_active: false,
        inactive_at: inactiveAt,
        inactive_reason: reason,
      })
      .eq("id", studentId),

    supabaseAdmin
      .from("enrollments")
      .update({
        is_active: false,
        end_date: inactiveAt,
      })
      .eq("student_id", studentId)
      .eq("is_active", true),
  ]);

  if (studentResponse.error || enrollmentsResponse.error) {
  console.error("[Öğrenci arşivlenemedi]", {
    studentError: studentResponse.error,
    enrollmentsError: enrollmentsResponse.error,
  });

  redirectWithError(
    studentId,
    "Öğrenci pasife alınamadı. Lütfen tekrar dene."
  );
}

revalidatePath("/");
revalidatePath("/dashboard");
revalidatePath("/ogrenciler");
revalidatePath(`/ogrenciler/${studentId}`);
revalidatePath("/siniflar");
revalidatePath("/islem-gecmisi");

redirect(`/ogrenciler/${studentId}?success=student-archived`);
}