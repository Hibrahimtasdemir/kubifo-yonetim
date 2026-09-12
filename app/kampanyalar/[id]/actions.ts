"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  getCurrentAppUser,
  getTeacherAssignedClassIds,
} from "@/lib/auth";
import { getGuardianActiveClassIds } from "@/lib/guardian/access";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function fail(
  campaignId: string,
  code: string,
): never {
  redirect(
    `/kampanyalar/${campaignId}?error=${encodeURIComponent(code)}`,
  );
}

export async function updateCampaignTaskProgress(
  formData: FormData,
) {
  const user = await getCurrentAppUser();

  if (!user || !user.isActive) {
    redirect("/giris");
  }

  const campaignId = String(
    formData.get("campaignId") ?? "",
  );
  const taskId = String(
    formData.get("taskId") ?? "",
  );
  const studentId = String(
    formData.get("studentId") ?? "",
  );
  const mode = String(
    formData.get("mode") ?? "",
  );

  if (
    !UUID_PATTERN.test(campaignId) ||
    !UUID_PATTERN.test(taskId) ||
    !UUID_PATTERN.test(studentId)
  ) {
    fail(campaignId, "invalid-request");
  }

  const canManageAll = hasPermission(
    user.role,
    "education.campaigns.manageAll",
  );
  const canTrackAssigned = hasPermission(
    user.role,
    "education.campaigns.trackAssigned",
  );
  const canTrackFamily = hasPermission(
    user.role,
    "education.campaigns.trackOwnFamily",
  );

  if (
    !canManageAll &&
    !canTrackAssigned &&
    !canTrackFamily
  ) {
    redirect("/yetkisiz");
  }

  const [
    campaignResponse,
    taskResponse,
    targetResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("student_family_campaigns")
      .select("id, status")
      .eq("id", campaignId)
      .maybeSingle(),
    supabaseAdmin
      .from("student_family_campaign_tasks")
      .select(
        "id, campaign_id, task_type, target_value",
      )
      .eq("id", taskId)
      .eq("campaign_id", campaignId)
      .maybeSingle(),
    supabaseAdmin
      .from("student_family_campaign_targets")
      .select("target_type, class_id")
      .eq("campaign_id", campaignId),
  ]);

  if (
    campaignResponse.error ||
    !campaignResponse.data ||
    taskResponse.error ||
    !taskResponse.data ||
    targetResponse.error
  ) {
    fail(campaignId, "not-found");
  }

  if (
    campaignResponse.data.status !==
    "published"
  ) {
    fail(
      campaignId,
      "campaign-not-active",
    );
  }

  const targets = targetResponse.data ?? [];
  const allStudents = targets.some(
    (target) =>
      target.target_type === "all_students",
  );
  const targetClassIds = targets
    .map((target) => target.class_id)
    .filter(
      (id): id is string =>
        typeof id === "string",
    );

  const enrollmentResponse =
    await supabaseAdmin
      .from("enrollments")
      .select("class_id")
      .eq("student_id", studentId)
      .eq("is_active", true);

  if (enrollmentResponse.error) {
    fail(campaignId, "student-not-available");
  }

  const studentClassIds = (
    enrollmentResponse.data ?? []
  )
    .map((row) => row.class_id)
    .filter(
      (id): id is string =>
        typeof id === "string",
    );

  const isCampaignStudent =
    allStudents ||
    studentClassIds.some((classId) =>
      targetClassIds.includes(classId),
    );

  if (!isCampaignStudent) {
    redirect("/yetkisiz");
  }

  if (canTrackAssigned && !canManageAll) {
    const teacherClassIds =
      await getTeacherAssignedClassIds(user);

    const teacherCanTrackStudent = allStudents
      ? studentClassIds.some((classId) =>
          teacherClassIds.includes(classId),
        )
      : studentClassIds.some(
          (classId) =>
            teacherClassIds.includes(classId) &&
            targetClassIds.includes(classId),
        );

    if (!teacherCanTrackStudent) {
      redirect("/yetkisiz");
    }
  }

  if (canTrackFamily && !canManageAll) {
    if (!user.guardianId) {
      redirect("/yetkisiz");
    }

    const familyResponse =
      await supabaseAdmin
        .from("student_guardians")
        .select("student_id")
        .eq("guardian_id", user.guardianId)
        .eq("student_id", studentId)
        .maybeSingle();

    if (
      familyResponse.error ||
      !familyResponse.data
    ) {
      redirect("/yetkisiz");
    }

    const guardianClassIds =
      await getGuardianActiveClassIds(user);

    if (
      !allStudents &&
      !studentClassIds.some((classId) =>
        guardianClassIds.includes(classId),
      )
    ) {
      redirect("/yetkisiz");
    }
  }

  const task = taskResponse.data;

  let currentValue = 0;
  let completedAt: string | null = null;

  if (task.task_type === "check") {
    const checked =
      mode === "complete";

    currentValue = checked ? 1 : 0;
    completedAt = checked
      ? new Date().toISOString()
      : null;
  } else {
    const rawValue = Number(
      formData.get("currentValue"),
    );

    if (
      !Number.isInteger(rawValue) ||
      rawValue < 0 ||
      rawValue > 1000000
    ) {
      fail(campaignId, "invalid-value");
    }

    currentValue = rawValue;

    if (
      currentValue >=
      (task.target_value ?? 1)
    ) {
      completedAt =
        new Date().toISOString();
    }
  }

  const existingResponse =
    await supabaseAdmin
      .from(
        "student_family_campaign_task_progress",
      )
      .select("id")
      .eq("task_id", taskId)
      .eq("student_id", studentId)
      .maybeSingle();

  if (existingResponse.error) {
    fail(campaignId, "save-failed");
  }

  if (existingResponse.data) {
    const updateResponse =
      await supabaseAdmin
        .from(
          "student_family_campaign_task_progress",
        )
        .update({
          current_value: currentValue,
          completed_at: completedAt,
          updated_by_user_id: user.id,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existingResponse.data.id);

    if (updateResponse.error) {
      fail(campaignId, "save-failed");
    }
  } else {
    const insertResponse =
      await supabaseAdmin
        .from(
          "student_family_campaign_task_progress",
        )
        .insert({
          campaign_id: campaignId,
          task_id: taskId,
          student_id: studentId,
          current_value: currentValue,
          completed_at: completedAt,
          updated_by_user_id: user.id,
        });

    if (insertResponse.error) {
      fail(campaignId, "save-failed");
    }
  }

  revalidatePath(
    `/kampanyalar/${campaignId}`,
  );
  revalidatePath("/kampanyalar");

  redirect(
    `/kampanyalar/${campaignId}?success=progress-updated`,
  );
}
