import "server-only";

import type { AppUser } from "@/lib/auth";
import { getGuardianActiveClassIds } from "@/lib/guardian/access";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type ParentAnnouncementPriority =
  | "normal"
  | "important"
  | "urgent";

export type ParentAnnouncementSummaryItem = {
  id: string;
  priority: ParentAnnouncementPriority;
  title: string;
  excerpt: string;
  publishAt: string | null;
  isRead: boolean;
};

type AnnouncementRow = {
  id: string;
  priority: ParentAnnouncementPriority;
  publish_at: string | null;
  expires_at: string | null;
  created_at: string;
};

type ContentRow = {
  announcement_id: string;
  locale: "tr" | "de";
  title: string;
  body: string;
};

type TargetRow = {
  announcement_id: string;
  audience: "all" | "teachers" | "guardians";
  class_id: string | null;
};

type ReadRow = {
  announcement_id: string;
};

export type ParentAnnouncementSummary = {
  unreadCount: number;
  items: ParentAnnouncementSummaryItem[];
  error: boolean;
};

const DASHBOARD_ANNOUNCEMENT_LIMIT = 8;

function isActiveAnnouncement(
  announcement: AnnouncementRow,
  now: Date,
) {
  if (
    announcement.publish_at &&
    new Date(announcement.publish_at).getTime() > now.getTime()
  ) {
    return false;
  }

  if (
    announcement.expires_at &&
    new Date(announcement.expires_at).getTime() <= now.getTime()
  ) {
    return false;
  }

  return true;
}

function excerpt(body: string, maxLength = 140) {
  const normalized = body.replace(/\s+/g, " ").trim();

  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized.slice(0, maxLength).trimEnd()}…`;
}

export async function getParentDashboardAnnouncementSummary({
  user,
  locale,
}: {
  user: AppUser;
  locale: "tr" | "de";
}): Promise<ParentAnnouncementSummary> {
  if (user.role !== "guardian" || !user.guardianId) {
    return {
      unreadCount: 0,
      items: [],
      error: true,
    };
  }

  const activeClassIds = await getGuardianActiveClassIds(user);

  const announcementResponse = await supabaseAdmin
    .from("announcements")
    .select("id, priority, publish_at, expires_at, created_at")
    .eq("status", "published")
    .order("publish_at", {
      ascending: false,
      nullsFirst: false,
    })
    .order("created_at", {
      ascending: false,
    });

  if (announcementResponse.error) {
    console.error("[Veli dashboard duyuruları alınamadı]", {
      guardianId: user.guardianId,
      message: announcementResponse.error.message,
      code: announcementResponse.error.code,
    });

    return {
      unreadCount: 0,
      items: [],
      error: true,
    };
  }

  const announcements =
    (announcementResponse.data ?? []) as AnnouncementRow[];

  if (announcements.length === 0) {
    return {
      unreadCount: 0,
      items: [],
      error: false,
    };
  }

  const announcementIds = announcements.map(
    (announcement) => announcement.id,
  );

  const [
    contentsResponse,
    targetsResponse,
    readsResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("announcement_contents")
      .select("announcement_id, locale, title, body")
      .in("announcement_id", announcementIds),
    supabaseAdmin
      .from("announcement_targets")
      .select("announcement_id, audience, class_id")
      .in("announcement_id", announcementIds),
    supabaseAdmin
      .from("announcement_reads")
      .select("announcement_id")
      .eq("user_id", user.id)
      .in("announcement_id", announcementIds),
  ]);

  const hasRelationError = Boolean(
    contentsResponse.error ||
      targetsResponse.error ||
      readsResponse.error,
  );

  if (hasRelationError) {
    console.error(
      "[Veli dashboard duyuru ilişkileri alınamadı]",
      {
        guardianId: user.guardianId,
        contentsError:
          contentsResponse.error?.message ?? null,
        targetsError:
          targetsResponse.error?.message ?? null,
        readsError:
          readsResponse.error?.message ?? null,
      },
    );
  }

  const contents =
    (contentsResponse.data ?? []) as ContentRow[];
  const targets =
    (targetsResponse.data ?? []) as TargetRow[];
  const reads =
    (readsResponse.data ?? []) as ReadRow[];

  const contentsByAnnouncementId = new Map<
    string,
    ContentRow[]
  >();

  for (const content of contents) {
    const current =
      contentsByAnnouncementId.get(
        content.announcement_id,
      ) ?? [];

    current.push(content);

    contentsByAnnouncementId.set(
      content.announcement_id,
      current,
    );
  }

  const targetsByAnnouncementId = new Map<
    string,
    TargetRow[]
  >();

  for (const target of targets) {
    const current =
      targetsByAnnouncementId.get(
        target.announcement_id,
      ) ?? [];

    current.push(target);

    targetsByAnnouncementId.set(
      target.announcement_id,
      current,
    );
  }

  const readIds = new Set(
    reads.map((read) => read.announcement_id),
  );

  const guardianClassIds = new Set(activeClassIds);
  const now = new Date();

  const visibleItems = announcements
    .filter((announcement) => {
      if (!isActiveAnnouncement(announcement, now)) {
        return false;
      }

      const announcementTargets =
        targetsByAnnouncementId.get(
          announcement.id,
        ) ?? [];

      return announcementTargets.some(
        (target) => {
          if (!target.class_id) {
            return (
              target.audience === "all" ||
              target.audience === "guardians"
            );
          }

          return (
            guardianClassIds.has(target.class_id) &&
            (target.audience === "all" ||
              target.audience === "guardians")
          );
        },
      );
    })
    .map((announcement) => {
      const announcementContents =
        contentsByAnnouncementId.get(
          announcement.id,
        ) ?? [];

      const localized =
        announcementContents.find(
          (content) => content.locale === locale,
        ) ??
        announcementContents.find(
          (content) => content.locale === "tr",
        ) ??
        announcementContents.find(
          (content) => content.locale === "de",
        ) ??
        null;

      return {
        id: announcement.id,
        priority: announcement.priority,
        title:
          localized?.title ??
          (locale === "de"
            ? "Mitteilung"
            : "Duyuru"),
        excerpt: localized?.body
          ? excerpt(localized.body)
          : "",
        publishAt: announcement.publish_at,
        isRead: readIds.has(announcement.id),
      } satisfies ParentAnnouncementSummaryItem;
    });

  return {
    unreadCount: visibleItems.filter(
      (item) => !item.isRead,
    ).length,
    items: visibleItems.slice(
      0,
      DASHBOARD_ANNOUNCEMENT_LIMIT,
    ),
    error: hasRelationError,
  };
}