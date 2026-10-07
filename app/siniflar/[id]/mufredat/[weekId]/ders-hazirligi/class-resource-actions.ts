"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAuditLog } from "@/lib/audit";
import {
  requireClassLessonPreparationAccess,
} from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const SUBJECT_AREAS = [
  "general",
  "itikat",
  "siyer",
  "ahlak",
  "ibadet",
] as const;

type SubjectArea =
  (typeof SUBJECT_AREAS)[number];

function getField(
  formData: FormData,
  name: string,
) {
  const value = formData.get(name);

  return typeof value === "string"
    ? value.trim()
    : "";
}

function isValidUuid(value: string) {
  return UUID_PATTERN.test(value);
}

function isSubjectArea(
  value: string,
): value is SubjectArea {
  return SUBJECT_AREAS.includes(
    value as SubjectArea,
  );
}

function parseSortOrder(value: string) {
  if (!/^\d{1,3}$/.test(value)) {
    return null;
  }

  const parsed = Number(value);

  if (
    !Number.isInteger(parsed) ||
    parsed < 0 ||
    parsed > 999
  ) {
    return null;
  }

  return parsed;
}

function getLessonPreparationPath(
  classId: string,
  weekId: string,
) {
  return `/siniflar/${classId}/mufredat/${weekId}/ders-hazirligi`;
}

function getStatusPath(
  classId: string,
  weekId: string,
  status: string,
) {
  const notice = Date.now().toString(36);

  return (
    `${getLessonPreparationPath(
      classId,
      weekId,
    )}` +
    `?resourceStatus=${encodeURIComponent(
      status,
    )}` +
    `&notice=${notice}` +
    "#class-library-resources"
  );
}

function revalidateResourcePages(
  classId: string,
  weekId: string,
) {
  revalidatePath(
    getLessonPreparationPath(
      classId,
      weekId,
    ),
  );

  revalidatePath(
    `/siniflar/${classId}/mufredat`,
  );
}

async function getClassWeekContext(
  classId: string,
  weekId: string,
) {
  const assignmentResponse =
    await supabaseAdmin
      .from("class_curriculum_assignments")
      .select(
        "id, class_id, curriculum_program_id",
      )
      .eq("class_id", classId)
      .eq("is_active", true)
      .maybeSingle();

  if (
    assignmentResponse.error ||
    !assignmentResponse.data
  ) {
    return {
      assignment: null,
      week: null,
      error:
        assignmentResponse.error ?? null,
    };
  }

  const weekResponse =
    await supabaseAdmin
      .from("curriculum_weeks")
      .select(
        "id, curriculum_program_id, week_number, main_theme",
      )
      .eq("id", weekId)
      .eq(
        "curriculum_program_id",
        assignmentResponse.data
          .curriculum_program_id,
      )
      .maybeSingle();

  return {
    assignment:
      assignmentResponse.data,
    week: weekResponse.data ?? null,
    error: weekResponse.error ?? null,
  };
}

async function getAllowedResource(
  resourceId: string,
  currentUserId: string,
) {
  const response = await supabaseAdmin
    .from("education_resources")
    .select(
      "id, title, owner_user_id, visibility, approval_status, status",
    )
    .eq("id", resourceId)
    .maybeSingle();

  if (response.error || !response.data) {
    return {
      resource: null,
      error: response.error ?? null,
      allowed: false,
    };
  }

  const resource = response.data;

  const isCentralApproved =
    resource.visibility === "central" &&
    resource.approval_status ===
      "approved";

  const isOwnResource =
    resource.owner_user_id ===
    currentUserId;

  const allowed =
    resource.status === "active" &&
    (
      isCentralApproved ||
      isOwnResource
    );

  return {
    resource,
    error: null,
    allowed,
  };
}

export async function addClassCurriculumResourceLink(
  formData: FormData,
) {
  const classId = getField(
    formData,
    "classId",
  );
  const weekId = getField(
    formData,
    "weekId",
  );
  const resourceId = getField(
    formData,
    "educationResourceId",
  );
  const subjectArea = getField(
    formData,
    "subjectArea",
  );
  const usageNote = getField(
    formData,
    "usageNote",
  );
  const sortOrder = parseSortOrder(
    getField(formData, "sortOrder"),
  );

  if (
    !isValidUuid(classId) ||
    !isValidUuid(weekId) ||
    !isValidUuid(resourceId)
  ) {
    redirect("/siniflar");
  }

  const currentUser =
    await requireClassLessonPreparationAccess(
      classId,
    );

  if (!isSubjectArea(subjectArea)) {
    redirect(
      getStatusPath(
        classId,
        weekId,
        "invalid-subject",
      ),
    );
  }

  if (usageNote.length > 1500) {
    redirect(
      getStatusPath(
        classId,
        weekId,
        "note-too-long",
      ),
    );
  }

  if (sortOrder === null) {
    redirect(
      getStatusPath(
        classId,
        weekId,
        "invalid-sort-order",
      ),
    );
  }

  const [
    context,
    resourceContext,
  ] = await Promise.all([
    getClassWeekContext(
      classId,
      weekId,
    ),
    getAllowedResource(
      resourceId,
      currentUser.id,
    ),
  ]);

  if (
    context.error ||
    !context.assignment ||
    !context.week
  ) {
    console.error(
      "[Sınıf kaynak eşleştirme bağlamı doğrulanamadı]",
      {
        classId,
        weekId,
        message:
          context.error?.message,
        code: context.error?.code,
      },
    );

    redirect(
      getStatusPath(
        classId,
        weekId,
        "context-missing",
      ),
    );
  }

  if (
    resourceContext.error ||
    !resourceContext.resource
  ) {
    redirect(
      getStatusPath(
        classId,
        weekId,
        "resource-not-found",
      ),
    );
  }

  if (!resourceContext.allowed) {
    redirect(
      getStatusPath(
        classId,
        weekId,
        "resource-not-allowed",
      ),
    );
  }

  const insertResponse =
    await supabaseAdmin
      .from(
        "class_curriculum_week_resource_links",
      )
      .insert({
        class_curriculum_assignment_id:
          context.assignment.id,
        curriculum_week_id: weekId,
        education_resource_id:
          resourceId,
        subject_area: subjectArea,
        usage_note:
          usageNote || null,
        sort_order: sortOrder,
        created_by_user_id:
          currentUser.id,
      })
      .select("id")
      .single();

  if (insertResponse.error) {
    if (
      insertResponse.error.code ===
      "23505"
    ) {
      redirect(
        getStatusPath(
          classId,
          weekId,
          "already-linked",
        ),
      );
    }

    console.error(
      "[Sınıf kaynak eşleştirmesi kaydedilemedi]",
      {
        classId,
        weekId,
        resourceId,
        code:
          insertResponse.error.code,
        message:
          insertResponse.error.message,
      },
    );

    redirect(
      getStatusPath(
        classId,
        weekId,
        "save-failed",
      ),
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action:
      "class_curriculum_week_resource_linked",
    entityType:
      "class_curriculum_week_resource_link",
    entityId:
      insertResponse.data.id,
    summary:
      `Sınıfa özel müfredat kaynağı bağlandı: ${resourceContext.resource.title}.`,
    metadata: {
      class_id: classId,
      class_curriculum_assignment_id:
        context.assignment.id,
      curriculum_week_id: weekId,
      week_number:
        context.week.week_number,
      education_resource_id:
        resourceId,
      subject_area: subjectArea,
      sort_order: sortOrder,
    },
  });

  revalidateResourcePages(
    classId,
    weekId,
  );

  redirect(
    getStatusPath(
      classId,
      weekId,
      "linked",
    ),
  );
}

export async function updateClassCurriculumResourceLink(
  formData: FormData,
) {
  const classId = getField(
    formData,
    "classId",
  );
  const weekId = getField(
    formData,
    "weekId",
  );
  const linkId = getField(
    formData,
    "linkId",
  );
  const subjectArea = getField(
    formData,
    "subjectArea",
  );
  const usageNote = getField(
    formData,
    "usageNote",
  );
  const sortOrder = parseSortOrder(
    getField(formData, "sortOrder"),
  );

  if (
    !isValidUuid(classId) ||
    !isValidUuid(weekId) ||
    !isValidUuid(linkId)
  ) {
    redirect("/siniflar");
  }

  const currentUser =
    await requireClassLessonPreparationAccess(
      classId,
    );

  if (!isSubjectArea(subjectArea)) {
    redirect(
      getStatusPath(
        classId,
        weekId,
        "invalid-subject",
      ),
    );
  }

  if (usageNote.length > 1500) {
    redirect(
      getStatusPath(
        classId,
        weekId,
        "note-too-long",
      ),
    );
  }

  if (sortOrder === null) {
    redirect(
      getStatusPath(
        classId,
        weekId,
        "invalid-sort-order",
      ),
    );
  }

  const context =
    await getClassWeekContext(
      classId,
      weekId,
    );

  if (
    context.error ||
    !context.assignment ||
    !context.week
  ) {
    redirect(
      getStatusPath(
        classId,
        weekId,
        "context-missing",
      ),
    );
  }

  const linkResponse =
    await supabaseAdmin
      .from(
        "class_curriculum_week_resource_links",
      )
      .select(
        "id, education_resource_id, subject_area, sort_order",
      )
      .eq("id", linkId)
      .eq(
        "class_curriculum_assignment_id",
        context.assignment.id,
      )
      .eq(
        "curriculum_week_id",
        weekId,
      )
      .maybeSingle();

  if (
    linkResponse.error ||
    !linkResponse.data
  ) {
    redirect(
      getStatusPath(
        classId,
        weekId,
        "mapping-not-found",
      ),
    );
  }

  const updateResponse =
    await supabaseAdmin
      .from(
        "class_curriculum_week_resource_links",
      )
      .update({
        subject_area: subjectArea,
        usage_note:
          usageNote || null,
        sort_order: sortOrder,
      })
      .eq("id", linkId)
      .eq(
        "class_curriculum_assignment_id",
        context.assignment.id,
      )
      .eq(
        "curriculum_week_id",
        weekId,
      );

  if (updateResponse.error) {
    if (
      updateResponse.error.code ===
      "23505"
    ) {
      redirect(
        getStatusPath(
          classId,
          weekId,
          "already-linked",
        ),
      );
    }

    console.error(
      "[Sınıf kaynak eşleştirmesi güncellenemedi]",
      {
        classId,
        weekId,
        linkId,
        code:
          updateResponse.error.code,
        message:
          updateResponse.error.message,
      },
    );

    redirect(
      getStatusPath(
        classId,
        weekId,
        "update-failed",
      ),
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action:
      "class_curriculum_week_resource_updated",
    entityType:
      "class_curriculum_week_resource_link",
    entityId: linkId,
    summary:
      "Sınıfa özel müfredat kaynak eşleştirmesi güncellendi.",
    metadata: {
      class_id: classId,
      class_curriculum_assignment_id:
        context.assignment.id,
      curriculum_week_id: weekId,
      education_resource_id:
        linkResponse.data
          .education_resource_id,
      previous_subject_area:
        linkResponse.data.subject_area,
      subject_area: subjectArea,
      previous_sort_order:
        linkResponse.data.sort_order,
      sort_order: sortOrder,
    },
  });

  revalidateResourcePages(
    classId,
    weekId,
  );

  redirect(
    getStatusPath(
      classId,
      weekId,
      "updated",
    ),
  );
}

export async function removeClassCurriculumResourceLink(
  formData: FormData,
) {
  const classId = getField(
    formData,
    "classId",
  );
  const weekId = getField(
    formData,
    "weekId",
  );
  const linkId = getField(
    formData,
    "linkId",
  );

  if (
    !isValidUuid(classId) ||
    !isValidUuid(weekId) ||
    !isValidUuid(linkId)
  ) {
    redirect("/siniflar");
  }

  const currentUser =
    await requireClassLessonPreparationAccess(
      classId,
    );

  const context =
    await getClassWeekContext(
      classId,
      weekId,
    );

  if (
    context.error ||
    !context.assignment ||
    !context.week
  ) {
    redirect(
      getStatusPath(
        classId,
        weekId,
        "context-missing",
      ),
    );
  }

  const linkResponse =
    await supabaseAdmin
      .from(
        "class_curriculum_week_resource_links",
      )
      .select(
        "id, education_resource_id, subject_area",
      )
      .eq("id", linkId)
      .eq(
        "class_curriculum_assignment_id",
        context.assignment.id,
      )
      .eq(
        "curriculum_week_id",
        weekId,
      )
      .maybeSingle();

  if (
    linkResponse.error ||
    !linkResponse.data
  ) {
    redirect(
      getStatusPath(
        classId,
        weekId,
        "mapping-not-found",
      ),
    );
  }

  const deleteResponse =
    await supabaseAdmin
      .from(
        "class_curriculum_week_resource_links",
      )
      .delete()
      .eq("id", linkId)
      .eq(
        "class_curriculum_assignment_id",
        context.assignment.id,
      )
      .eq(
        "curriculum_week_id",
        weekId,
      );

  if (deleteResponse.error) {
    console.error(
      "[Sınıf kaynak bağlantısı kaldırılamadı]",
      {
        classId,
        weekId,
        linkId,
        code:
          deleteResponse.error.code,
        message:
          deleteResponse.error.message,
      },
    );

    redirect(
      getStatusPath(
        classId,
        weekId,
        "remove-failed",
      ),
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action:
      "class_curriculum_week_resource_removed",
    entityType:
      "class_curriculum_week_resource_link",
    entityId: linkId,
    summary:
      "Sınıfa özel müfredat kaynağı kaldırıldı.",
    metadata: {
      class_id: classId,
      class_curriculum_assignment_id:
        context.assignment.id,
      curriculum_week_id: weekId,
      week_number:
        context.week.week_number,
      education_resource_id:
        linkResponse.data
          .education_resource_id,
      subject_area:
        linkResponse.data.subject_area,
    },
  });

  revalidateResourcePages(
    classId,
    weekId,
  );

  redirect(
    getStatusPath(
      classId,
      weekId,
      "removed",
    ),
  );
}