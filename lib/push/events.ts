import "server-only";

import { sendPushToUser } from "@/lib/push/server";
import {
  getAnnouncementPushRecipientUserIds,
  getCampaignPushRecipientUserIds,
  getFamilyParticipationPushRecipientUserIds,
} from "@/lib/push/recipients";
import { supabaseAdmin } from "@/lib/supabase/admin";

type AnnouncementRow = {
  id: string;
  status: string;
  publish_at: string | null;
  expires_at: string | null;
};

type FamilyItemRow = {
  id: string;
  status: string;
  approval_status: string;
  published_at: string | null;
};

type CampaignRow = {
  id: string;
  status: string;
  published_at: string | null;
};

function isPublishTimeReached(
  publishAt: string | null,
) {
  if (!publishAt) {
    return true;
  }

  const time = new Date(
    publishAt,
  ).getTime();

  return (
    Number.isFinite(time) &&
    time <= Date.now() + 5000
  );
}

async function claimEvent(
  eventKey: string,
  eventType: string,
  sourceId: string,
) {
  const { error } = await supabaseAdmin
    .from("push_delivery_events")
    .insert({
      event_key: eventKey,
      event_type: eventType,
      source_id: sourceId,
    });

  if (!error) {
    return true;
  }

  if (error.code === "23505") {
    return false;
  }

  throw error;
}

async function releaseEvent(
  eventKey: string,
) {
  await supabaseAdmin
    .from("push_delivery_events")
    .delete()
    .eq("event_key", eventKey);
}

async function sendToUsers(
  userIds: string[],
  payload: {
    title: string;
    body: string;
    href: string;
    tag: string;
  },
) {
  for (const userId of userIds) {
    try {
      await sendPushToUser(
        userId,
        payload,
      );
    } catch (error) {
      console.error(
        "[Kullanıcı push gönderimi hata verdi]",
        {
          userId,
          error:
            error instanceof Error
              ? error.message
              : String(error),
        },
      );
    }
  }
}

export async function notifyAnnouncementPublished(
  announcementId: string,
) {
  try {
    const { data, error } =
      await supabaseAdmin
        .from("announcements")
        .select(
          "id, status, publish_at, expires_at",
        )
        .eq("id", announcementId)
        .maybeSingle();

    if (error || !data) {
      return;
    }

    const announcement =
      data as AnnouncementRow;

    const expiresAt = announcement.expires_at
      ? new Date(
          announcement.expires_at,
        ).getTime()
      : null;

    if (
      announcement.status !==
        "published" ||
      !isPublishTimeReached(
        announcement.publish_at,
      ) ||
      (expiresAt !== null &&
        Number.isFinite(expiresAt) &&
        expiresAt <= Date.now())
    ) {
      return;
    }

    const eventStamp =
      announcement.publish_at ??
      "immediate";

    const eventKey =
      `announcement:${announcement.id}:${eventStamp}`;

    const claimed = await claimEvent(
      eventKey,
      "announcement_published",
      announcement.id,
    );

    if (!claimed) {
      return;
    }

    try {
      const userIds =
        await getAnnouncementPushRecipientUserIds(
          announcement.id,
        );

      await sendToUsers(userIds, {
        title: "KUBIFO · Yeni duyuru",
        body:
          "Yeni bir duyuru yayınlandı.",
        href: `/duyurular/${announcement.id}`,
        tag: `announcement-${announcement.id}`,
      });
    } catch (error) {
      await releaseEvent(eventKey);
      throw error;
    }
  } catch (error) {
    console.error(
      "[Duyuru push bildirimi oluşturulamadı]",
      {
        announcementId,
        error:
          error instanceof Error
            ? error.message
            : String(error),
      },
    );
  }
}

export async function deliverDueAnnouncementPushes() {
  const { data, error } =
    await supabaseAdmin.rpc(
      "get_due_announcement_push_ids",
      {
        p_limit: 100,
      },
    );

  if (error) {
    throw error;
  }

  const announcements =
    (data ?? []) as Array<{
      id: string;
    }>;

  let processedCount = 0;

  for (const announcement of announcements) {
    await notifyAnnouncementPublished(
      announcement.id,
    );

    processedCount += 1;
  }

  return {
    processedCount,
  };
}

export async function notifyFamilyParticipationPublished(
  itemId: string,
) {
  try {
    const { data, error } =
      await supabaseAdmin
        .from(
          "family_participation_items",
        )
        .select(
          "id, status, approval_status, published_at",
        )
        .eq("id", itemId)
        .maybeSingle();

    if (error || !data) {
      return;
    }

    const item =
      data as FamilyItemRow;

    if (
      item.status !== "published" ||
      item.approval_status !==
        "approved" ||
      !item.published_at
    ) {
      return;
    }

    const eventKey =
      `family_participation:${item.id}:${item.published_at}`;

    const claimed = await claimEvent(
      eventKey,
      "family_participation_published",
      item.id,
    );

    if (!claimed) {
      return;
    }

    try {
      const userIds =
        await getFamilyParticipationPushRecipientUserIds(
          item.id,
        );

      await sendToUsers(userIds, {
        title:
          "KUBIFO · Aile Katılımı",
        body:
          "Yeni bir aile katılım içeriği yayınlandı.",
        href:
          `/aile-katilimi?focus=${encodeURIComponent(item.id)}`,
        tag:
          `family-participation-${item.id}`,
      });
    } catch (error) {
      await releaseEvent(eventKey);
      throw error;
    }
  } catch (error) {
    console.error(
      "[Aile Katılımı push bildirimi oluşturulamadı]",
      {
        itemId,
        error:
          error instanceof Error
            ? error.message
            : String(error),
      },
    );
  }
}

export async function notifyCampaignPublished(
  campaignId: string,
) {
  try {
    const { data, error } =
      await supabaseAdmin
        .from(
          "student_family_campaigns",
        )
        .select(
          "id, status, published_at",
        )
        .eq("id", campaignId)
        .maybeSingle();

    if (error || !data) {
      return;
    }

    const campaign =
      data as CampaignRow;

    if (
      campaign.status !==
        "published" ||
      !campaign.published_at
    ) {
      return;
    }

    const eventKey =
      `student-family-campaign:${campaign.id}:${campaign.published_at}`;

    const claimed = await claimEvent(
      eventKey,
      "student_family_campaign_published",
      campaign.id,
    );

    if (!claimed) {
      return;
    }

    try {
      const userIds =
        await getCampaignPushRecipientUserIds(
          campaign.id,
        );

      await sendToUsers(userIds, {
        title:
          "KUBIFO · Yeni kampanya",
        body:
          "Yeni bir öğrenci ve aile kampanyası yayınlandı.",
        href:
          `/kampanyalar/${campaign.id}?notificationType=student_family_campaign_publish&sourceId=${encodeURIComponent(campaign.id)}`,
        tag:
          `student-family-campaign-${campaign.id}`,
      });
    } catch (error) {
      await releaseEvent(eventKey);
      throw error;
    }
  } catch (error) {
    console.error(
      "[Kampanya push bildirimi oluşturulamadı]",
      {
        campaignId,
        error:
          error instanceof Error
            ? error.message
            : String(error),
      },
    );
  }
}