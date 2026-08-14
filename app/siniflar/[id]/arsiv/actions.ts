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
      .select("id", { count: "exact", head: true })
      .eq("class_id", classId)
      .eq("is_active", true),

    supabaseAdmin
      .from("class_teacher_assignments")
      .select("id", { count: "exact", head: true })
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

  const enrollmentCount = enrollmentsResponse.count ?? 0;
  const assignmentCount = assignmentsResponse.count ?? 0;

  const { error: archiveError } = await supabaseAdmin.rpc(
    "archive_class_room_atomic",
    {
      p_class_id: classId,
      p_transfer_mode: transferMode,
      p_target_class_id:
        transferMode === "transfer" ? targetClassId : null,
    }
  );

  if (archiveError) {
    console.error("[Sınıf atomik olarak arşive alınamadı]", {
      message: archiveError.message,
      code: archiveError.code,
      details: archiveError.details,
      hint: archiveError.hint,
    });

    redirectWithError(
      classId,
      "Sınıf arşive alınamadı. Hiçbir kısmi değişiklik kaydedilmedi; lütfen tekrar dene."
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