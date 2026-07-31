"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireClassLearningProgressManageAccess } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { supabaseAdmin } from "@/lib/supabase/admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const SUBJECT_AREAS = ["itikat", "siyer", "ahlak", "ibadet"] as const;
const ASSESSMENT_STATUSES = [
  "developing",
  "achieved",
  "review_needed",
] as const;

type SubjectArea = (typeof SUBJECT_AREAS)[number];
type AssessmentStatus = (typeof ASSESSMENT_STATUSES)[number];

type AssessmentPayloadEntry = {
  studentId: string;
  subjectArea: SubjectArea;
  status: AssessmentStatus | "";
  teacherNote: string;
};

type ExistingAssessment = {
  id: string;
  student_id: string;
  subject_area: SubjectArea;
  status: AssessmentStatus;
  teacher_note: string | null;
};

type EnrollmentRow = {
  id: string;
  student_id: string;
};

type StudentRow = {
  id: string;
  is_active: boolean;
};

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

function isValidUuid(value: string) {
  return UUID_PATTERN.test(value);
}

function isSubjectArea(value: unknown): value is SubjectArea {
  return (
    typeof value === "string" &&
    SUBJECT_AREAS.includes(value as SubjectArea)
  );
}

function isAssessmentStatus(value: unknown): value is AssessmentStatus {
  return (
    typeof value === "string" &&
    ASSESSMENT_STATUSES.includes(value as AssessmentStatus)
  );
}

function redirectToAssessmentError(
  classId: string,
  weekId: string,
  errorCode: string,
): never {
  redirect(
    `/siniflar/${classId}/mufredat/${weekId}/degerlendirmeler?error=${encodeURIComponent(
      errorCode,
    )}`,
  );
}

function parseAssessmentPayload(
  rawPayload: string,
): AssessmentPayloadEntry[] | null {
  if (!rawPayload || rawPayload.length > 600_000) {
    return null;
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(rawPayload);
  } catch {
    return null;
  }

  if (!Array.isArray(parsed) || parsed.length > 400) {
    return null;
  }

  const entries: AssessmentPayloadEntry[] = [];
  const uniqueKeys = new Set<string>();

  for (const item of parsed) {
    if (!item || typeof item !== "object") {
      return null;
    }

    const candidate = item as Record<string, unknown>;
    const studentId =
      typeof candidate.studentId === "string"
        ? candidate.studentId.trim()
        : "";
    const subjectArea = candidate.subjectArea;
    const status = candidate.status;
    const teacherNote =
      typeof candidate.teacherNote === "string"
        ? candidate.teacherNote.trim()
        : "";

    if (
      !isValidUuid(studentId) ||
      !isSubjectArea(subjectArea) ||
      !(status === "" || isAssessmentStatus(status)) ||
      teacherNote.length > 1000
    ) {
      return null;
    }

    const uniqueKey = `${studentId}:${subjectArea}`;

    if (uniqueKeys.has(uniqueKey)) {
      return null;
    }

    uniqueKeys.add(uniqueKey);
    entries.push({
      studentId,
      subjectArea,
      status,
      teacherNote,
    });
  }

  return entries;
}

export async function saveStudentCurriculumAssessments(
  formData: FormData,
) {
  const classId = getTextValue(formData, "classId");
  const assignmentId = getTextValue(formData, "assignmentId");
  const weekId = getTextValue(formData, "weekId");
  const rawPayload = getTextValue(formData, "assessmentPayload");

  if (
    !isValidUuid(classId) ||
    !isValidUuid(assignmentId) ||
    !isValidUuid(weekId)
  ) {
    redirect("/siniflar");
  }

  const payload = parseAssessmentPayload(rawPayload);

  if (!payload) {
    redirectToAssessmentError(classId, weekId, "invalid-payload");
  }

  const currentUser = await requireClassLearningProgressManageAccess(classId);

  const [classResponse, assignmentResponse] = await Promise.all([
    supabaseAdmin
      .from("classes")
      .select("id, name, academic_year, is_active")
      .eq("id", classId)
      .maybeSingle(),
    supabaseAdmin
      .from("class_curriculum_assignments")
      .select("id, class_id, curriculum_program_id, is_active")
      .eq("id", assignmentId)
      .eq("class_id", classId)
      .eq("is_active", true)
      .maybeSingle(),
  ]);

  if (
    classResponse.error ||
    !classResponse.data ||
    !classResponse.data.is_active
  ) {
    console.error("[Değerlendirme sınıfı bulunamadı]", {
      message: classResponse.error?.message,
      code: classResponse.error?.code,
    });

    redirectToAssessmentError(classId, weekId, "class-not-found");
  }

  if (assignmentResponse.error || !assignmentResponse.data) {
    console.error("[Değerlendirme müfredat ataması bulunamadı]", {
      message: assignmentResponse.error?.message,
      code: assignmentResponse.error?.code,
    });

    redirectToAssessmentError(classId, weekId, "assignment-not-found");
  }

  const [weekResponse, programResponse, enrollmentsResponse, existingResponse] =
    await Promise.all([
      supabaseAdmin
        .from("curriculum_weeks")
        .select(
          "id, curriculum_program_id, week_number, main_theme, itikat_content, siyer_content, ahlak_content, ibadet_content",
        )
        .eq("id", weekId)
        .eq(
          "curriculum_program_id",
          assignmentResponse.data.curriculum_program_id,
        )
        .maybeSingle(),
      supabaseAdmin
        .from("curriculum_programs")
        .select("id, title, academic_year_id")
        .eq("id", assignmentResponse.data.curriculum_program_id)
        .maybeSingle(),
      supabaseAdmin
        .from("enrollments")
        .select("id, student_id")
        .eq("class_id", classId)
        .eq("is_active", true),
      supabaseAdmin
        .from("student_curriculum_assessments")
        .select("id, student_id, subject_area, status, teacher_note")
        .eq("class_curriculum_assignment_id", assignmentId)
        .eq("curriculum_week_id", weekId),
    ]);

  if (weekResponse.error || !weekResponse.data) {
    console.error("[Değerlendirme müfredat haftası bulunamadı]", {
      message: weekResponse.error?.message,
      code: weekResponse.error?.code,
    });

    redirectToAssessmentError(classId, weekId, "week-not-found");
  }

  if (programResponse.error || !programResponse.data) {
    console.error("[Değerlendirme müfredat programı bulunamadı]", {
      message: programResponse.error?.message,
      code: programResponse.error?.code,
    });

    redirectToAssessmentError(classId, weekId, "program-not-found");
  }

  if (enrollmentsResponse.error) {
    console.error("[Değerlendirilecek öğrenci kayıtları alınamadı]", {
      message: enrollmentsResponse.error.message,
      code: enrollmentsResponse.error.code,
    });

    redirectToAssessmentError(classId, weekId, "students-load-failed");
  }

  if (existingResponse.error) {
    console.error("[Mevcut öğrenci değerlendirmeleri alınamadı]", {
      message: existingResponse.error.message,
      code: existingResponse.error.code,
    });

    redirectToAssessmentError(classId, weekId, "assessments-load-failed");
  }

  const enrollments = (enrollmentsResponse.data ?? []) as EnrollmentRow[];
  const studentIds = Array.from(
    new Set(enrollments.map((enrollment) => enrollment.student_id)),
  );

  let students: StudentRow[] = [];

  if (studentIds.length > 0) {
    const studentsResponse = await supabaseAdmin
      .from("students")
      .select("id, is_active")
      .in("id", studentIds)
      .eq("is_active", true);

    if (studentsResponse.error) {
      console.error("[Aktif öğrenciler doğrulanamadı]", {
        message: studentsResponse.error.message,
        code: studentsResponse.error.code,
      });

      redirectToAssessmentError(classId, weekId, "students-load-failed");
    }

    students = (studentsResponse.data ?? []) as StudentRow[];
  }

  const activeStudentIds = new Set(students.map((student) => student.id));
  const enrollmentByStudentId = new Map(
    enrollments
      .filter((enrollment) => activeStudentIds.has(enrollment.student_id))
      .map((enrollment) => [enrollment.student_id, enrollment]),
  );

  if (
    payload.some(
      (entry) =>
        !activeStudentIds.has(entry.studentId) ||
        !enrollmentByStudentId.has(entry.studentId),
    )
  ) {
    redirectToAssessmentError(classId, weekId, "invalid-student");
  }

  const academicYearResponse = await supabaseAdmin
    .from("academic_years")
    .select("id, label")
    .eq("id", programResponse.data.academic_year_id)
    .maybeSingle();

  if (academicYearResponse.error || !academicYearResponse.data) {
    console.error("[Değerlendirme eğitim yılı bulunamadı]", {
      message: academicYearResponse.error?.message,
      code: academicYearResponse.error?.code,
    });

    redirectToAssessmentError(classId, weekId, "academic-year-not-found");
  }

  const topicBySubject: Record<SubjectArea, string> = {
    itikat: weekResponse.data.itikat_content,
    siyer: weekResponse.data.siyer_content,
    ahlak: weekResponse.data.ahlak_content,
    ibadet: weekResponse.data.ibadet_content,
  };

  const existingAssessments =
    (existingResponse.data ?? []) as ExistingAssessment[];
  const existingByKey = new Map(
    existingAssessments.map((assessment) => [
      `${assessment.student_id}:${assessment.subject_area}`,
      assessment,
    ]),
  );

  const upsertRows: Record<string, unknown>[] = [];
  const deleteIds: string[] = [];
  const changedStudentIds = new Set<string>();
  const now = new Date().toISOString();

  for (const entry of payload) {
    const key = `${entry.studentId}:${entry.subjectArea}`;
    const existing = existingByKey.get(key);
    const normalizedExistingNote = existing?.teacher_note?.trim() ?? "";

    if (!entry.status) {
      if (existing) {
        deleteIds.push(existing.id);
        changedStudentIds.add(entry.studentId);
      }

      continue;
    }

    if (
      existing &&
      existing.status === entry.status &&
      normalizedExistingNote === entry.teacherNote
    ) {
      continue;
    }

    const enrollment = enrollmentByStudentId.get(entry.studentId);

    if (!enrollment) {
      redirectToAssessmentError(classId, weekId, "invalid-student");
    }

    upsertRows.push({
      student_id: entry.studentId,
      enrollment_id: enrollment.id,
      class_id: classId,
      class_curriculum_assignment_id: assignmentId,
      curriculum_program_id: programResponse.data.id,
      curriculum_week_id: weekId,
      week_number: weekResponse.data.week_number,
      subject_area: entry.subjectArea,
      topic_snapshot: topicBySubject[entry.subjectArea],
      class_name_snapshot: classResponse.data.name,
      curriculum_title_snapshot: programResponse.data.title,
      academic_year_snapshot: academicYearResponse.data.label,
      status: entry.status,
      teacher_note: entry.teacherNote || null,
      assessed_by_user_id: currentUser.id,
      assessed_at: now,
    });
    changedStudentIds.add(entry.studentId);
  }

  if (upsertRows.length > 0) {
    const { error: upsertError } = await supabaseAdmin
      .from("student_curriculum_assessments")
      .upsert(upsertRows, {
        onConflict:
          "student_id,class_curriculum_assignment_id,curriculum_week_id,subject_area",
      });

    if (upsertError) {
      console.error("[Öğrenci değerlendirmeleri kaydedilemedi]", {
        message: upsertError.message,
        code: upsertError.code,
        details: upsertError.details,
        hint: upsertError.hint,
      });

      redirectToAssessmentError(classId, weekId, "save-failed");
    }
  }

  if (deleteIds.length > 0) {
    const { error: deleteError } = await supabaseAdmin
      .from("student_curriculum_assessments")
      .delete()
      .in("id", deleteIds);

    if (deleteError) {
      console.error("[Temizlenen öğrenci değerlendirmeleri silinemedi]", {
        message: deleteError.message,
        code: deleteError.code,
        details: deleteError.details,
      });

      redirectToAssessmentError(classId, weekId, "clear-failed");
    }
  }

  if (upsertRows.length === 0 && deleteIds.length === 0) {
    redirect(
      `/siniflar/${classId}/mufredat/${weekId}/degerlendirmeler?success=no-changes`,
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "student_curriculum_assessments_saved",
    entityType: "class_curriculum_week_assessment",
    entityId: weekId,
    summary: `${classResponse.data.name} sınıfının ${weekResponse.data.week_number}. hafta öğrenci değerlendirmeleri güncellendi.`,
    metadata: {
      class_id: classId,
      class_curriculum_assignment_id: assignmentId,
      curriculum_week_id: weekId,
      curriculum_program_id: programResponse.data.id,
      week_number: weekResponse.data.week_number,
      changed_student_count: changedStudentIds.size,
      saved_assessment_count: upsertRows.length,
      cleared_assessment_count: deleteIds.length,
    },
  });

  revalidatePath(`/siniflar/${classId}`);
  revalidatePath(`/siniflar/${classId}/mufredat`);
  revalidatePath(
    `/siniflar/${classId}/mufredat/${weekId}/degerlendirmeler`,
  );

  for (const studentId of changedStudentIds) {
    revalidatePath(`/ogrenciler/${studentId}/gelisim`);
  }

  redirect(
    `/siniflar/${classId}/mufredat/${weekId}/degerlendirmeler?success=saved`,
  );
}