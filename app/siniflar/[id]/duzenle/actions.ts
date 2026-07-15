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

function isValidTime(value: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function redirectToEditPageWithError(
  classId: string,
  message: string
): never {
  redirect(
    `/siniflar/${classId}/duzenle?error=${encodeURIComponent(message)}`
  );
}

export async function updateClassRoom(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const classId = getStringValue(formData, "classId");
  const name = getStringValue(formData, "name");
  const academicYear = getStringValue(formData, "academicYear");
  const meetingDay = getStringValue(formData, "meetingDay");
  const startTime = getStringValue(formData, "startTime");
  const endTime = getStringValue(formData, "endTime");
  const room = getStringValue(formData, "room");
  const notes = getStringValue(formData, "notes");

  if (!classId) {
    redirect("/siniflar");
  }

  if (!name) {
    redirectToEditPageWithError(
      classId,
      "Sınıf adı boş bırakılamaz."
    );
  }

  if (!academicYear) {
    redirectToEditPageWithError(
      classId,
      "Akademik yıl boş bırakılamaz."
    );
  }

  if (!meetingDay) {
    redirectToEditPageWithError(
      classId,
      "Ders günü boş bırakılamaz."
    );
  }

  if (!isValidTime(startTime) || !isValidTime(endTime)) {
    redirectToEditPageWithError(
      classId,
      "Başlangıç ve bitiş saati geçerli olmalıdır."
    );
  }

  if (startTime >= endTime) {
    redirectToEditPageWithError(
      classId,
      "Bitiş saati başlangıç saatinden sonra olmalıdır."
    );
  }

  const { data: existingClass, error: existingClassError } =
    await supabaseAdmin
      .from("classes")
      .select(
        "id, name, academic_year, meeting_day, start_time, end_time, room, notes, is_active"
      )
      .eq("id", classId)
      .maybeSingle();

  if (
    existingClassError ||
    !existingClass ||
    !existingClass.is_active
  ) {
    console.error("[Güncellenecek sınıf bulunamadı]", {
      message: existingClassError?.message,
      code: existingClassError?.code,
    });

    redirect("/siniflar?error=class-not-found");
  }

  const { error: updateError } = await supabaseAdmin
    .from("classes")
    .update({
      name,
      academic_year: academicYear,
      meeting_day: meetingDay,
      start_time: startTime,
      end_time: endTime,
      room: room || null,
      notes: notes || null,
    })
    .eq("id", classId);

  if (updateError) {
    console.error("[Sınıf güncellenemedi]", {
      message: updateError.message,
      code: updateError.code,
      details: updateError.details,
      hint: updateError.hint,
    });

    redirectToEditPageWithError(
      classId,
      "Sınıf bilgileri güncellenemedi. Lütfen tekrar dene."
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "class_updated",
    entityType: "class",
    entityId: classId,
    summary: `Sınıf bilgileri güncellendi: ${name}.`,
    metadata: {
      previous: {
        name: existingClass.name,
        academic_year: existingClass.academic_year,
        meeting_day: existingClass.meeting_day,
        start_time: existingClass.start_time,
        end_time: existingClass.end_time,
        room: existingClass.room,
        notes: existingClass.notes,
      },
      updated: {
        name,
        academic_year: academicYear,
        meeting_day: meetingDay,
        start_time: startTime,
        end_time: endTime,
        room: room || null,
        notes: notes || null,
      },
    },
  });

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/siniflar");
  revalidatePath(`/siniflar/${classId}`);
  revalidatePath(`/siniflar/${classId}/duzenle`);
  revalidatePath("/islem-gecmisi");

  redirect(`/siniflar/${classId}?success=class-updated`);
}