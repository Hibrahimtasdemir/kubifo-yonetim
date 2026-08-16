"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { supabaseAdmin } from "@/lib/supabase/admin";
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

export async function createClassRoom(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const name = getStringValue(formData, "name");
  const academicYear = getStringValue(formData, "academicYear");
  const meetingDay = getStringValue(formData, "meetingDay");
  const startTime = get24HourTimeFromForm(formData, "startTime");
  const endTime = get24HourTimeFromForm(formData, "endTime");
  const room = getStringValue(formData, "room");
  const notes = getStringValue(formData, "notes");

  if (!name) {
    redirect("/siniflar/yeni?error=Sınıf adı boş bırakılamaz.");
  }

  if (!academicYear) {
    redirect("/siniflar/yeni?error=Akademik yıl boş bırakılamaz.");
  }

  if (!meetingDay) {
    redirect("/siniflar/yeni?error=Ders günü boş bırakılamaz.");
  }

  if (!VALID_MEETING_DAYS.has(meetingDay)) {
    redirect(
      "/siniflar/yeni?error=Geçerli ve belirli bir ders günü seçmelisin."
    );
  }

  if (!startTime || !endTime) {
    redirect(
      "/siniflar/yeni?error=Başlangıç ve bitiş saati geçerli olmalıdır."
    );
  }

  if (startTime >= endTime) {
    redirect(
      "/siniflar/yeni?error=Bitiş saati başlangıç saatinden sonra olmalıdır."
    );
  }

  const { data: classRoom, error } = await supabaseAdmin
    .from("classes")
    .insert({
      name,
      academic_year: academicYear,
      meeting_day: meetingDay,
      start_time: startTime,
      end_time: endTime,
      room: room || null,
      notes: notes || null,
      is_active: true,
    })
    .select("id")
    .single();

  if (error || !classRoom) {
    console.error("[Sınıf oluşturulamadı]", {
      message: error?.message,
      code: error?.code,
      details: error?.details,
      hint: error?.hint,
    });

    redirect(
      `/siniflar/yeni?error=${encodeURIComponent(
        "Sınıf oluşturulamadı. Lütfen tekrar dene."
      )}`
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "class_created",
    entityType: "class",
    entityId: classRoom.id,
    summary: `Sınıf oluşturuldu: ${name}.`,
    metadata: {
      class_name: name,
      academic_year: academicYear,
      meeting_day: meetingDay,
      start_time: startTime,
      end_time: endTime,
      room: room || null,
    },
  });

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/siniflar");
  revalidatePath("/islem-gecmisi");

  redirect("/siniflar?success=class-created");
}