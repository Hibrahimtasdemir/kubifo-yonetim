import "server-only";

import type { AppUser } from "@/lib/auth";
import { getTeacherAssignedClassIds } from "@/lib/auth";
import { getGuardianActiveClassIds } from "@/lib/guardian/access";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type {
  NotificationCenterItem,
} from "@/lib/notifications/announcementNotifications";

export const CAMPAIGN_NOTIFICATION_TYPE =
  "student_family_campaign_publish";

type CampaignRow = {
  id: string;
  status:
    | "draft"
    | "published"
    | "completed"
    | "archived";
  published_at: string | null;
  created_at: string;
};

type CampaignTargetRow = {
  campaign_id: string;
  target_type:
    | "all_students"
    | "class";
  class_id: string | null;
};

type CampaignContentRow = {
  campaign_id: string;
  locale: "tr" | "de";
  title: string;
  description: string | null;
};

function excerpt(
  value: string,
  maxLength = 180,
) {
  const normalized = value
    .replace(/\s+/g, " ")
    .trim();

  if (
    normalized.length <=
    maxLength
  ) {
    return normalized;
  }

  return `${normalized
    .slice(0, maxLength)
    .trimEnd()}…`;
}

async function getCampaignClassIds(
  user: AppUser,
) {
  if (user.role === "teacher") {
    return getTeacherAssignedClassIds(
      user,
    );
  }

  if (user.role === "guardian") {
    return getGuardianActiveClassIds(
      user,
    );
  }

  return [];
}

function targetMatchesUser({
  targets,
  classIds,
  canViewAll,
}: {
  targets: CampaignTargetRow[];
  classIds: ReadonlySet<string>;
  canViewAll: boolean;
}) {
  if (canViewAll) {
    return true;
  }

  return targets.some(
    (target) =>
      target.target_type ===
        "all_students" ||
      (target.target_type ===
        "class" &&
        Boolean(target.class_id) &&
        classIds.has(
          target.class_id as string,
        )),
  );
}

export async function loadCampaignNotifications({
  user,
  locale,
  readKeys,
}: {
  user: AppUser;
  locale: "tr" | "de";
  readKeys: ReadonlySet<string>;
}): Promise<{
  items: NotificationCenterItem[];
  error: boolean;
}> {
  const canViewAll =
    hasPermission(
      user.role,
      "education.campaigns.viewAll",
    ) ||
    hasPermission(
      user.role,
      "education.campaigns.manageAll",
    );

  const canViewAssigned =
    hasPermission(
      user.role,
      "education.campaigns.viewAssigned",
    );

  const canViewOwnFamily =
    hasPermission(
      user.role,
      "education.campaigns.viewOwnFamily",
    );

  if (
    !canViewAll &&
    !canViewAssigned &&
    !canViewOwnFamily
  ) {
    return {
      items: [],
      error: false,
    };
  }

  const [
    campaignResponse,
    classIds,
  ] = await Promise.all([
    supabaseAdmin
      .from(
        "student_family_campaigns",
      )
      .select(
        "id, status, published_at, created_at",
      )
      .in("status", [
        "published",
        "completed",
      ])
      .not(
        "published_at",
        "is",
        null,
      )
      .order("published_at", {
        ascending: false,
      }),
    getCampaignClassIds(user),
  ]);

  if (campaignResponse.error) {
    console.error(
      "[Kampanya bildirimleri alınamadı]",
      {
        userId: user.id,
        message:
          campaignResponse.error
            .message,
        code:
          campaignResponse.error.code,
      },
    );

    return {
      items: [],
      error: true,
    };
  }

  const campaigns =
    (campaignResponse.data ??
      []) as CampaignRow[];

  if (campaigns.length === 0) {
    return {
      items: [],
      error: false,
    };
  }

  const campaignIds =
    campaigns.map(
      (campaign) => campaign.id,
    );

  const [
    targetResponse,
    contentResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from(
        "student_family_campaign_targets",
      )
      .select(
        "campaign_id, target_type, class_id",
      )
      .in(
        "campaign_id",
        campaignIds,
      ),
    supabaseAdmin
      .from(
        "student_family_campaign_contents",
      )
      .select(
        "campaign_id, locale, title, description",
      )
      .in(
        "campaign_id",
        campaignIds,
      ),
  ]);

  if (
    targetResponse.error ||
    contentResponse.error
  ) {
    console.error(
      "[Kampanya bildirim ilişkileri alınamadı]",
      {
        targetError:
          targetResponse.error,
        contentError:
          contentResponse.error,
      },
    );

    return {
      items: [],
      error: true,
    };
  }

  const targets =
    (targetResponse.data ??
      []) as CampaignTargetRow[];

  const contents =
    (contentResponse.data ??
      []) as CampaignContentRow[];

  const targetsById =
    new Map<
      string,
      CampaignTargetRow[]
    >();

  const contentsById =
    new Map<
      string,
      CampaignContentRow[]
    >();

  for (const target of targets) {
    const current =
      targetsById.get(
        target.campaign_id,
      ) ?? [];

    current.push(target);

    targetsById.set(
      target.campaign_id,
      current,
    );
  }

  for (const content of contents) {
    const current =
      contentsById.get(
        content.campaign_id,
      ) ?? [];

    current.push(content);

    contentsById.set(
      content.campaign_id,
      current,
    );
  }

  const assignedClassIds =
    new Set(classIds);

  const items =
    campaigns
      .filter((campaign) =>
        targetMatchesUser({
          targets:
            targetsById.get(
              campaign.id,
            ) ?? [],
          classIds:
            assignedClassIds,
          canViewAll,
        }),
      )
      .map(
        (
          campaign,
        ): NotificationCenterItem => {
          const rows =
            contentsById.get(
              campaign.id,
            ) ?? [];

          const localized =
            rows.find(
              (row) =>
                row.locale ===
                locale,
            ) ??
            rows.find(
              (row) =>
                row.locale ===
                "tr",
            ) ??
            rows.find(
              (row) =>
                row.locale ===
                "de",
            ) ??
            null;

          const key =
            `${CAMPAIGN_NOTIFICATION_TYPE}:${campaign.id}`;

          return {
            id: campaign.id,
            type: "campaign",
            notificationType:
              CAMPAIGN_NOTIFICATION_TYPE,
            priority: "normal",
            title:
              localized?.title ??
              (locale === "de"
                ? "Neue Kampagne"
                : "Yeni kampanya"),
            excerpt:
              localized?.description
                ? excerpt(
                    localized.description,
                  )
                : locale === "de"
                  ? "Eine neue Schüler- und Familienkampagne wurde veröffentlicht."
                  : "Yeni bir öğrenci ve aile kampanyası yayınlandı.",
            publishedAt:
              campaign.published_at ??
              campaign.created_at,
            isRead:
              readKeys.has(key),
            href:
              `/kampanyalar/${campaign.id}?notificationType=${encodeURIComponent(CAMPAIGN_NOTIFICATION_TYPE)}&sourceId=${encodeURIComponent(campaign.id)}`,
          };
        },
      );

  return {
    items,
    error: false,
  };
}