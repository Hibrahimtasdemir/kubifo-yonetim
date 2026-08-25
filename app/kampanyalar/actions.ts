"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyPermission } from "@/lib/auth";
import { canUseCampaignTargets } from "@/lib/campaigns/access";
import { createAuditLog } from "@/lib/audit";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { notifyCampaignPublished } from "@/lib/push/events";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const CATEGORIES = [
  "reading",
  "spiritual",
  "social_responsibility",
  "family",
  "values",
  "custom",
] as const;

type TaskInput = {
  taskType: "check" | "counter";
  titleTr?: string;
  titleDe?: string;
  descriptionTr?: string;
  descriptionDe?: string;
  targetValue?: number | null;
  unitTr?: string;
  unitDe?: string;
};

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function fail(code: string): never {
  redirect(`/kampanyalar/yeni?error=${encodeURIComponent(code)}`);
}

export async function createCampaign(formData: FormData) {
  const user = await requireAnyPermission(
    "education.campaigns.manageAll",
    "education.campaigns.manageAssigned",
  );

  const editorLocale =
    text(formData, "editorLocale") === "de" ? "de" : "tr";

  const category = text(formData, "category");
  const status = text(formData, "status");
  const startsOn = text(formData, "startsOn");
  const endsOn = text(formData, "endsOn");
  const titleTr = text(formData, "titleTr");
  const titleDe = text(formData, "titleDe");
  const descriptionTr = text(formData, "descriptionTr");
  const descriptionDe = text(formData, "descriptionDe");
  const targetMode = text(formData, "targetMode");
  const tasksJson = text(formData, "tasksJson");

  if (
    !CATEGORIES.includes(
      category as (typeof CATEGORIES)[number],
    )
  ) {
    fail("invalid-category");
  }

  if (!["draft", "published"].includes(status)) {
    fail("invalid-status");
  }

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(startsOn) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(endsOn) ||
    endsOn < startsOn
  ) {
    fail("invalid-date-range");
  }

  const primaryTitle =
    editorLocale === "de" ? titleDe : titleTr;

  if (
    primaryTitle.length < 2 ||
    primaryTitle.length > 250 ||
    titleTr.length > 250 ||
    titleDe.length > 250 ||
    descriptionTr.length > 5000 ||
    descriptionDe.length > 5000
  ) {
    fail("invalid-content");
  }

  if (!["all_students", "classes"].includes(targetMode)) {
    fail("invalid-target");
  }

  const selectedClassIds = Array.from(
    new Set(
      formData
        .getAll("classId")
        .filter(
          (value): value is string =>
            typeof value === "string" &&
            UUID_PATTERN.test(value),
        ),
    ),
  );

  if (
    !(await canUseCampaignTargets({
      user,
      targetMode,
      classIds: selectedClassIds,
    }))
  ) {
    fail("target-not-allowed");
  }

  const targets: Array<{
    target_type: "all_students" | "class";
    class_id: string | null;
  }> = [];

  if (targetMode === "all_students") {
    targets.push({
      target_type: "all_students",
      class_id: null,
    });
  } else {
    if (selectedClassIds.length === 0) {
      fail("class-required");
    }

    const classResponse = await supabaseAdmin
      .from("classes")
      .select("id")
      .in("id", selectedClassIds)
      .eq("is_active", true);

    if (
      classResponse.error ||
      (classResponse.data ?? []).length !==
        selectedClassIds.length
    ) {
      fail("invalid-class");
    }

    for (const classId of selectedClassIds) {
      targets.push({
        target_type: "class",
        class_id: classId,
      });
    }
  }

  let parsedTasks: TaskInput[];

  try {
    parsedTasks = JSON.parse(tasksJson) as TaskInput[];
  } catch {
    fail("invalid-tasks");
  }

  if (
    !Array.isArray(parsedTasks) ||
    parsedTasks.length < 1 ||
    parsedTasks.length > 30
  ) {
    fail("invalid-tasks");
  }

  const tasks = parsedTasks.map((task, index) => {
    const taskType = task.taskType;
    const taskTitleTr = String(task.titleTr ?? "").trim();
    const taskTitleDe = String(task.titleDe ?? "").trim();
    const taskDescriptionTr = String(
      task.descriptionTr ?? "",
    ).trim();
    const taskDescriptionDe = String(
      task.descriptionDe ?? "",
    ).trim();

    const primaryTaskTitle =
      editorLocale === "de" ? taskTitleDe : taskTitleTr;

    if (
      !["check", "counter"].includes(taskType) ||
      primaryTaskTitle.length < 2 ||
      primaryTaskTitle.length > 250 ||
      taskTitleTr.length > 250 ||
      taskTitleDe.length > 250 ||
      taskDescriptionTr.length > 1000 ||
      taskDescriptionDe.length > 1000
    ) {
      fail("invalid-task");
    }

    let targetValue: number | null = null;

    if (taskType === "counter") {
      targetValue = Number(task.targetValue);

      if (
        !Number.isInteger(targetValue) ||
        targetValue < 1 ||
        targetValue > 1000000
      ) {
        fail("invalid-task-target");
      }
    }

    return {
      position: index + 1,
      taskType,
      targetValue,
      unitTr: String(task.unitTr ?? "").trim().slice(0, 80),
      unitDe: String(task.unitDe ?? "").trim().slice(0, 80),
      titleTr: taskTitleTr,
      titleDe: taskTitleDe,
      descriptionTr: taskDescriptionTr,
      descriptionDe: taskDescriptionDe,
    };
  });

  const contents = [
    titleTr
      ? {
          locale: "tr",
          title: titleTr,
          description: descriptionTr,
        }
      : null,
    titleDe
      ? {
          locale: "de",
          title: titleDe,
          description: descriptionDe,
        }
      : null,
  ].filter(Boolean);

  const { data: campaignId, error } = await supabaseAdmin.rpc(
    "create_student_family_campaign",
    {
      p_category: category,
      p_status: status,
      p_starts_on: startsOn,
      p_ends_on: endsOn,
      p_created_by_user_id: user.id,
      p_contents: contents,
      p_targets: targets,
      p_tasks: tasks,
    },
  );

  if (
    error ||
    typeof campaignId !== "string" ||
    !UUID_PATTERN.test(campaignId)
  ) {
    console.error("[Kampanya oluşturulamadı]", {
      message: error?.message,
      code: error?.code,
      details: error?.details,
      hint: error?.hint,
    });
    fail("save-failed");
  }

  const auditTitle = primaryTitle;

  await createAuditLog({
    actorUserId: user.id,
    action:
      status === "published"
        ? "student_family_campaign_published"
        : "student_family_campaign_draft_created",
    entityType: "student_family_campaign",
    entityId: campaignId,
    summary:
      status === "published"
        ? `Kampanya yayınlandı: ${auditTitle}.`
        : `Kampanya taslağı oluşturuldu: ${auditTitle}.`,
    metadata: {
      category,
      editor_locale: editorLocale,
      target_mode: targetMode,
      class_count: selectedClassIds.length,
      task_count: tasks.length,
      starts_on: startsOn,
      ends_on: endsOn,
      locales: contents.map((content) => content?.locale),
    },
  });

  if (status === "published") {
    await notifyCampaignPublished(campaignId);
  }

  revalidatePath("/kampanyalar");
  revalidatePath("/dashboard");
  revalidatePath("/islem-gecmisi");

  redirect(
    `/kampanyalar?success=${
      status === "published" ? "published" : "draft-created"
    }`,
  );
}