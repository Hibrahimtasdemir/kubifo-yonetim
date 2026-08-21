import "server-only";

import type { AppUser } from "@/lib/auth";
import { getAnnouncementTeacherAssignedClassIds } from "@/lib/announcements/access";
import { getGuardianActiveClassIds } from "@/lib/guardian/access";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type NotificationPriority =
  | "normal"
  | "important"
  | "urgent";

export type NotificationCenterItem = {
  id: string;
  type: "announcement";
  priority: NotificationPriority;
  title: string;
  excerpt: string;
  publishedAt: string | null;
  isRead: boolean;
  href: string;
};

export type NotificationCenterData = {
  unreadCount: number;
  items: NotificationCenterItem[];
  error: boolean;
};

type AnnouncementRow = {
  id: string;
  priority: NotificationPriority;
  publish_at: string | null;
  expires_at: string | null;
  created_at: string;
};

type TargetRow = {
  announcement_id: string;
  audience: "all" | "teachers" | "guardians";
  class_id: string | null;
};

type AnnouncementReadRow = {
  announcement_id: string;
};

type NotificationStateRow = {
  source_id: string;
};

type ContentRow = {
  announcement_id: string;
  locale: "tr" | "de";
  title: string;
  body: string;
};

type VisibleBaseData = {
  announcements: AnnouncementRow[];
  readIds: Set<string>;
  canManageAnnouncements: boolean;
  error: boolean;
};

function isCurrentlyVisible(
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

function excerpt(
  body: string,
  maxLength = 180,
) {
  const normalized = body
    .replace(/\s+/g, " ")
    .trim();

  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized
    .slice(0, maxLength)
    .trimEnd()}…`;
}

async function getRoleClassIds(
  user: AppUser,
) {
  if (user.role === "teacher") {
    return getAnnouncementTeacherAssignedClassIds(
      user,
    );
  }

  if (user.role === "guardian") {
    return getGuardianActiveClassIds(user);
  }

  return [];
}

function targetMatchesUser({
  target,
  user,
  classIds,
  canManageAnnouncements,
}: {
  target: TargetRow;
  user: AppUser;
  classIds: ReadonlySet<string>;
  canManageAnnouncements: boolean;
}) {
  if (canManageAnnouncements) {
    return true;
  }

  if (!target.class_id) {
    if (target.audience === "all") {
      return true;
    }

    if (
      target.audience === "teachers" &&
      user.role === "teacher"
    ) {
      return true;
    }

    if (
      target.audience === "guardians" &&
      user.role === "guardian"
    ) {
      return true;
    }

    return false;
  }

  if (!classIds.has(target.class_id)) {
    return false;
  }

  if (user.role === "teacher") {
    return (
      target.audience === "all" ||
      target.audience === "teachers"
    );
  }

  if (user.role === "guardian") {
    return (
      target.audience === "all" ||
      target.audience === "guardians"
    );
  }

  return false;
}

async function loadVisibleAnnouncementBase(
  user: AppUser,
): Promise<VisibleBaseData> {
  if (
    !hasPermission(
      user.role,
      "communication.notifications.view",
    )
  ) {
    return {
      announcements: [],
      readIds: new Set<string>(),
      canManageAnnouncements: false,
      error: false,
    };
  }

  const canManageAnnouncements =
    hasPermission(
      user.role,
      "communication.announcements.manage",
    );

  const [
    announcementResponse,
    assignedClassIds,
  ] = await Promise.all([
    supabaseAdmin
      .from("announcements")
      .select(
        "id, priority, publish_at, expires_at, created_at",
      )
      .eq("status", "published"),
    getRoleClassIds(user),
  ]);

  if (announcementResponse.error) {
    console.error(
      "[Bildirim merkezi duyuruları alınamadı]",
      {
        userId: user.id,
        message:
          announcementResponse.error.message,
        code: announcementResponse.error.code,
      },
    );

    return {
      announcements: [],
      readIds: new Set<string>(),
      canManageAnnouncements,
      error: true,
    };
  }

  const now = new Date();

  const activeAnnouncements = (
    (announcementResponse.data ??
      []) as AnnouncementRow[]
  ).filter((announcement) =>
    isCurrentlyVisible(
      announcement,
      now,
    ),
  );

  if (activeAnnouncements.length === 0) {
    return {
      announcements: [],
      readIds: new Set<string>(),
      canManageAnnouncements,
      error: false,
    };
  }

  const announcementIds =
    activeAnnouncements.map(
      (announcement) => announcement.id,
    );

  const [
    targetResponse,
    announcementReadResponse,
    notificationStateResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("announcement_targets")
      .select(
        "announcement_id, audience, class_id",
      )
      .in(
        "announcement_id",
        announcementIds,
      ),
    canManageAnnouncements
      ? Promise.resolve({
          data: [] as AnnouncementReadRow[],
          error: null,
        })
      : supabaseAdmin
          .from("announcement_reads")
          .select("announcement_id")
          .eq("user_id", user.id)
          .in(
            "announcement_id",
            announcementIds,
          ),
    canManageAnnouncements
      ? Promise.resolve({
          data: [] as NotificationStateRow[],
          error: null,
        })
      : supabaseAdmin
          .from("notification_user_states")
          .select("source_id")
          .eq("user_id", user.id)
          .eq(
            "notification_type",
            "announcement",
          )
          .in(
            "source_id",
            announcementIds,
          ),
  ]);

  if (targetResponse.error) {
    console.error(
      "[Bildirim merkezi duyuru hedefleri alınamadı]",
      {
        userId: user.id,
        message:
          targetResponse.error.message,
        code: targetResponse.error.code,
      },
    );

    return {
      announcements: [],
      readIds: new Set<string>(),
      canManageAnnouncements,
      error: true,
    };
  }

  if (announcementReadResponse.error) {
    console.error(
      "[Bildirim merkezi duyuru okunma bilgileri alınamadı]",
      {
        userId: user.id,
        message:
          announcementReadResponse.error.message,
        code:
          announcementReadResponse.error.code,
      },
    );
  }

  if (notificationStateResponse.error) {
    console.error(
      "[Bildirim merkezi kullanıcı durumu alınamadı]",
      {
        userId: user.id,
        message:
          notificationStateResponse.error.message,
        code:
          notificationStateResponse.error.code,
      },
    );
  }

  const targets =
    (targetResponse.data ??
      []) as TargetRow[];

  const targetsByAnnouncementId =
    new Map<string, TargetRow[]>();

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

  const classIds = new Set(
    assignedClassIds,
  );

  const visibleAnnouncements =
    activeAnnouncements
      .filter((announcement) => {
        const announcementTargets =
          targetsByAnnouncementId.get(
            announcement.id,
          ) ?? [];

        return announcementTargets.some(
          (target) =>
            targetMatchesUser({
              target,
              user,
              classIds,
              canManageAnnouncements,
            }),
        );
      })
      .sort((a, b) => {
        const aTime = new Date(
          a.publish_at ?? a.created_at,
        ).getTime();

        const bTime = new Date(
          b.publish_at ?? b.created_at,
        ).getTime();

        return bTime - aTime;
      });

  const readIds = new Set<string>();

  for (
    const row of
      (announcementReadResponse.data ??
        []) as AnnouncementReadRow[]
  ) {
    readIds.add(row.announcement_id);
  }

  for (
    const row of
      (notificationStateResponse.data ??
        []) as NotificationStateRow[]
  ) {
    readIds.add(row.source_id);
  }

  return {
    announcements:
      visibleAnnouncements,
    readIds,
    canManageAnnouncements,
    error: Boolean(
      announcementReadResponse.error ||
        notificationStateResponse.error,
    ),
  };
}

export async function getNotificationUnreadCount(
  user: AppUser,
) {
  const base =
    await loadVisibleAnnouncementBase(
      user,
    );

  if (base.canManageAnnouncements) {
    return 0;
  }

  return base.announcements.filter(
    (announcement) =>
      !base.readIds.has(
        announcement.id,
      ),
  ).length;
}

export async function getUnreadAnnouncementNotificationIds(
  user: AppUser,
) {
  const base =
    await loadVisibleAnnouncementBase(
      user,
    );

  if (base.canManageAnnouncements) {
    return [] as string[];
  }

  return base.announcements
    .filter(
      (announcement) =>
        !base.readIds.has(
          announcement.id,
        ),
    )
    .map(
      (announcement) =>
        announcement.id,
    );
}

export async function getNotificationCenterData({
  user,
  locale,
  limit = 30,
}: {
  user: AppUser;
  locale: "tr" | "de";
  limit?: number;
}): Promise<NotificationCenterData> {
  const base =
    await loadVisibleAnnouncementBase(
      user,
    );

  const unreadCount =
    base.canManageAnnouncements
      ? 0
      : base.announcements.filter(
          (announcement) =>
            !base.readIds.has(
              announcement.id,
            ),
        ).length;

  const limitedAnnouncements =
    base.announcements.slice(
      0,
      Math.max(1, limit),
    );

  if (
    limitedAnnouncements.length === 0
  ) {
    return {
      unreadCount,
      items: [],
      error: base.error,
    };
  }

  const contentResponse =
    await supabaseAdmin
      .from("announcement_contents")
      .select(
        "announcement_id, locale, title, body",
      )
      .in(
        "announcement_id",
        limitedAnnouncements.map(
          (announcement) =>
            announcement.id,
        ),
      );

  if (contentResponse.error) {
    console.error(
      "[Bildirim merkezi duyuru içerikleri alınamadı]",
      {
        userId: user.id,
        message:
          contentResponse.error.message,
        code:
          contentResponse.error.code,
      },
    );
  }

  const contents =
    (contentResponse.data ??
      []) as ContentRow[];

  const contentsByAnnouncementId =
    new Map<string, ContentRow[]>();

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

  const items =
    limitedAnnouncements.map(
      (announcement) => {
        const announcementContents =
          contentsByAnnouncementId.get(
            announcement.id,
          ) ?? [];

        const localized =
          announcementContents.find(
            (content) =>
              content.locale === locale,
          ) ??
          announcementContents.find(
            (content) =>
              content.locale === "tr",
          ) ??
          announcementContents.find(
            (content) =>
              content.locale === "de",
          ) ??
          null;

        return {
          id: announcement.id,
          type: "announcement",
          priority:
            announcement.priority,
          title:
            localized?.title ??
            (locale === "de"
              ? "Mitteilung"
              : "Duyuru"),
          excerpt: localized?.body
            ? excerpt(
                localized.body,
              )
            : "",
          publishedAt:
            announcement.publish_at ??
            announcement.created_at,
          isRead:
            base.canManageAnnouncements ||
            base.readIds.has(
              announcement.id,
            ),
          href: `/duyurular/${announcement.id}`,
        } satisfies NotificationCenterItem;
      },
    );

  return {
    unreadCount,
    items,
    error:
      base.error ||
      Boolean(
        contentResponse.error,
      ),
  };
}