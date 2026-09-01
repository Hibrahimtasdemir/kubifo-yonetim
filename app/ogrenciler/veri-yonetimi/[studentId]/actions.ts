"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const REASON_CODES = new Set([
  "data_subject_request",
  "relationship_ended_review",
  "data_minimization_review",
]);

function textValue(
  formData: FormData,
  fieldName: string,
) {
  const value = formData.get(fieldName);
  return typeof value === "string"
    ? value.trim()
    : "";
}

function redirectToDetail(
  studentId: string,
  params: {
    success?: string;
    error?: string;
  },
): never {
  const query = new URLSearchParams();

  if (params.success) {
    query.set("success", params.success);
  }

  if (params.error) {
    query.set("error", params.error);
  }

  const suffix =
    query.size > 0
      ? `?${query.toString()}`
      : "";

  redirect(
    `/ogrenciler/veri-yonetimi/${studentId}${suffix}`,
  );
}

function revalidateStudentDataPaths(
  studentId: string,
) {
  revalidatePath("/ogrenciler");
  revalidatePath("/ogrenciler/veri-yonetimi");
  revalidatePath(
    `/ogrenciler/veri-yonetimi/${studentId}`,
  );
  revalidatePath(`/ogrenciler/${studentId}`);
  revalidatePath("/islem-gecmisi");
}

export async function anonymizeStudentProfile(
  formData: FormData,
) {
  const currentUser =
    await requireAnyRole("admin");

  const studentId =
    textValue(formData, "studentId");

  const reasonCode =
    textValue(formData, "reasonCode");

  const confirmed =
    formData.get("confirmAnonymization") === "on";

  if (
    !studentId ||
    !UUID_PATTERN.test(studentId)
  ) {
    redirect(
      "/ogrenciler/veri-yonetimi?error=invalid_request",
    );
  }

  if (!confirmed) {
    redirectToDetail(
      studentId,
      { error: "confirmation_required" },
    );
  }

  if (!REASON_CODES.has(reasonCode)) {
    redirectToDetail(
      studentId,
      { error: "invalid_reason" },
    );
  }

  const [
    studentResponse,
    activeEnrollmentResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select(
        "id, is_active, profile_data_erased",
      )
      .eq("id", studentId)
      .maybeSingle(),

    supabaseAdmin
      .from("enrollments")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", studentId)
      .eq("is_active", true),
  ]);

  if (
    studentResponse.error ||
    !studentResponse.data ||
    activeEnrollmentResponse.error
  ) {
    console.error(
      "[Öğrenci profil minimizasyon preflight hatası]",
      {
        studentId,
        studentError: studentResponse.error,
        activeEnrollmentError:
          activeEnrollmentResponse.error,
      },
    );

    redirectToDetail(
      studentId,
      { error: "anonymization_failed" },
    );
  }

  if (
    studentResponse.data.profile_data_erased
  ) {
    redirectToDetail(
      studentId,
      { error: "already_erased" },
    );
  }

  if (studentResponse.data.is_active) {
    redirectToDetail(
      studentId,
      { error: "active_student" },
    );
  }

  if (
    (activeEnrollmentResponse.count ?? 0) > 0
  ) {
    redirectToDetail(
      studentId,
      { error: "active_enrollment" },
    );
  }

  const rpcResponse =
    await supabaseAdmin.rpc(
      "anonymize_student_profile_atomic",
      {
        p_student_id: studentId,
        p_reason_code: reasonCode,
        p_actor_user_id: currentUser.id,
      },
    );

  if (rpcResponse.error) {
    console.error(
      "[Öğrenci profil minimizasyon RPC hatası]",
      {
        studentId,
        code: rpcResponse.error.code,
        message: rpcResponse.error.message,
      },
    );

    redirectToDetail(
      studentId,
      { error: "anonymization_failed" },
    );
  }

  revalidateStudentDataPaths(studentId);

  redirectToDetail(
    studentId,
    { success: "profile_erased" },
  );
}
