"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";
import { get24HourTimeFromForm } from "@/lib/time";

function getStringValue(formData: FormData, key: string) {
  const value = formData.get(key);

  return typeof value === "string" ? value.trim() : "";
}

const VALID_MEETING_DAYS = new Set([
  "Pazartesi",
  "Salı",
  "Çarşamba",
  "Perşembe",
  "Cuma",
  "Cumartesi",
  "Pazar",
]);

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
  const startTime = get24HourTimeFromForm(formData, "startTime");
  const endTime = get24HourTimeFromForm(formData, "endTime");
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

  if (!VALID_MEETING_DAYS.has(meetingDay)) {
    redirectToEditPageWithError(
      classId,
      "Geçerli ve belirli bir ders günü seçmelisin."
    );
  }

  if (!startTime || !endTime) {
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

  const { data: updatedClass, error: updateError } = await supabaseAdmin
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
    .eq("id", classId)
    .eq("is_active", true)
    .select("id")
    .maybeSingle();

  if (updateError || !updatedClass) {
    console.error("[Sınıf güncellenemedi]", {
      message: updateError?.message,
      code: updateError?.code,
      details: updateError?.details,
      hint: updateError?.hint,
      classFound: Boolean(updatedClass),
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