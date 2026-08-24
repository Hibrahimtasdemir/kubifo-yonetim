import "server-only";

import type { AppUser } from "@/lib/auth";
import { getAnnouncementTeacherAssignedClassIds } from "@/lib/announcements/access";
import { getGuardianActiveClassIds } from "@/lib/guardian/access";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  CAMPAIGN_NOTIFICATION_TYPE,
  loadCampaignNotifications,
} from "@/lib/notifications/campaignNotifications";

export type NotificationPriority =
  | "normal"
  | "important"
  | "urgent";

export type NotificationCenterItem = {
  id: string;
  type: "announcement" | "family_participation" | "campaign";
  notificationType: string;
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

const FAMILY_NOTIFICATION_TYPES = [
  "family_participation_submission",
  "family_participation_review",
  "family_participation_publish",
] as const;

type FamilyNotificationType =
  (typeof FAMILY_NOTIFICATION_TYPES)[number];

type AnnouncementRow = {
  id: string;
  priority: NotificationPriority;
  publish_at: string | null;
  expires_at: string | null;
  created_at: string;
};

type AnnouncementTargetRow = {
  announcement_id: string;
  audience: "all" | "teachers" | "guardians";
  class_id: string | null;
};

type AnnouncementContentRow = {
  announcement_id: string;
  locale: "tr" | "de";
  title: string;
  body: string;
};

type FamilyItemRow = {
  id: string;
  status: "draft" | "published" | "archived";
  approval_status:
    | "draft"
    | "pending"
    | "approved"
    | "rejected";
  created_by_user_id: string;
  available_from: string | null;
  due_date: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  published_at: string | null;
  review_note: string | null;
  created_at: string;
};

type FamilyTargetRow = {
  item_id: string;
  target_type: "all_guardians" | "class";
  class_id: string | null;
};

type FamilyContentRow = {
  item_id: string;
  locale: "tr" | "de";
  title: string;
  description: string | null;
};

type NotificationStateRow = {
  notification_type: string;
  source_id: string;
};

function excerpt(value: string, maxLength = 180) {
  const normalized = value.replace(/\s+/g, " ").trim();

  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized.slice(0, maxLength).trimEnd()}…`;
}

function getTodayInBerlin() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

async function getRoleClassIds(user: AppUser) {
  if (user.role === "teacher") {
    return getAnnouncementTeacherAssignedClassIds(user);
  }

  if (user.role === "guardian") {
    return getGuardianActiveClassIds(user);
  }

  return [];
}

function announcementTargetMatchesUser({
  target,
  user,
  classIds,
  canManageAnnouncements,
}: {
  target: AnnouncementTargetRow;
  user: AppUser;
  classIds: ReadonlySet<string>;
  canManageAnnouncements: boolean;
}) {
  if (canManageAnnouncements) return true;

  if (!target.class_id) {
    if (target.audience === "all") return true;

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

  if (!classIds.has(target.class_id)) return false;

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

async function loadReadStates(
  userId: string,
): Promise<{
  keys: Set<string>;
  error: boolean;
}> {
  const response = await supabaseAdmin
    .from("notification_user_states")
    .select("notification_type, source_id")
    .eq("user_id", userId);

  if (response.error) {
    console.error("[Bildirim okunma durumları alınamadı]", {
      userId,
      message: response.error.message,
      code: response.error.code,
    });

    return {
      keys: new Set<string>(),
      error: true,
    };
  }

  return {
    keys: new Set(
      ((response.data ?? []) as NotificationStateRow[]).map(
        (row) => `${row.notification_type}:${row.source_id}`,
      ),
    ),
    error: false,
  };
}

async function loadAnnouncementNotifications({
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
  const canManageAnnouncements = hasPermission(
    user.role,
    "communication.announcements.manage",
  );

  const [announcementResponse, assignedClassIds] =
    await Promise.all([
      supabaseAdmin
        .from("announcements")
        .select(
          "id, priority, publish_at, expires_at, created_at",
        )
        .eq("status", "published"),
      getRoleClassIds(user),
    ]);

  if (announcementResponse.error) {
    console.error("[Bildirim merkezi duyuruları alınamadı]", {
      userId: user.id,
      message: announcementResponse.error.message,
      code: announcementResponse.error.code,
    });

    return { items: [], error: true };
  }

  const now = new Date();
  const announcements = (
    (announcementResponse.data ?? []) as AnnouncementRow[]
  ).filter((announcement) => {
    if (
      announcement.publish_at &&
      new Date(announcement.publish_at).getTime() >
        now.getTime()
    ) {
      return false;
    }

    if (
      announcement.expires_at &&
      new Date(announcement.expires_at).getTime() <=
        now.getTime()
    ) {
      return false;
    }

    return true;
  });

  if (announcements.length === 0) {
    return { items: [], error: false };
  }

  const announcementIds = announcements.map(
    (announcement) => announcement.id,
  );

  const [targetResponse, contentResponse, legacyReadResponse] =
    await Promise.all([
      supabaseAdmin
        .from("announcement_targets")
        .select("announcement_id, audience, class_id")
        .in("announcement_id", announcementIds),
      supabaseAdmin
        .from("announcement_contents")
        .select("announcement_id, locale, title, body")
        .in("announcement_id", announcementIds),
      canManageAnnouncements
        ? Promise.resolve({
            data: [] as Array<{ announcement_id: string }>,
            error: null,
          })
        : supabaseAdmin
            .from("announcement_reads")
            .select("announcement_id")
            .eq("user_id", user.id)
            .in("announcement_id", announcementIds),
    ]);

  if (targetResponse.error || contentResponse.error) {
    console.error("[Bildirim merkezi duyuru ilişkileri alınamadı]", {
      targetError: targetResponse.error,
      contentError: contentResponse.error,
    });

    return { items: [], error: true };
  }

  const targets =
    (targetResponse.data ?? []) as AnnouncementTargetRow[];
  const contents =
    (contentResponse.data ?? []) as AnnouncementContentRow[];
  const legacyReadIds = new Set(
    (legacyReadResponse.data ?? []).map(
      (row) => row.announcement_id,
    ),
  );
  const classIds = new Set(assignedClassIds);

  const targetsById = new Map<
    string,
    AnnouncementTargetRow[]
  >();
  const contentsById = new Map<
    string,
    AnnouncementContentRow[]
  >();

  for (const target of targets) {
    const current =
      targetsById.get(target.announcement_id) ?? [];
    current.push(target);
    targetsById.set(target.announcement_id, current);
  }

  for (const content of contents) {
    const current =
      contentsById.get(content.announcement_id) ?? [];
    current.push(content);
    contentsById.set(content.announcement_id, current);
  }

  const items = announcements
    .filter((announcement) =>
      (
        targetsById.get(announcement.id) ?? []
      ).some((target) =>
        announcementTargetMatchesUser({
          target,
          user,
          classIds,
          canManageAnnouncements,
        }),
      ),
    )
    .map((announcement): NotificationCenterItem => {
      const localizedRows =
        contentsById.get(announcement.id) ?? [];
      const localized =
        localizedRows.find(
          (content) => content.locale === locale,
        ) ??
        localizedRows.find(
          (content) => content.locale === "tr",
        ) ??
        localizedRows.find(
          (content) => content.locale === "de",
        ) ??
        null;

      const notificationType = "announcement";
      const stateKey = `${notificationType}:${announcement.id}`;

      return {
        id: announcement.id,
        type: "announcement",
        notificationType,
        priority: announcement.priority,
        title:
          localized?.title ??
          (locale === "de" ? "Mitteilung" : "Duyuru"),
        excerpt: localized?.body
          ? excerpt(localized.body)
          : "",
        publishedAt:
          announcement.publish_at ?? announcement.created_at,
        isRead:
          canManageAnnouncements ||
          legacyReadIds.has(announcement.id) ||
          readKeys.has(stateKey),
        href: `/duyurular/${announcement.id}`,
      };
    });

  return {
    items,
    error: Boolean(legacyReadResponse.error),
  };
}

function familyTargetMatchesUser(
  targets: FamilyTargetRow[],
  classIds: ReadonlySet<string>,
) {
  return targets.some(
    (target) =>
      target.target_type === "all_guardians" ||
      (target.target_type === "class" &&
        Boolean(target.class_id) &&
        classIds.has(target.class_id as string)),
  );
}

async function loadFamilyParticipationNotifications({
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
  if (
    !hasPermission(
      user.role,
      "communication.familyParticipation.view",
    )
  ) {
    return { items: [], error: false };
  }

  const itemResponse = await supabaseAdmin
    .from("family_participation_items")
    .select(
      "id, status, approval_status, created_by_user_id, available_from, due_date, submitted_at, reviewed_at, published_at, review_note, created_at",
    )
    .order("created_at", { ascending: false });

  if (itemResponse.error) {
    console.error(
      "[Aile Katılımı bildirim içerikleri alınamadı]",
      itemResponse.error,
    );
    return { items: [], error: true };
  }

  const items = (itemResponse.data ?? []) as FamilyItemRow[];
  if (items.length === 0) {
    return { items: [], error: false };
  }

  const itemIds = items.map((item) => item.id);
  const [targetResponse, contentResponse, assignedClassIds] =
    await Promise.all([
      supabaseAdmin
        .from("family_participation_targets")
        .select("item_id, target_type, class_id")
        .in("item_id", itemIds),
      supabaseAdmin
        .from("family_participation_contents")
        .select("item_id, locale, title, description")
        .in("item_id", itemIds),
      getRoleClassIds(user),
    ]);

  if (targetResponse.error || contentResponse.error) {
    console.error(
      "[Aile Katılımı bildirim ilişkileri alınamadı]",
      {
        targetError: targetResponse.error,
        contentError: contentResponse.error,
      },
    );
    return { items: [], error: true };
  }

  const targets =
    (targetResponse.data ?? []) as FamilyTargetRow[];
  const contents =
    (contentResponse.data ?? []) as FamilyContentRow[];
  const targetsById = new Map<string, FamilyTargetRow[]>();
  const contentsById = new Map<string, FamilyContentRow[]>();
  const classIds = new Set(assignedClassIds);
  const today = getTodayInBerlin();

  for (const target of targets) {
    const current = targetsById.get(target.item_id) ?? [];
    current.push(target);
    targetsById.set(target.item_id, current);
  }

  for (const content of contents) {
    const current = contentsById.get(content.item_id) ?? [];
    current.push(content);
    contentsById.set(content.item_id, current);
  }

  function localizedFor(itemId: string) {
    const rows = contentsById.get(itemId) ?? [];
    return (
      rows.find((row) => row.locale === locale) ??
      rows.find((row) => row.locale === "tr") ??
      rows.find((row) => row.locale === "de") ??
      null
    );
  }

  function href(
    itemId: string,
    notificationType: FamilyNotificationType,
  ) {
    const params = new URLSearchParams({
      notificationType,
      sourceId: itemId,
      focus: itemId,
    });

    return `/aile-katilimi?${params.toString()}`;
  }

  const result: NotificationCenterItem[] = [];
  const canApprove = hasPermission(
    user.role,
    "communication.familyParticipation.approve",
  );

  for (const item of items) {
    const localized = localizedFor(item.id);
    const title = localized?.title ?? "—";

    if (
      canApprove &&
      item.approval_status === "pending" &&
      item.submitted_at
    ) {
      const notificationType =
        "family_participation_submission";
      const key = `${notificationType}:${item.id}`;

      result.push({
        id: item.id,
        type: "family_participation",
        notificationType,
        priority: "important",
        title:
          locale === "de"
            ? "Familieninhalt wartet auf Freigabe"
            : "Aile katılım içeriği onay bekliyor",
        excerpt:
          locale === "de"
            ? `„${title}“ wurde von einer Lehrkraft zur Freigabe eingereicht.`
            : `“${title}” öğretmen tarafından onaya gönderildi.`,
        publishedAt: item.submitted_at,
        isRead: readKeys.has(key),
        href: href(item.id, notificationType),
      });

      continue;
    }

    if (
      user.role === "teacher" &&
      item.created_by_user_id === user.id &&
      item.reviewed_at &&
      (item.approval_status === "approved" ||
        item.approval_status === "rejected")
    ) {
      const notificationType =
        "family_participation_review";
      const key = `${notificationType}:${item.id}`;
      const approved =
        item.approval_status === "approved";

      result.push({
        id: item.id,
        type: "family_participation",
        notificationType,
        priority: approved ? "normal" : "important",
        title: approved
          ? locale === "de"
            ? "Dein Inhalt wurde freigegeben"
            : "İçeriğin onaylandı"
          : locale === "de"
            ? "Dein Inhalt wurde zurückgegeben"
            : "İçeriğin düzenleme için geri gönderildi",
        excerpt: approved
          ? locale === "de"
            ? `„${title}“ wurde freigegeben und veröffentlicht.`
            : `“${title}” onaylandı ve yayınlandı.`
          : locale === "de"
            ? `„${title}“ wurde zur Überarbeitung zurückgegeben.${item.review_note ? ` Hinweis: ${item.review_note}` : ""}`
            : `“${title}” düzenleme için geri gönderildi.${item.review_note ? ` Not: ${item.review_note}` : ""}`,
        publishedAt: item.reviewed_at,
        isRead: readKeys.has(key),
        href: href(item.id, notificationType),
      });

      continue;
    }

    if (
      (user.role === "teacher" || user.role === "guardian") &&
      item.status === "published" &&
      item.approval_status === "approved" &&
      item.published_at &&
      (!item.available_from ||
        item.available_from <= today) &&
      !(
        user.role === "teacher" &&
        item.created_by_user_id === user.id
      )
    ) {
      const itemTargets = targetsById.get(item.id) ?? [];

      if (!familyTargetMatchesUser(itemTargets, classIds)) {
        continue;
      }

      const notificationType =
        "family_participation_publish";
      const key = `${notificationType}:${item.id}`;

      result.push({
        id: item.id,
        type: "family_participation",
        notificationType,
        priority: "normal",
        title:
          locale === "de"
            ? "Neuer Inhalt zur Familienbeteiligung"
            : "Yeni aile katılım içeriği",
        excerpt:
          locale === "de"
            ? `„${title}“ wurde veröffentlicht.`
            : `“${title}” yayınlandı.`,
        publishedAt: item.published_at,
        isRead: readKeys.has(key),
        href: href(item.id, notificationType),
      });
    }
  }

  return { items: result, error: false };
}

export async function markNotificationRead({
  user,
  notificationType,
  sourceId,
}: {
  user: AppUser;
  notificationType: string;
  sourceId: string;
}) {
  const allowed =
    notificationType === "announcement" ||
    notificationType ===
      CAMPAIGN_NOTIFICATION_TYPE ||
    FAMILY_NOTIFICATION_TYPES.includes(
      notificationType as FamilyNotificationType,
    );

  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  if (!allowed || !uuidPattern.test(sourceId)) {
    return;
  }

  const response = await supabaseAdmin
    .from("notification_user_states")
    .upsert(
      {
        user_id: user.id,
        notification_type: notificationType,
        source_id: sourceId,
        read_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        onConflict:
          "user_id,notification_type,source_id",
      },
    );

  if (response.error) {
    console.error("[Bildirim okundu işaretlenemedi]", {
      userId: user.id,
      notificationType,
      sourceId,
      message: response.error.message,
    });
  }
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
  const readState = await loadReadStates(user.id);

  const [
    announcements,
    familyParticipation,
    campaigns,
  ] = await Promise.all([
    loadAnnouncementNotifications({
      user,
      locale,
      readKeys: readState.keys,
    }),
    loadFamilyParticipationNotifications({
      user,
      locale,
      readKeys: readState.keys,
    }),
    loadCampaignNotifications({
      user,
      locale,
      readKeys: readState.keys,
    }),
  ]);

  const items = [
    ...announcements.items,
    ...familyParticipation.items,
    ...campaigns.items,
  ]
    .sort((a, b) => {
      const aTime = a.publishedAt
        ? new Date(a.publishedAt).getTime()
        : 0;
      const bTime = b.publishedAt
        ? new Date(b.publishedAt).getTime()
        : 0;

      return bTime - aTime;
    })
    .slice(0, Math.max(1, limit));

  return {
    unreadCount: items.filter((item) => !item.isRead)
      .length,
    items,
    error:
      readState.error ||
      announcements.error ||
      familyParticipation.error ||
      campaigns.error,
  };
}

export async function getNotificationUnreadCount(
  user: AppUser,
) {
  const data = await getNotificationCenterData({
    user,
    locale: "tr",
    limit: 100,
  });

  return data.unreadCount;
}

export async function getUnreadAnnouncementNotificationIds(
  user: AppUser,
) {
  const data = await getNotificationCenterData({
    user,
    locale: "tr",
    limit: 100,
  });

  return data.items
    .filter(
      (item) =>
        item.type === "announcement" && !item.isRead,
    )
    .map((item) => item.id);
}