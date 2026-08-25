import "server-only";

import type { AppUser } from "@/lib/auth";
import { getTeacherAssignedClassIds } from "@/lib/auth";
import { getGuardianActiveClassIds } from "@/lib/guardian/access";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type {
  CampaignCategory,
  CampaignStatus,
} from "@/lib/campaigns/service";

export type CampaignTaskDetail = {
  id: string;
  position: number;
  taskType: "check" | "counter";
  targetValue: number | null;
  unit: string;
  title: string;
  description: string;
};

export type CampaignStudentProgress = {
  studentId: string;
  studentName: string;
  classNames: string[];
  completedTaskCount: number;
  taskCount: number;
  percent: number;
  tasks: Array<{
    taskId: string;
    currentValue: number;
    completed: boolean;
    completedAt: string | null;
  }>;
};

export type CampaignDetail = {
  id: string;
  category: CampaignCategory;
  status: CampaignStatus;
  startsOn: string;
  endsOn: string;
  title: string;
  description: string;
  targetLabel: string;
  tasks: CampaignTaskDetail[];
  students: CampaignStudentProgress[];
  canTrack: boolean;
};

type CampaignRow = {
  id: string;
  category: CampaignCategory;
  status: CampaignStatus;
  starts_on: string;
  ends_on: string;
};

type TargetRow = {
  target_type: "all_students" | "class";
  class_id: string | null;
};

type EnrollmentRow = {
  student_id: string;
  class_id: string | null;
};

function localizedRow<T extends {
  locale: "tr" | "de";
}>(
  rows: T[],
  locale: "tr" | "de",
) {
  return (
    rows.find((row) => row.locale === locale) ??
    rows.find((row) => row.locale === "tr") ??
    rows.find((row) => row.locale === "de") ??
    null
  );
}

export async function getCampaignDetail({
  campaignId,
  user,
  locale,
}: {
  campaignId: string;
  user: AppUser;
  locale: "tr" | "de";
}): Promise<CampaignDetail | null> {
  const campaignResponse = await supabaseAdmin
    .from("student_family_campaigns")
    .select("id, category, status, starts_on, ends_on")
    .eq("id", campaignId)
    .maybeSingle();

  if (campaignResponse.error || !campaignResponse.data) {
    return null;
  }

  const campaign =
    campaignResponse.data as CampaignRow;

  const canViewAll = hasPermission(
    user.role,
    "education.campaigns.viewAll",
  );
  const canViewAssigned = hasPermission(
    user.role,
    "education.campaigns.viewAssigned",
  );
  const canViewFamily = hasPermission(
    user.role,
    "education.campaigns.viewOwnFamily",
  );
  const canManageAssigned = hasPermission(
    user.role,
    "education.campaigns.manageAssigned",
  );


  const hasTrackingPermission =
    hasPermission(
      user.role,
      "education.campaigns.manageAll",
    ) ||
    hasPermission(
      user.role,
      "education.campaigns.trackAssigned",
    ) ||
    hasPermission(
      user.role,
      "education.campaigns.trackOwnFamily",
    );

  const canTrack =
    campaign.status === "published" &&
    hasTrackingPermission;

  const [
    contentResponse,
    targetResponse,
    taskResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("student_family_campaign_contents")
      .select("locale, title, description")
      .eq("campaign_id", campaignId),
    supabaseAdmin
      .from("student_family_campaign_targets")
      .select("target_type, class_id")
      .eq("campaign_id", campaignId),
    supabaseAdmin
      .from("student_family_campaign_tasks")
      .select("id, position, task_type, target_value, unit_tr, unit_de")
      .eq("campaign_id", campaignId)
      .order("position"),
  ]);

  if (
    contentResponse.error ||
    targetResponse.error ||
    taskResponse.error
  ) {
    console.error("[Kampanya detayı alınamadı]", {
      contentError: contentResponse.error,
      targetError: targetResponse.error,
      taskError: taskResponse.error,
    });
    return null;
  }

  const targets =
    (targetResponse.data ?? []) as TargetRow[];

  const isAllStudents = targets.some(
    (target) =>
      target.target_type === "all_students",
  );

  const targetClassIds = targets
    .map((target) => target.class_id)
    .filter((id): id is string => Boolean(id));

  let allowedClassIds: string[] | null = null;
  let guardianStudentIds: string[] | null = null;

  if (!canViewAll && canViewAssigned) {
    allowedClassIds =
      await getTeacherAssignedClassIds(user);

    const isPublishedOrCompleted =
      campaign.status === "published" ||
      campaign.status === "completed";

    const campaignAllowed =
      isPublishedOrCompleted
        ? isAllStudents ||
          targetClassIds.some((id) =>
            allowedClassIds?.includes(id),
          )
        : canManageAssigned &&
          !isAllStudents &&
          targetClassIds.length > 0 &&
          targetClassIds.every((id) =>
            allowedClassIds?.includes(id),
          );

    if (!campaignAllowed) {
      return null;
    }
  }

  if (!canViewAll && canViewFamily) {
    if (
      !["published", "completed"].includes(
        campaign.status,
      )
    ) {
      return null;
    }

    allowedClassIds =
      await getGuardianActiveClassIds(user);

    const campaignAllowed =
      isAllStudents ||
      targetClassIds.some((id) =>
        allowedClassIds?.includes(id),
      );

    if (!campaignAllowed || !user.guardianId) {
      return null;
    }

    const guardianLinks = await supabaseAdmin
      .from("student_guardians")
      .select("student_id")
      .eq("guardian_id", user.guardianId);

    if (guardianLinks.error) {
      return null;
    }

    guardianStudentIds = (
      guardianLinks.data ?? []
    ).map((row) => row.student_id);
  }

  const content = localizedRow(
    (contentResponse.data ?? []) as Array<{
      locale: "tr" | "de";
      title: string;
      description: string | null;
    }>,
    locale,
  );

  const rawTasks = taskResponse.data ?? [];
  const taskIds = rawTasks.map((task) => task.id);

  const taskContentsResponse =
    taskIds.length > 0
      ? await supabaseAdmin
          .from(
            "student_family_campaign_task_contents",
          )
          .select(
            "task_id, locale, title, description",
          )
          .in("task_id", taskIds)
      : { data: [], error: null };

  if (taskContentsResponse.error) {
    return null;
  }

  const tasks: CampaignTaskDetail[] =
    rawTasks.map((task) => {
      const rows = (
        taskContentsResponse.data ?? []
      ).filter(
        (row) => row.task_id === task.id,
      ) as Array<{
        task_id: string;
        locale: "tr" | "de";
        title: string;
        description: string | null;
      }>;

      const localized = localizedRow(
        rows,
        locale,
      );

      return {
        id: task.id,
        position: task.position,
        taskType: task.task_type,
        targetValue: task.target_value,
        unit:
          locale === "de"
            ? task.unit_de ?? task.unit_tr ?? ""
            : task.unit_tr ?? task.unit_de ?? "",
        title:
          localized?.title ??
          (locale === "de"
            ? "Aufgabe"
            : "Görev"),
        description:
          localized?.description ?? "",
      };
    });

  let enrollmentQuery = supabaseAdmin
    .from("enrollments")
    .select("student_id, class_id")
    .eq("is_active", true);

  if (!isAllStudents) {
    enrollmentQuery = enrollmentQuery.in(
      "class_id",
      targetClassIds,
    );
  }

  const enrollmentResponse =
    await enrollmentQuery;

  if (enrollmentResponse.error) {
    return null;
  }

  let enrollments =
    (enrollmentResponse.data ?? []) as EnrollmentRow[];

  if (
    allowedClassIds !== null &&
    user.role === "teacher"
  ) {
    const allowed = new Set(allowedClassIds);
    enrollments = enrollments.filter(
      (row) =>
        row.class_id !== null &&
        allowed.has(row.class_id),
    );
  }

  if (guardianStudentIds !== null) {
    const familySet = new Set(
      guardianStudentIds,
    );
    enrollments = enrollments.filter(
      (row) => familySet.has(row.student_id),
    );
  }

  const studentIds = Array.from(
    new Set(
      enrollments.map(
        (row) => row.student_id,
      ),
    ),
  );

  if (studentIds.length === 0) {
    return {
      id: campaign.id,
      category: campaign.category,
      status: campaign.status,
      startsOn: campaign.starts_on,
      endsOn: campaign.ends_on,
      title:
        content?.title ??
        (locale === "de"
          ? "Kampagne"
          : "Kampanya"),
      description: content?.description ?? "",
      targetLabel:
        locale === "de"
          ? "Keine Schüler"
          : "Öğrenci yok",
      tasks,
      students: [],
      canTrack,
    };
  }

  const [
    studentsResponse,
    classesResponse,
    progressResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name")
      .in("id", studentIds)
      .eq("is_active", true),
    supabaseAdmin
      .from("classes")
      .select("id, name")
      .in(
        "id",
        Array.from(
          new Set(
            enrollments
              .map((row) => row.class_id)
              .filter(
                (id): id is string =>
                  Boolean(id),
              ),
          ),
        ),
      ),
    supabaseAdmin
      .from(
        "student_family_campaign_task_progress",
      )
      .select(
        "student_id, task_id, current_value, completed_at",
      )
      .eq("campaign_id", campaignId)
      .in("student_id", studentIds),
  ]);

  if (
    studentsResponse.error ||
    classesResponse.error ||
    progressResponse.error
  ) {
    return null;
  }

  const classNameById = new Map(
    (classesResponse.data ?? []).map((row) => [
      row.id,
      row.name,
    ]),
  );

  const enrollmentClassIdsByStudent =
    new Map<string, string[]>();

  for (const enrollment of enrollments) {
    if (!enrollment.class_id) continue;

    const current =
      enrollmentClassIdsByStudent.get(
        enrollment.student_id,
      ) ?? [];

    if (!current.includes(enrollment.class_id)) {
      current.push(enrollment.class_id);
    }

    enrollmentClassIdsByStudent.set(
      enrollment.student_id,
      current,
    );
  }

  const progressRows =
    progressResponse.data ?? [];

  const students: CampaignStudentProgress[] =
    (studentsResponse.data ?? [])
      .map((student) => {
        const taskStates = tasks.map(
          (task) => {
            const row =
              progressRows.find(
                (progress) =>
                  progress.student_id ===
                    student.id &&
                  progress.task_id ===
                    task.id,
              ) ?? null;

            const currentValue =
              row?.current_value ?? 0;

            const completed =
              task.taskType === "check"
                ? Boolean(row?.completed_at)
                : currentValue >=
                  (task.targetValue ?? 1);

            return {
              taskId: task.id,
              currentValue,
              completed,
              completedAt:
                row?.completed_at ?? null,
            };
          },
        );

        const completedTaskCount =
          taskStates.filter(
            (task) => task.completed,
          ).length;

        const classNames = (
          enrollmentClassIdsByStudent.get(
            student.id,
          ) ?? []
        )
          .map((classId) =>
            classNameById.get(classId),
          )
          .filter(
            (value): value is string =>
              Boolean(value),
          );

        return {
          studentId: student.id,
          studentName: `${student.first_name} ${student.last_name}`.trim(),
          classNames,
          completedTaskCount,
          taskCount: tasks.length,
          percent:
            tasks.length === 0
              ? 0
              : Math.round(
                  (completedTaskCount /
                    tasks.length) *
                    100,
                ),
          tasks: taskStates,
        };
      })
      .sort((a, b) =>
        a.studentName.localeCompare(
          b.studentName,
          locale === "de"
            ? "de"
            : "tr",
        ),
      );

  const classNames = Array.from(
    new Set(
      students.flatMap(
        (student) => student.classNames,
      ),
    ),
  );

  return {
    id: campaign.id,
    category: campaign.category,
    status: campaign.status,
    startsOn: campaign.starts_on,
    endsOn: campaign.ends_on,
    title:
      content?.title ??
      (locale === "de"
        ? "Kampagne"
        : "Kampanya"),
    description: content?.description ?? "",
    targetLabel: isAllStudents
      ? locale === "de"
        ? "Alle Schüler"
        : "Tüm öğrenciler"
      : classNames.join(", "),
    tasks,
    students,
    canTrack,
  };
}