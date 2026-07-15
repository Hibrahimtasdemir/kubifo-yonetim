"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";

function getStringValue(formData: FormData, key: string) {
  const value = formData.get(key);

  return typeof value === "string" ? value.trim() : "";
}

function redirectWithError(classId: string, message: string): never {
  redirect(
    `/siniflar/${classId}/arsivle?error=${encodeURIComponent(message)}`
  );
}

export async function archiveClassRoom(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const classId = getStringValue(formData, "classId");
  const transferMode = getStringValue(formData, "transferMode");
  const targetClassId = getStringValue(formData, "targetClassId");
  const confirmed = formData.get("confirmArchive") === "on";

  if (!classId) {
    redirect("/siniflar");
  }

  if (!confirmed) {
    redirectWithError(
      classId,
      "Sınıfı arşive almak için onay kutusunu işaretlemelisin."
    );
  }

  if (!["unassign", "transfer"].includes(transferMode)) {
    redirectWithError(
      classId,
      "Öğrencilerin nasıl taşınacağını seçmelisin."
    );
  }

  if (transferMode === "transfer" && !targetClassId) {
    redirectWithError(
      classId,
      "Öğrencilerin aktarılacağı hedef sınıfı seçmelisin."
    );
  }

  if (targetClassId === classId) {
    redirectWithError(
      classId,
      "Kaynak sınıf ile hedef sınıf aynı olamaz."
    );
  }

  const { data: classRoom, error: classError } = await supabaseAdmin
    .from("classes")
    .select("id, name, is_active")
    .eq("id", classId)
    .maybeSingle();

  if (classError || !classRoom || !classRoom.is_active) {
    console.error("[Arşivlenecek sınıf bulunamadı]", {
      message: classError?.message,
      code: classError?.code,
    });

    redirect("/siniflar?error=class-not-found");
  }

  let targetClassName: string | null = null;

  if (transferMode === "transfer") {
    const { data: targetClass, error: targetClassError } =
      await supabaseAdmin
        .from("classes")
        .select("id, name, is_active")
        .eq("id", targetClassId)
        .maybeSingle();

    if (
      targetClassError ||
      !targetClass ||
      !targetClass.is_active
    ) {
      console.error("[Hedef sınıf bulunamadı]", {
        message: targetClassError?.message,
        code: targetClassError?.code,
      });

      redirectWithError(
        classId,
        "Seçilen hedef sınıf bulunamadı veya aktif değil."
      );
    }

    targetClassName = targetClass.name;
  }

  const [enrollmentsResponse, assignmentsResponse] = await Promise.all([
    supabaseAdmin
      .from("enrollments")
      .select("id, student_id")
      .eq("class_id", classId)
      .eq("is_active", true),

    supabaseAdmin
      .from("class_teacher_assignments")
      .select("id, teacher_id")
      .eq("class_id", classId)
      .eq("is_active", true),
  ]);

  if (enrollmentsResponse.error || assignmentsResponse.error) {
    console.error("[Sınıf arşivleme ön kontrol hatası]", {
      enrollmentsError: enrollmentsResponse.error,
      assignmentsError: assignmentsResponse.error,
    });

    redirectWithError(
      classId,
      "Sınıfa bağlı öğrenci veya öğretmen kayıtları kontrol edilemedi."
    );
  }

  const enrollmentCount = enrollmentsResponse.data?.length ?? 0;
  const assignmentCount = assignmentsResponse.data?.length ?? 0;

  if (enrollmentCount > 0) {
    const enrollmentUpdateResponse = await supabaseAdmin
      .from("enrollments")
      .update({
        class_id:
          transferMode === "transfer" ? targetClassId : null,
      })
      .eq("class_id", classId)
      .eq("is_active", true);

    if (enrollmentUpdateResponse.error) {
      console.error("[Sınıf öğrencileri aktarılamadı]", {
        message: enrollmentUpdateResponse.error.message,
        code: enrollmentUpdateResponse.error.code,
      });

      redirectWithError(
        classId,
        "Sınıfa bağlı öğrenciler aktarılamadı."
      );
    }
  }

  if (assignmentCount > 0) {
    const assignmentUpdateResponse = await supabaseAdmin
      .from("class_teacher_assignments")
      .update({
        is_active: false,
      })
      .eq("class_id", classId)
      .eq("is_active", true);

    if (assignmentUpdateResponse.error) {
      console.error("[Sınıf öğretmen atamaları kapatılamadı]", {
        message: assignmentUpdateResponse.error.message,
        code: assignmentUpdateResponse.error.code,
      });

      redirectWithError(
        classId,
        "Sınıfın öğretmen atamaları pasife alınamadı."
      );
    }
  }

  const classUpdateResponse = await supabaseAdmin
    .from("classes")
    .update({
      is_active: false,
    })
    .eq("id", classId)
    .eq("is_active", true);

  if (classUpdateResponse.error) {
    console.error("[Sınıf arşive alınamadı]", {
      message: classUpdateResponse.error.message,
      code: classUpdateResponse.error.code,
    });

    redirectWithError(
      classId,
      "Sınıf arşive alınamadı. Lütfen tekrar dene."
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "class_archived",
    entityType: "class",
    entityId: classId,
    summary: `Sınıf arşive alındı: ${classRoom.name}.`,
    metadata: {
      class_name: classRoom.name,
      transfer_mode: transferMode,
      target_class_id:
        transferMode === "transfer" ? targetClassId : null,
      target_class_name: targetClassName,
      transferred_student_count: enrollmentCount,
      deactivated_teacher_assignment_count: assignmentCount,
    },
  });

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/siniflar");
  revalidatePath("/siniflar/arsiv");
  revalidatePath("/ogrenciler");
  revalidatePath(`/siniflar/${classId}`);
  revalidatePath("/islem-gecmisi");

  if (transferMode === "transfer" && targetClassId) {
    revalidatePath(`/siniflar/${targetClassId}`);
  }

  redirect("/siniflar?success=class-archived");
}