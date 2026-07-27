"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  requireAnyRole,
  requireClassCurriculumAccess,
} from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

function isValidUuid(value: string) {
  return UUID_PATTERN.test(value);
}

function redirectToCurriculumError(
  classId: string,
  errorCode: string,
): never {
  redirect(
    `/siniflar/${classId}/mufredat?error=${encodeURIComponent(errorCode)}`,
  );
}

export async function assignCurriculumToClass(formData: FormData) {
  const currentUser = await requireAnyRole("admin");

  const classId = getTextValue(formData, "classId");
  const curriculumProgramId = getTextValue(
    formData,
    "curriculumProgramId",
  );

  if (!isValidUuid(classId) || !isValidUuid(curriculumProgramId)) {
    redirect("/siniflar");
  }

  const [classResponse, programResponse, existingAssignmentResponse] =
    await Promise.all([
      supabaseAdmin
        .from("classes")
        .select("id, name, education_level_id, is_active")
        .eq("id", classId)
        .maybeSingle(),
      supabaseAdmin
        .from("curriculum_programs")
        .select("id, title, education_level_id, status")
        .eq("id", curriculumProgramId)
        .maybeSingle(),
      supabaseAdmin
        .from("class_curriculum_assignments")
        .select("id, curriculum_program_id")
        .eq("class_id", classId)
        .eq("is_active", true)
        .maybeSingle(),
    ]);

  if (
    classResponse.error ||
    !classResponse.data ||
    !classResponse.data.is_active
  ) {
    console.error("[Müfredat atanacak sınıf bulunamadı]", {
      message: classResponse.error?.message,
      code: classResponse.error?.code,
    });

    redirectToCurriculumError(classId, "class-not-found");
  }

  if (
    programResponse.error ||
    !programResponse.data ||
    programResponse.data.status === "archived"
  ) {
    console.error("[Atanacak müfredat programı bulunamadı]", {
      message: programResponse.error?.message,
      code: programResponse.error?.code,
    });

    redirectToCurriculumError(classId, "program-not-found");
  }

  if (existingAssignmentResponse.error) {
    console.error("[Mevcut müfredat ataması kontrol edilemedi]", {
      message: existingAssignmentResponse.error.message,
      code: existingAssignmentResponse.error.code,
    });

    redirectToCurriculumError(classId, "assignment-check-failed");
  }

  if (existingAssignmentResponse.data) {
    redirect(
      `/siniflar/${classId}/mufredat?success=already-assigned`,
    );
  }

  if (
    classResponse.data.education_level_id &&
    classResponse.data.education_level_id !==
      programResponse.data.education_level_id
  ) {
    redirectToCurriculumError(classId, "education-level-mismatch");
  }

  if (!classResponse.data.education_level_id) {
    const { error: classUpdateError } = await supabaseAdmin
      .from("classes")
      .update({
        education_level_id: programResponse.data.education_level_id,
      })
      .eq("id", classId);

    if (classUpdateError) {
      console.error("[Sınıf eğitim seviyesi güncellenemedi]", {
        message: classUpdateError.message,
        code: classUpdateError.code,
        details: classUpdateError.details,
      });

      redirectToCurriculumError(classId, "class-level-update-failed");
    }
  }

  const { error: assignmentError } = await supabaseAdmin
    .from("class_curriculum_assignments")
    .insert({
      class_id: classId,
      curriculum_program_id: curriculumProgramId,
      assigned_by_user_id: currentUser.id,
      is_active: true,
    });

  if (assignmentError) {
    console.error("[Müfredat sınıfa atanamadı]", {
      message: assignmentError.message,
      code: assignmentError.code,
      details: assignmentError.details,
      hint: assignmentError.hint,
    });

    redirectToCurriculumError(
      classId,
      assignmentError.code === "23505"
        ? "assignment-already-exists"
        : "assignment-failed",
    );
  }

  revalidatePath("/mufredat");
  revalidatePath(`/mufredat/${curriculumProgramId}`);
  revalidatePath("/siniflar");
  revalidatePath(`/siniflar/${classId}`);
  revalidatePath(`/siniflar/${classId}/mufredat`);

  redirect(`/siniflar/${classId}/mufredat?success=assigned`);
}

export async function saveCurriculumWeekProgress(formData: FormData) {
  const classId = getTextValue(formData, "classId");
  const assignmentId = getTextValue(formData, "assignmentId");
  const curriculumWeekId = getTextValue(formData, "curriculumWeekId");
  const teacherNote = getTextValue(formData, "teacherNote");
  const requestedCompleted = getTextValue(formData, "completed") === "1";

  if (
    !isValidUuid(classId) ||
    !isValidUuid(assignmentId) ||
    !isValidUuid(curriculumWeekId)
  ) {
    redirect("/siniflar");
  }

  if (teacherNote.length > 1000) {
    redirectToCurriculumError(classId, "note-too-long");
  }

  const currentUser = await requireClassCurriculumAccess(classId);

  const assignmentResponse = await supabaseAdmin
    .from("class_curriculum_assignments")
    .select("id, class_id, curriculum_program_id, is_active")
    .eq("id", assignmentId)
    .eq("class_id", classId)
    .eq("is_active", true)
    .maybeSingle();

  if (assignmentResponse.error || !assignmentResponse.data) {
    console.error("[Sınıf müfredat ataması doğrulanamadı]", {
      message: assignmentResponse.error?.message,
      code: assignmentResponse.error?.code,
    });

    redirectToCurriculumError(classId, "assignment-not-found");
  }

  const weekResponse = await supabaseAdmin
    .from("curriculum_weeks")
    .select("id, curriculum_program_id, week_number, main_theme")
    .eq("id", curriculumWeekId)
    .eq(
      "curriculum_program_id",
      assignmentResponse.data.curriculum_program_id,
    )
    .maybeSingle();

  if (weekResponse.error || !weekResponse.data) {
    console.error("[Müfredat haftası doğrulanamadı]", {
      message: weekResponse.error?.message,
      code: weekResponse.error?.code,
    });

    redirectToCurriculumError(classId, "week-not-found");
  }

  const existingProgressResponse = await supabaseAdmin
    .from("class_curriculum_week_progress")
    .select(
      "id, is_completed, completed_at, completed_by_user_id, teacher_note",
    )
    .eq("class_curriculum_assignment_id", assignmentId)
    .eq("curriculum_week_id", curriculumWeekId)
    .maybeSingle();

  if (existingProgressResponse.error) {
    console.error("[Müfredat hafta ilerlemesi alınamadı]", {
      message: existingProgressResponse.error.message,
      code: existingProgressResponse.error.code,
    });

    redirectToCurriculumError(classId, "progress-check-failed");
  }

  const existingProgress = existingProgressResponse.data;
  const wasCompleted = existingProgress?.is_completed ?? false;
  const completedAt = requestedCompleted
    ? existingProgress?.completed_at ?? new Date().toISOString()
    : null;
  const completedByUserId = requestedCompleted
    ? existingProgress?.completed_by_user_id ?? currentUser.id
    : null;

  const { error: progressError } = await supabaseAdmin
    .from("class_curriculum_week_progress")
    .upsert(
      {
        class_curriculum_assignment_id: assignmentId,
        curriculum_week_id: curriculumWeekId,
        is_completed: requestedCompleted,
        completed_at: completedAt,
        completed_by_user_id: completedByUserId,
        last_updated_by_user_id: currentUser.id,
        teacher_note: teacherNote || null,
      },
      {
        onConflict:
          "class_curriculum_assignment_id,curriculum_week_id",
      },
    );

  if (progressError) {
    console.error("[Müfredat hafta ilerlemesi kaydedilemedi]", {
      message: progressError.message,
      code: progressError.code,
      details: progressError.details,
      hint: progressError.hint,
    });

    redirectToCurriculumError(classId, "progress-save-failed");
  }

  let successCode = "note-saved";

  if (!wasCompleted && requestedCompleted) {
    successCode = "week-completed";
  } else if (wasCompleted && !requestedCompleted) {
    successCode = "week-reopened";
  }

  revalidatePath(`/siniflar/${classId}`);
  revalidatePath(`/siniflar/${classId}/mufredat`);
  revalidatePath(
    `/mufredat/${assignmentResponse.data.curriculum_program_id}`,
  );

  const requestedWeekQuery =
    successCode === "note-saved"
      ? `&week=${weekResponse.data.week_number}`
      : "";

  redirect(
    `/siniflar/${classId}/mufredat?success=${successCode}${requestedWeekQuery}#week-${weekResponse.data.week_number}`,
  );
}