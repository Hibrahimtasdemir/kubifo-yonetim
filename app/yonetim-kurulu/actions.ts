"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

function redirectToBoardPage(message: string): never {
  redirect(`/yonetim-kurulu?error=${encodeURIComponent(message)}`);
}

function redirectToBoardPageWithSuccess(success: string): never {
  redirect(`/yonetim-kurulu?success=${encodeURIComponent(success)}`);
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T12:00:00`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function parseInteger(value: string, fallback: number) {
  if (!value) {
    return fallback;
  }

  const parsedValue = Number(value);

  return Number.isInteger(parsedValue) && Number.isFinite(parsedValue)
    ? parsedValue
    : null;
}

export async function createBoardPosition(formData: FormData) {
  await requireAnyRole("admin");

  const title = getTextValue(formData, "title");
  const responsibilities = getTextValue(formData, "responsibilities");
  const description = getTextValue(formData, "description");

  const hierarchyLevel = parseInteger(
    getTextValue(formData, "hierarchyLevel"),
    2
  );

  const sortOrder = parseInteger(getTextValue(formData, "sortOrder"), 0);

  if (!title || !responsibilities) {
    redirectToBoardPage("Görev unvanı ve sorumluluk açıklaması zorunludur.");
  }

  if (
    hierarchyLevel === null ||
    hierarchyLevel < 1 ||
    hierarchyLevel > 10 ||
    sortOrder === null
  ) {
    redirectToBoardPage("Görev seviyesi veya sıralama bilgisi geçerli değil.");
  }

  const { error } = await supabaseAdmin.from("board_positions").insert({
    title,
    responsibilities,
    description: description || null,
    hierarchy_level: hierarchyLevel,
    sort_order: sortOrder,
    is_active: true,
  });

  if (error) {
    console.error("[Yönetim görevi oluşturma hatası]", error);

    if (error.code === "23505") {
      redirectToBoardPage("Bu görev unvanı zaten kayıtlı.");
    }

    redirectToBoardPage("Görev kaydedilemedi.");
  }

  revalidatePath("/yonetim-kurulu");

  redirectToBoardPageWithSuccess("position-created");
}

export async function createBoardMember(formData: FormData) {
  await requireAnyRole("admin");

  const fullName = getTextValue(formData, "fullName");
  const phone = getTextValue(formData, "phone");
  const email = getTextValue(formData, "email");
  const note = getTextValue(formData, "note");

  if (!fullName) {
    redirectToBoardPage("Üyenin ad soyad bilgisi zorunludur.");
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    redirectToBoardPage("Geçerli bir e-posta adresi girin.");
  }

  const { data: existingMember, error: existingMemberError } =
    await supabaseAdmin
      .from("board_members")
      .select("id")
      .eq("full_name", fullName)
      .maybeSingle();

  if (existingMemberError) {
    console.error("[Yönetim üyesi kontrol hatası]", existingMemberError);
    redirectToBoardPage("Üye kontrolü yapılamadı.");
  }

  if (existingMember) {
    redirectToBoardPage("Bu isimde bir yönetim üyesi zaten kayıtlı.");
  }

  const { error } = await supabaseAdmin.from("board_members").insert({
    full_name: fullName,
    phone: phone || null,
    email: email || null,
    note: note || null,
    is_active: true,
  });

  if (error) {
    console.error("[Yönetim üyesi oluşturma hatası]", error);
    redirectToBoardPage("Yönetim üyesi kaydedilemedi.");
  }

  revalidatePath("/yonetim-kurulu");

  redirectToBoardPageWithSuccess("member-created");
}

export async function createBoardAssignment(formData: FormData) {
  await requireAnyRole("admin");

  const positionId = getTextValue(formData, "positionId");
  const memberId = getTextValue(formData, "memberId");
  const startDate = getTextValue(formData, "startDate");
  const note = getTextValue(formData, "assignmentNote");

  if (!positionId || !memberId || !startDate || !isValidDate(startDate)) {
    redirectToBoardPage(
      "Görev, üye ve geçerli başlangıç tarihi bilgileri zorunludur."
    );
  }

  const { data: activeAssignment, error: activeAssignmentError } =
    await supabaseAdmin
      .from("board_assignments")
      .select("id")
      .eq("position_id", positionId)
      .is("end_date", null)
      .maybeSingle();

  if (activeAssignmentError) {
    console.error("[Aktif görev kontrol hatası]", activeAssignmentError);
    redirectToBoardPage("Görev ataması kontrol edilemedi.");
  }

  if (activeAssignment) {
    redirectToBoardPage(
      "Bu görev için hâlihazırda aktif bir kişi atanmış. Önce mevcut görevi sonlandırmalısın."
    );
  }

  const { error } = await supabaseAdmin.from("board_assignments").insert({
    position_id: positionId,
    member_id: memberId,
    start_date: startDate,
    note: note || null,
  });

  if (error) {
    console.error("[Yönetim görevlendirme hatası]", error);

    if (error.code === "23505") {
      redirectToBoardPage(
        "Bu görev için hâlihazırda aktif bir kişi atanmış."
      );
    }

    redirectToBoardPage("Görev ataması kaydedilemedi.");
  }

  revalidatePath("/yonetim-kurulu");

  redirectToBoardPageWithSuccess("assignment-created");
  
}
function redirectToEndAssignmentPage(
  assignmentId: string,
  message: string
): never {
  redirect(
    `/yonetim-kurulu/atamalar/${assignmentId}/sonlandir?error=${encodeURIComponent(
      message
    )}`
  );
}

export async function endBoardAssignment(formData: FormData) {
  await requireAnyRole("admin");

  const assignmentId = getTextValue(formData, "assignmentId");
  const endDate = getTextValue(formData, "endDate");
  const terminationNote = getTextValue(formData, "terminationNote");

  if (!assignmentId || !endDate || !isValidDate(endDate)) {
    redirectToEndAssignmentPage(
      assignmentId,
      "Geçerli bir görev bitiş tarihi zorunludur."
    );
  }

  const { data: assignment, error: assignmentError } = await supabaseAdmin
    .from("board_assignments")
    .select("id, start_date, note")
    .eq("id", assignmentId)
    .is("end_date", null)
    .maybeSingle();

  if (assignmentError || !assignment) {
    console.error("[Yönetim görevi sonlandırma kontrol hatası]", {
      assignmentError,
    });

    redirectToEndAssignmentPage(
      assignmentId,
      "Bu görev bulunamadı veya daha önce sonlandırılmış."
    );
  }

  if (endDate < assignment.start_date) {
    redirectToEndAssignmentPage(
      assignmentId,
      "Görev bitiş tarihi, başlangıç tarihinden önce olamaz."
    );
  }

  const updatedNote = [
    assignment.note?.trim(),
    terminationNote
      ? `Görev sonlandırma notu (${endDate}): ${terminationNote}`
      : `Görev ${endDate} tarihinde sonlandırıldı.`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const { error } = await supabaseAdmin
    .from("board_assignments")
    .update({
      end_date: endDate,
      note: updatedNote,
    })
    .eq("id", assignmentId)
    .is("end_date", null);

  if (error) {
    console.error("[Yönetim görevi sonlandırma hatası]", error);

    redirectToEndAssignmentPage(
      assignmentId,
      "Görev sonlandırılamadı. Lütfen tekrar deneyin."
    );
  }

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/yonetim-kurulu");

  redirect("/yonetim-kurulu?success=assignment-ended");
}
