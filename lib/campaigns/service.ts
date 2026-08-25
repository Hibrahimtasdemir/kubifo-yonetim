import "server-only";

import type { AppUser } from "@/lib/auth";
import { getTeacherAssignedClassIds } from "@/lib/auth";
import { getGuardianActiveClassIds } from "@/lib/guardian/access";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type CampaignCategory =
  | "reading"
  | "spiritual"
  | "social_responsibility"
  | "family"
  | "values"
  | "custom";

export type CampaignStatus =
  | "draft"
  | "published"
  | "completed"
  | "archived";

export type CampaignListItem = {
  id: string;
  category: CampaignCategory;
  status: CampaignStatus;
  startsOn: string;
  endsOn: string;
  title: string;
  description: string;
  targetLabel: string;
  taskCount: number;
};

type CampaignRow = {
  id: string;
  category: CampaignCategory;
  status: CampaignStatus;
  starts_on: string;
  ends_on: string;
};

type ContentRow = {
  campaign_id: string;
  locale: "tr" | "de";
  title: string;
  description: string | null;
};

type TargetRow = {
  campaign_id: string;
  target_type: "all_students" | "class";
  class_id: string | null;
};

type TaskRow = {
  id: string;
  campaign_id: string;
};

type ClassRow = {
  id: string;
  name: string;
};

export async function getVisibleCampaigns({
  user,
  locale,
}: {
  user: AppUser;
  locale: "tr" | "de";
}): Promise<CampaignListItem[]> {
  const canViewAll = hasPermission(
    user.role,
    "education.campaigns.viewAll",
  );

  const canViewAssigned = hasPermission(
    user.role,
    "education.campaigns.viewAssigned",
  );

  const canViewOwnFamily = hasPermission(
    user.role,
    "education.campaigns.viewOwnFamily",
  );
  const canManageAssigned = hasPermission(
    user.role,
    "education.campaigns.manageAssigned",
  );


  let allowedClassIds: string[] | null = null;

  if (!canViewAll && canViewAssigned) {
    allowedClassIds = await getTeacherAssignedClassIds(user);
  } else if (!canViewAll && canViewOwnFamily) {
    allowedClassIds = await getGuardianActiveClassIds(user);
  }

  const campaignResponse = await supabaseAdmin
    .from("student_family_campaigns")
    .select("id, category, status, starts_on, ends_on")
    .order("starts_on", { ascending: false })
    .order("created_at", { ascending: false });

  if (campaignResponse.error) {
    console.error("[Kampanyalar alınamadı]", campaignResponse.error);
    return [];
  }

  let campaigns =
    (campaignResponse.data ?? []) as CampaignRow[];

  if (!canViewAll && !canManageAssigned) {
    campaigns = campaigns.filter((campaign) =>
      ["published", "completed"].includes(campaign.status),
    );
  }

  if (campaigns.length === 0) {
    return [];
  }

  const ids = campaigns.map((campaign) => campaign.id);

  const [contentResponse, targetResponse, taskResponse] =
    await Promise.all([
      supabaseAdmin
        .from("student_family_campaign_contents")
        .select("campaign_id, locale, title, description")
        .in("campaign_id", ids),
      supabaseAdmin
        .from("student_family_campaign_targets")
        .select("campaign_id, target_type, class_id")
        .in("campaign_id", ids),
      supabaseAdmin
        .from("student_family_campaign_tasks")
        .select("id, campaign_id")
        .in("campaign_id", ids),
    ]);

  if (
    contentResponse.error ||
    targetResponse.error ||
    taskResponse.error
  ) {
    console.error("[Kampanya ilişkileri alınamadı]", {
      contentError: contentResponse.error,
      targetError: targetResponse.error,
      taskError: taskResponse.error,
    });
    return [];
  }

  const contents =
    (contentResponse.data ?? []) as ContentRow[];
  const targets =
    (targetResponse.data ?? []) as TargetRow[];
  const tasks =
    (taskResponse.data ?? []) as TaskRow[];

  const allClassIds = Array.from(
    new Set(
      targets
        .map((target) => target.class_id)
        .filter((id): id is string => Boolean(id)),
    ),
  );

  let classRows: ClassRow[] = [];

  if (allClassIds.length > 0) {
    const classResponse = await supabaseAdmin
      .from("classes")
      .select("id, name")
      .in("id", allClassIds);

    if (!classResponse.error) {
      classRows = (classResponse.data ?? []) as ClassRow[];
    }
  }

  const classNameById = new Map(
    classRows.map((row) => [row.id, row.name]),
  );

  const allowedSet =
    allowedClassIds === null
      ? null
      : new Set(allowedClassIds);

  const visibleCampaigns = campaigns.filter((campaign) => {
    if (canViewAll) return true;

    const rows = targets.filter(
      (target) => target.campaign_id === campaign.id,
    );

    const isPublishedOrCompleted =
      campaign.status === "published" ||
      campaign.status === "completed";

    if (isPublishedOrCompleted) {
      if (
        rows.some(
          (target) => target.target_type === "all_students",
        )
      ) {
        return true;
      }

      return rows.some(
        (target) =>
          Boolean(target.class_id) &&
          Boolean(allowedSet?.has(target.class_id as string)),
      );
    }

    if (!canManageAssigned || rows.length === 0) {
      return false;
    }

    return rows.every(
      (target) =>
        target.target_type === "class" &&
        Boolean(target.class_id) &&
        Boolean(allowedSet?.has(target.class_id as string)),
    );
  });

  return visibleCampaigns.map((campaign) => {
    const localizedRows = contents.filter(
      (content) => content.campaign_id === campaign.id,
    );

    const localized =
      localizedRows.find((row) => row.locale === locale) ??
      localizedRows.find((row) => row.locale === "tr") ??
      localizedRows[0];

    const campaignTargets = targets.filter(
      (target) => target.campaign_id === campaign.id,
    );

    const allStudents = campaignTargets.some(
      (target) => target.target_type === "all_students",
    );

    const classNames = campaignTargets
      .map((target) =>
        target.class_id
          ? classNameById.get(target.class_id)
          : null,
      )
      .filter((value): value is string => Boolean(value));

    const targetLabel = allStudents
      ? locale === "de"
        ? "Alle Schüler"
        : "Tüm öğrenciler"
      : classNames.join(", ") ||
        (locale === "de" ? "Klassen" : "Sınıflar");

    return {
      id: campaign.id,
      category: campaign.category,
      status: campaign.status,
      startsOn: campaign.starts_on,
      endsOn: campaign.ends_on,
      title:
        localized?.title ??
        (locale === "de" ? "Kampagne" : "Kampanya"),
      description: localized?.description ?? "",
      targetLabel,
      taskCount: tasks.filter(
        (task) => task.campaign_id === campaign.id,
      ).length,
    };
  });
}

export async function getActiveClasses() {
  const { data, error } = await supabaseAdmin
    .from("classes")
    .select("id, name, academic_year")
    .eq("is_active", true)
    .order("name");

  if (error) {
    console.error("[Aktif sınıflar alınamadı]", error);
    return [];
  }

  return data ?? [];
}