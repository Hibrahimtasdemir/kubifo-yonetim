"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";

type BoardPositionLookup = {
  id: string;
  title: string;
};

type BoardMemberLookup = {
  id: string;
  full_name: string;
};

type BoardAssignmentLookup = {
  id: string;
  start_date: string;
  note: string | null;
  position_id: string;
  member_id: string;
};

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
  const currentUser = await requireAnyRole("admin");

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

  const { data: position, error } = await supabaseAdmin
    .from("board_positions")
    .insert({
      title,
      responsibilities,
      description: description || null,
      hierarchy_level: hierarchyLevel,
      sort_order: sortOrder,
      is_active: true,
    })
    .select("id")
    .single();

  if (error || !position) {
    console.error("[Yönetim görevi oluşturma hatası]", error);

    if (error?.code === "23505") {
      redirectToBoardPage("Bu görev unvanı zaten kayıtlı.");
    }

    redirectToBoardPage("Görev kaydedilemedi.");
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "board_position_created",
    entityType: "board_position",
    entityId: position.id,
    summary: `Yeni yönetim görevi oluşturuldu: ${title}.`,
    metadata: {
      title,
      hierarchy_level: hierarchyLevel,
      sort_order: sortOrder,
    },
  });

  revalidatePath("/yonetim-kurulu");
  revalidatePath("/islem-gecmisi");

  redirectToBoardPageWithSuccess("position-created");
}

export async function createBoardMember(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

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

  const { data: member, error } = await supabaseAdmin
    .from("board_members")
    .insert({
      full_name: fullName,
      phone: phone || null,
      email: email || null,
      note: note || null,
      is_active: true,
    })
    .select("id")
    .single();

  if (error || !member) {
    console.error("[Yönetim üyesi oluşturma hatası]", error);
    redirectToBoardPage("Yönetim üyesi kaydedilemedi.");
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "board_member_created",
    entityType: "board_member",
    entityId: member.id,
    summary: `Yeni yönetim kurulu üyesi eklendi: ${fullName}.`,
    metadata: {
      full_name: fullName,
    },
  });

  revalidatePath("/yonetim-kurulu");
  revalidatePath("/islem-gecmisi");

  redirectToBoardPageWithSuccess("member-created");
}

export async function createBoardAssignment(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const positionId = getTextValue(formData, "positionId");
  const memberId = getTextValue(formData, "memberId");
  const startDate = getTextValue(formData, "startDate");
  const note = getTextValue(formData, "assignmentNote");

  if (!positionId || !memberId || !startDate || !isValidDate(startDate)) {
    redirectToBoardPage(
      "Görev, üye ve geçerli başlangıç tarihi bilgileri zorunludur."
    );
  }

  const [
    positionResponse,
    memberResponse,
    activeAssignmentResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("board_positions")
      .select("id, title")
      .eq("id", positionId)
      .eq("is_active", true)
      .maybeSingle(),

    supabaseAdmin
      .from("board_members")
      .select("id, full_name")
      .eq("id", memberId)
      .eq("is_active", true)
      .maybeSingle(),

    supabaseAdmin
      .from("board_assignments")
      .select("id")
      .eq("position_id", positionId)
      .is("end_date", null)
      .maybeSingle(),
  ]);

  const position =
    positionResponse.data as unknown as BoardPositionLookup | null;

  const member =
    memberResponse.data as unknown as BoardMemberLookup | null;

  if (positionResponse.error || !position) {
    console.error("[Yönetim görevi kontrol hatası]", positionResponse.error);
    redirectToBoardPage("Seçilen görev bulunamadı veya aktif değil.");
  }

  if (memberResponse.error || !member) {
    console.error("[Yönetim üyesi kontrol hatası]", memberResponse.error);
    redirectToBoardPage("Seçilen yönetim üyesi bulunamadı veya aktif değil.");
  }

  if (activeAssignmentResponse.error) {
    console.error(
      "[Aktif görev kontrol hatası]",
      activeAssignmentResponse.error
    );

    redirectToBoardPage("Görev ataması kontrol edilemedi.");
  }

  if (activeAssignmentResponse.data) {
    redirectToBoardPage(
      "Bu görev için hâlihazırda aktif bir kişi atanmış. Önce mevcut görevi sonlandırmalısın."
    );
  }

  const { data: assignment, error } = await supabaseAdmin
    .from("board_assignments")
    .insert({
      position_id: positionId,
      member_id: memberId,
      start_date: startDate,
      note: note || null,
    })
    .select("id")
    .single();

  if (error || !assignment) {
    console.error("[Yönetim görevlendirme hatası]", error);

    if (error?.code === "23505") {
      redirectToBoardPage(
        "Bu görev için hâlihazırda aktif bir kişi atanmış."
      );
    }

    redirectToBoardPage("Görev ataması kaydedilemedi.");
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "board_assignment_created",
    entityType: "board_assignment",
    entityId: assignment.id,
    summary: `Yönetim görevi atandı: ${position.title} — ${member.full_name}.`,
    metadata: {
      position_id: positionId,
      position_title: position.title,
      member_id: memberId,
      member_name: member.full_name,
      start_date: startDate,
    },
  });

  revalidatePath("/yonetim-kurulu");
  revalidatePath("/islem-gecmisi");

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
  const currentUser = await requireAnyRole("admin");

  const assignmentId = getTextValue(formData, "assignmentId");
  const endDate = getTextValue(formData, "endDate");
  const terminationNote = getTextValue(formData, "terminationNote");

  if (!assignmentId || !endDate || !isValidDate(endDate)) {
    redirectToEndAssignmentPage(
      assignmentId,
      "Geçerli bir görev bitiş tarihi zorunludur."
    );
  }

  const { data: assignmentData, error: assignmentError } =
    await supabaseAdmin
      .from("board_assignments")
      .select("id, start_date, note, position_id, member_id")
      .eq("id", assignmentId)
      .is("end_date", null)
      .maybeSingle();

  const assignment =
    assignmentData as unknown as BoardAssignmentLookup | null;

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

  const [positionResponse, memberResponse] = await Promise.all([
    supabaseAdmin
      .from("board_positions")
      .select("id, title")
      .eq("id", assignment.position_id)
      .maybeSingle(),

    supabaseAdmin
      .from("board_members")
      .select("id, full_name")
      .eq("id", assignment.member_id)
      .maybeSingle(),
  ]);

  const position =
    positionResponse.data as unknown as BoardPositionLookup | null;

  const member =
    memberResponse.data as unknown as BoardMemberLookup | null;

  const updatedNote = [
    assignment.note?.trim(),
    terminationNote
      ? `Görev sonlandırma notu (${endDate}): ${terminationNote}`
      : `Görev ${endDate} tarihinde sonlandırıldı.`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const { data: updatedAssignment, error } = await supabaseAdmin
    .from("board_assignments")
    .update({
      end_date: endDate,
      note: updatedNote,
    })
    .eq("id", assignmentId)
    .is("end_date", null)
    .select("id")
    .maybeSingle();

  if (error || !updatedAssignment) {
    console.error("[Yönetim görevi sonlandırma hatası]", error);

    redirectToEndAssignmentPage(
      assignmentId,
      "Görev sonlandırılamadı. Lütfen tekrar deneyin."
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "board_assignment_ended",
    entityType: "board_assignment",
    entityId: assignmentId,
    summary: `Yönetim görevi sonlandırıldı: ${
      position?.title ?? "Görev"
    } — ${member?.full_name ?? "Üye"}.`,
    metadata: {
      position_id: assignment.position_id,
      position_title: position?.title ?? null,
      member_id: assignment.member_id,
      member_name: member?.full_name ?? null,
      start_date: assignment.start_date,
      end_date: endDate,
      termination_note: terminationNote || null,
    },
  });

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/yonetim-kurulu");
  revalidatePath("/islem-gecmisi");

  redirect("/yonetim-kurulu?success=assignment-ended");
}