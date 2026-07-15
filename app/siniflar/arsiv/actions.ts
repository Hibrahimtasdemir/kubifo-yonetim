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

export async function restoreArchivedClass(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const classId = getStringValue(formData, "classId");

  if (!classId) {
    redirect("/siniflar/arsiv?error=class-not-found");
  }

  const { data: classRoom, error: classError } = await supabaseAdmin
    .from("classes")
    .select("id, name, is_active")
    .eq("id", classId)
    .maybeSingle();

  if (classError || !classRoom) {
    console.error("[Aktifleştirilecek sınıf bulunamadı]", {
      message: classError?.message,
      code: classError?.code,
    });

    redirect("/siniflar/arsiv?error=class-not-found");
  }

  if (classRoom.is_active) {
    redirect("/siniflar/arsiv?error=class-already-active");
  }

  const { error: updateError } = await supabaseAdmin
    .from("classes")
    .update({
      is_active: true,
    })
    .eq("id", classId)
    .eq("is_active", false);

  if (updateError) {
    console.error("[Sınıf yeniden aktifleştirilemedi]", {
      message: updateError.message,
      code: updateError.code,
      details: updateError.details,
      hint: updateError.hint,
    });

    redirect("/siniflar/arsiv?error=class-restore-failed");
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "class_restored",
    entityType: "class",
    entityId: classId,
    summary: `Sınıf yeniden aktifleştirildi: ${classRoom.name}.`,
    metadata: {
      class_name: classRoom.name,
    },
  });

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/siniflar");
  revalidatePath("/siniflar/arsiv");
  revalidatePath(`/siniflar/${classId}`);
  revalidatePath(`/siniflar/${classId}/duzenle`);
  revalidatePath("/ogrenciler");
  revalidatePath("/islem-gecmisi");

  redirect(`/siniflar/${classId}?success=class-restored`);
}
export async function deleteArchivedClass(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const classId = getStringValue(formData, "classId");
  const confirmed = formData.get("confirmDelete") === "on";

  if (!classId) {
    redirect("/siniflar/arsiv?error=class-not-found");
  }

  if (!confirmed) {
    redirect(
      "/siniflar/arsiv?error=class-delete-confirmation-required"
    );
  }

  const { data: classRoom, error: classError } = await supabaseAdmin
    .from("classes")
    .select("id, name, is_active")
    .eq("id", classId)
    .maybeSingle();

  if (classError || !classRoom) {
    console.error("[Silinecek sınıf bulunamadı]", {
      message: classError?.message,
      code: classError?.code,
    });

    redirect("/siniflar/arsiv?error=class-not-found");
  }

  if (classRoom.is_active) {
    redirect("/siniflar/arsiv?error=class-must-be-archived");
  }

  const assignmentDeleteResponse = await supabaseAdmin
    .from("class_teacher_assignments")
    .delete()
    .eq("class_id", classId);

  if (assignmentDeleteResponse.error) {
    console.error("[Sınıf öğretmen bağlantıları silinemedi]", {
      message: assignmentDeleteResponse.error.message,
      code: assignmentDeleteResponse.error.code,
    });

    redirect(
      "/siniflar/arsiv?error=class-related-records-update-failed"
    );
  }

  const enrollmentUpdateResponse = await supabaseAdmin
    .from("enrollments")
    .update({
      class_id: null,
    })
    .eq("class_id", classId);

  if (enrollmentUpdateResponse.error) {
    console.error("[Sınıf enrollment bağlantıları kaldırılamadı]", {
      message: enrollmentUpdateResponse.error.message,
      code: enrollmentUpdateResponse.error.code,
    });

    redirect(
      "/siniflar/arsiv?error=class-related-records-update-failed"
    );
  }

  const classDeleteResponse = await supabaseAdmin
    .from("classes")
    .delete()
    .eq("id", classId)
    .eq("is_active", false);

  if (classDeleteResponse.error) {
    console.error("[Arşivlenmiş sınıf tamamen silinemedi]", {
      message: classDeleteResponse.error.message,
      code: classDeleteResponse.error.code,
      details: classDeleteResponse.error.details,
      hint: classDeleteResponse.error.hint,
    });

    redirect("/siniflar/arsiv?error=class-delete-failed");
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "class_deleted",
    entityType: "class",
    entityId: classId,
    summary: `Arşivlenmiş sınıf tamamen silindi: ${classRoom.name}.`,
    metadata: {
      class_name: classRoom.name,
    },
  });

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/siniflar");
  revalidatePath("/siniflar/arsiv");
  revalidatePath("/ogrenciler");
  revalidatePath("/islem-gecmisi");

  redirect("/siniflar/arsiv?success=class-deleted");
}