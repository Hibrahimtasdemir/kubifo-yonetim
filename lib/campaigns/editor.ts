import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";
import type {
  CampaignCategory,
  CampaignStatus,
} from "@/lib/campaigns/service";

export type CampaignEditorTask = {
  id: string;
  taskType: "check" | "counter";
  targetValue: number | null;
  unitTr: string;
  unitDe: string;
  titleTr: string;
  titleDe: string;
  descriptionTr: string;
  descriptionDe: string;
};

export type CampaignEditorData = {
  id: string;
  category: CampaignCategory;
  status: CampaignStatus;
  startsOn: string;
  endsOn: string;
  titleTr: string;
  titleDe: string;
  descriptionTr: string;
  descriptionDe: string;
  targetMode: "all_students" | "classes";
  selectedClassIds: string[];
  tasks: CampaignEditorTask[];
};

export async function getCampaignEditorData(
  campaignId: string,
): Promise<CampaignEditorData | null> {
  const [
    campaignResponse,
    contentResponse,
    targetResponse,
    taskResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("student_family_campaigns")
      .select("id, category, status, starts_on, ends_on")
      .eq("id", campaignId)
      .maybeSingle(),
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
      .select(
        "id, position, task_type, target_value, unit_tr, unit_de",
      )
      .eq("campaign_id", campaignId)
      .order("position"),
  ]);

  if (
    campaignResponse.error ||
    !campaignResponse.data ||
    contentResponse.error ||
    targetResponse.error ||
    taskResponse.error
  ) {
    return null;
  }

  const taskIds = (taskResponse.data ?? []).map(
    (task) => task.id,
  );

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

  const trContent = (contentResponse.data ?? []).find(
    (item) => item.locale === "tr",
  );
  const deContent = (contentResponse.data ?? []).find(
    (item) => item.locale === "de",
  );

  const targets = targetResponse.data ?? [];
  const allStudents = targets.some(
    (target) =>
      target.target_type === "all_students",
  );

  const tasks: CampaignEditorTask[] = (
    taskResponse.data ?? []
  ).map((task) => {
    const contents = (
      taskContentsResponse.data ?? []
    ).filter((item) => item.task_id === task.id);

    const tr = contents.find(
      (item) => item.locale === "tr",
    );
    const de = contents.find(
      (item) => item.locale === "de",
    );

    return {
      id: task.id,
      taskType: task.task_type as
        | "check"
        | "counter",
      targetValue: task.target_value,
      unitTr: task.unit_tr ?? "",
      unitDe: task.unit_de ?? "",
      titleTr: tr?.title ?? "",
      titleDe: de?.title ?? "",
      descriptionTr: tr?.description ?? "",
      descriptionDe: de?.description ?? "",
    };
  });

  return {
    id: campaignResponse.data.id,
    category:
      campaignResponse.data.category as CampaignCategory,
    status:
      campaignResponse.data.status as CampaignStatus,
    startsOn: campaignResponse.data.starts_on,
    endsOn: campaignResponse.data.ends_on,
    titleTr: trContent?.title ?? "",
    titleDe: deContent?.title ?? "",
    descriptionTr: trContent?.description ?? "",
    descriptionDe: deContent?.description ?? "",
    targetMode: allStudents
      ? "all_students"
      : "classes",
    selectedClassIds: targets
      .map((target) => target.class_id)
      .filter(
        (id): id is string =>
          typeof id === "string",
      ),
    tasks,
  };
}