import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";

export type TeacherAnnouncementSummaryItem = {
  id: string;
  priority: "normal" | "important" | "urgent";
  title: string;
  publishAt: string | null;
  isRead: boolean;
};

type AnnouncementRow = {
  id: string;
  priority: "normal" | "important" | "urgent";
  publish_at: string | null;
  expires_at: string | null;
  created_at: string;
};

type ContentRow = {
  announcement_id: string;
  locale: "tr" | "de";
  title: string;
};

type TargetRow = {
  announcement_id: string;
  audience: "all" | "teachers" | "guardians";
  class_id: string | null;
};

type ReadRow = {
  announcement_id: string;
};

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

export async function getTeacherDashboardAnnouncementSummary({
  userId,
  assignedClassIds,
  locale,
}: {
  userId: string;
  assignedClassIds: string[];
  locale: "tr" | "de";
}) {
  const announcementResponse = await supabaseAdmin
    .from("announcements")
    .select("id, priority, publish_at, expires_at, created_at")
    .eq("status", "published")
    .order("publish_at", {
      ascending: false,
      nullsFirst: false,
    })
    .order("created_at", { ascending: false });

  if (announcementResponse.error) {
    console.error("[Teacher portal duyuruları alınamadı]", {
      message: announcementResponse.error.message,
      code: announcementResponse.error.code,
    });

    return {
      unreadCount: 0,
      items: [] as TeacherAnnouncementSummaryItem[],
      error: true,
    };
  }

  const announcements =
    (announcementResponse.data ?? []) as AnnouncementRow[];

  if (announcements.length === 0) {
    return {
      unreadCount: 0,
      items: [] as TeacherAnnouncementSummaryItem[],
      error: false,
    };
  }

  const announcementIds = announcements.map((item) => item.id);

  const [contentResponse, targetResponse, readResponse] =
    await Promise.all([
      supabaseAdmin
        .from("announcement_contents")
        .select("announcement_id, locale, title")
        .in("announcement_id", announcementIds),
      supabaseAdmin
        .from("announcement_targets")
        .select("announcement_id, audience, class_id")
        .in("announcement_id", announcementIds),
      supabaseAdmin
        .from("announcement_reads")
        .select("announcement_id")
        .eq("user_id", userId)
        .in("announcement_id", announcementIds),
    ]);

  if (
    contentResponse.error ||
    targetResponse.error ||
    readResponse.error
  ) {
    console.error("[Teacher portal duyuru ilişkileri alınamadı]", {
      contentError: contentResponse.error?.message ?? null,
      targetError: targetResponse.error?.message ?? null,
      readError: readResponse.error?.message ?? null,
    });
  }

  const contents = (contentResponse.data ?? []) as ContentRow[];
  const targets = (targetResponse.data ?? []) as TargetRow[];
  const reads = (readResponse.data ?? []) as ReadRow[];

  const contentsByAnnouncementId = new Map<string, ContentRow[]>();

  for (const content of contents) {
    const current =
      contentsByAnnouncementId.get(content.announcement_id) ?? [];
    current.push(content);
    contentsByAnnouncementId.set(content.announcement_id, current);
  }

  const targetsByAnnouncementId = new Map<string, TargetRow[]>();

  for (const target of targets) {
    const current =
      targetsByAnnouncementId.get(target.announcement_id) ?? [];
    current.push(target);
    targetsByAnnouncementId.set(target.announcement_id, current);
  }

  const readIds = new Set(reads.map((read) => read.announcement_id));
  const classIds = new Set(assignedClassIds);
  const now = new Date();

  const visibleItems = announcements
    .filter((announcement) => {
      if (!isActiveAnnouncement(announcement, now)) {
        return false;
      }

      const announcementTargets =
        targetsByAnnouncementId.get(announcement.id) ?? [];

      return announcementTargets.some((target) => {
        if (target.class_id === null) {
          return (
            target.audience === "all" ||
            target.audience === "teachers"
          );
        }

        return (
          classIds.has(target.class_id) &&
          (target.audience === "all" ||
            target.audience === "teachers")
        );
      });
    })
    .map((announcement) => {
      const announcementContents =
        contentsByAnnouncementId.get(announcement.id) ?? [];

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
          (locale === "de" ? "Mitteilung" : "Duyuru"),
        publishAt: announcement.publish_at,
        isRead: readIds.has(announcement.id),
      } satisfies TeacherAnnouncementSummaryItem;
    });

  return {
    unreadCount: visibleItems.filter((item) => !item.isRead).length,
    items: visibleItems.slice(0, 3),
    error: Boolean(
      contentResponse.error ||
        targetResponse.error ||
        readResponse.error,
    ),
  };
}