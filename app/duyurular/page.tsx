import type { ReactNode } from "react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth";
import { getAnnouncementTeacherAssignedClassIds } from "@/lib/announcements/access";
import { getGuardianActiveClassIds } from "@/lib/guardian/access";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";
import EmptyState from "@/components/ui/EmptyState";
import ToastNotification from "@/components/ui/ToastNotification";

type AnnouncementStatus = "draft" | "published" | "archived";
type AnnouncementPriority = "normal" | "important" | "urgent";
type AnnouncementAudience = "all" | "teachers" | "guardians";
type AdminView = "active" | "drafts" | "history";

type AnnouncementRow = {
  id: string;
  status: AnnouncementStatus;
  priority: AnnouncementPriority;
  publish_at: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
};

type AnnouncementContentRow = {
  announcement_id: string;
  locale: "tr" | "de";
  title: string;
  body: string;
};

type AnnouncementTargetRow = {
  announcement_id: string;
  audience: AnnouncementAudience;
  class_id: string | null;
  classes: { name: string } | null;
};

type AnnouncementReadRow = {
  announcement_id: string;
  user_id: string;
  first_read_at: string;
  last_read_at: string;
  open_count: number;
};

type Props = {
  searchParams: Promise<{
    success?: string;
    error?: string;
    view?: string;
  }>;
};

function formatDateTime(value: string | null, locale: string) {
  if (!value) return null;

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Berlin",
  }).format(parsed);
}

function excerpt(body: string, maxLength = 220) {
  const normalized = body.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength).trimEnd()}…`;
}

function statusTone(status: AnnouncementStatus) {
  if (status === "published") return "success" as const;
  if (status === "draft") return "warning" as const;
  return "neutral" as const;
}

function priorityTone(priority: AnnouncementPriority) {
  if (priority === "urgent") return "danger" as const;
  if (priority === "important") return "warning" as const;
  return "info" as const;
}

function isCurrentlyVisible(
  announcement: AnnouncementRow,
  now: Date,
) {
  if (announcement.status !== "published") return false;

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

function isExpired(
  announcement: AnnouncementRow,
  now: Date,
) {
  return Boolean(
    announcement.expires_at &&
      new Date(announcement.expires_at).getTime() <= now.getTime(),
  );
}

function isScheduled(
  announcement: AnnouncementRow,
  now: Date,
) {
  return Boolean(
    announcement.status === "published" &&
      announcement.publish_at &&
      new Date(announcement.publish_at).getTime() > now.getTime(),
  );
}

function matchesTarget(
  target: AnnouncementTargetRow,
  role: string,
  assignedClassIds: ReadonlySet<string>,
) {
  if (!target.class_id) {
    if (target.audience === "all") return true;
    if (target.audience === "teachers") return role === "teacher";
    if (target.audience === "guardians") return role === "guardian";
    return false;
  }

  if (!assignedClassIds.has(target.class_id)) {
    return false;
  }

  if (role === "teacher") {
    return (
      target.audience === "all" ||
      target.audience === "teachers"
    );
  }

  if (role === "guardian") {
    return (
      target.audience === "all" ||
      target.audience === "guardians"
    );
  }

  return false;
}

function getBerlinDateKey(value: string | Date) {
  const date =
    typeof value === "string" ? new Date(value) : value;

  if (Number.isNaN(date.getTime())) return "";

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return year && month && day ? `${year}-${month}-${day}` : "";
}

function addDaysToDateKey(dateKey: string, days: number) {
  const [year, month, day] = dateKey.split("-").map(Number);

  if (!year || !month || !day) return "";

  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);

  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function getWeekBounds(now: Date) {
  const today = getBerlinDateKey(now);
  const [year, month, day] = today.split("-").map(Number);

  if (!year || !month || !day) {
    return {
      start: today,
      end: today,
    };
  }

  const weekday = new Date(
    Date.UTC(year, month - 1, day),
  ).getUTCDay();

  const daysSinceMonday = (weekday + 6) % 7;
  const start = addDaysToDateKey(today, -daysSinceMonday);
  const end = addDaysToDateKey(start, 6);

  return { start, end };
}

function getAnnouncementDateKey(announcement: AnnouncementRow) {
  return getBerlinDateKey(
    announcement.publish_at ?? announcement.created_at,
  );
}

function isInCurrentWeek(
  announcement: AnnouncementRow,
  weekStart: string,
  weekEnd: string,
) {
  const key = getAnnouncementDateKey(announcement);
  return Boolean(key && key >= weekStart && key <= weekEnd);
}

function isInCurrentMonth(
  announcement: AnnouncementRow,
  monthKey: string,
) {
  const key = getAnnouncementDateKey(announcement);
  return Boolean(key && key.startsWith(monthKey));
}

export default async function AnnouncementsPage({
  searchParams,
}: Props) {
  const [currentUser, locale, t, query] = await Promise.all([
    requirePermission("communication.announcements.view"),
    getLocale(),
    getTranslations("Announcements"),
    searchParams,
  ]);

  const successMessage =
    query.success === "announcement-published"
      ? t("success.published")
      : query.success === "announcement-draft-created"
        ? t("success.draftCreated")
        : null;

  const accessErrorMessage =
    query.error === "announcement-unavailable"
      ? t("errors.unavailable")
      : null;

  const requestedView: AdminView =
    query.view === "drafts"
      ? "drafts"
      : query.view === "history"
        ? "history"
        : "active";

  const canManage = hasPermission(
    currentUser.role,
    "communication.announcements.manage",
  );
  const canViewAnalytics = hasPermission(
    currentUser.role,
    "communication.announcements.viewAnalytics",
  );

  const assignedClassIds =
    currentUser.role === "teacher"
      ? new Set(
          await getAnnouncementTeacherAssignedClassIds(
            currentUser,
          ),
        )
      : currentUser.role === "guardian"
        ? new Set(
            await getGuardianActiveClassIds(currentUser),
          )
        : new Set<string>();

  const announcementQuery = supabaseAdmin
    .from("announcements")
    .select(
      "id, status, priority, publish_at, expires_at, created_at, updated_at",
    )
    .order("created_at", { ascending: false });

  if (!canManage) {
    announcementQuery.eq("status", "published");
  }

  const announcementResponse = await announcementQuery;

  if (announcementResponse.error) {
    console.error("[Duyurular alınamadı]", {
      message: announcementResponse.error.message,
      code: announcementResponse.error.code,
    });
  }

  const announcements =
    (announcementResponse.data ?? []) as AnnouncementRow[];
  const announcementIds = announcements.map((item) => item.id);

  let contents: AnnouncementContentRow[] = [];
  let targets: AnnouncementTargetRow[] = [];
  let reads: AnnouncementReadRow[] = [];
  let relatedDataError = false;

  if (announcementIds.length > 0) {
    const [contentResponse, targetResponse, readResponse] =
      await Promise.all([
        supabaseAdmin
          .from("announcement_contents")
          .select("announcement_id, locale, title, body")
          .in("announcement_id", announcementIds),
        supabaseAdmin
          .from("announcement_targets")
          .select(
            "announcement_id, audience, class_id, classes(name)",
          )
          .in("announcement_id", announcementIds),
        canViewAnalytics
          ? supabaseAdmin
              .from("announcement_reads")
              .select(
                "announcement_id, user_id, first_read_at, last_read_at, open_count",
              )
              .in("announcement_id", announcementIds)
          : supabaseAdmin
              .from("announcement_reads")
              .select(
                "announcement_id, user_id, first_read_at, last_read_at, open_count",
              )
              .in("announcement_id", announcementIds)
              .eq("user_id", currentUser.id),
      ]);

    if (
      contentResponse.error ||
      targetResponse.error ||
      readResponse.error
    ) {
      relatedDataError = true;
      console.error("[Duyuru ilişkili verileri alınamadı]", {
        contentError: contentResponse.error?.message ?? null,
        targetError: targetResponse.error?.message ?? null,
        readError: readResponse.error?.message ?? null,
      });
    }

    contents =
      (contentResponse.data ?? []) as AnnouncementContentRow[];
    targets =
      (targetResponse.data ?? []) as unknown as AnnouncementTargetRow[];
    reads = (readResponse.data ?? []) as AnnouncementReadRow[];
  }

  const contentsByAnnouncementId = new Map<
    string,
    AnnouncementContentRow[]
  >();
  for (const content of contents) {
    const existing =
      contentsByAnnouncementId.get(content.announcement_id) ?? [];
    existing.push(content);
    contentsByAnnouncementId.set(content.announcement_id, existing);
  }

  const targetsByAnnouncementId = new Map<
    string,
    AnnouncementTargetRow[]
  >();
  for (const target of targets) {
    const existing =
      targetsByAnnouncementId.get(target.announcement_id) ?? [];
    existing.push(target);
    targetsByAnnouncementId.set(target.announcement_id, existing);
  }

  const readsByAnnouncementId = new Map<
    string,
    AnnouncementReadRow[]
  >();
  for (const read of reads) {
    const existing =
      readsByAnnouncementId.get(read.announcement_id) ?? [];
    existing.push(read);
    readsByAnnouncementId.set(read.announcement_id, existing);
  }

  const now = new Date();

  const accessibleAnnouncements = announcements.filter(
    (announcement) => {
      if (canManage) return true;
      if (!isCurrentlyVisible(announcement, now)) return false;

      const announcementTargets =
        targetsByAnnouncementId.get(announcement.id) ?? [];

      return announcementTargets.some((target) =>
        matchesTarget(
          target,
          currentUser.role,
          assignedClassIds,
        ),
      );
    },
  );

  const getLocalizedContent = (announcementId: string) => {
    const announcementContents =
      contentsByAnnouncementId.get(announcementId) ?? [];

    return (
      announcementContents.find((item) => item.locale === locale) ??
      announcementContents.find((item) => item.locale === "tr") ??
      announcementContents.find((item) => item.locale === "de") ??
      null
    );
  };

  const publishedCount = announcements.filter(
    (item) => item.status === "published",
  ).length;
  const draftCount = announcements.filter(
    (item) => item.status === "draft",
  ).length;

  const ownReadAnnouncementIds = new Set(
    reads
      .filter((read) => read.user_id === currentUser.id)
      .map((read) => read.announcement_id),
  );

  const unreadCount = accessibleAnnouncements.filter(
    (item) => !ownReadAnnouncementIds.has(item.id),
  ).length;

  const totalOpenCount = reads.reduce(
    (total, read) => total + read.open_count,
    0,
  );

  const databaseError =
    Boolean(announcementResponse.error) || relatedDataError;

  const weekBounds = getWeekBounds(now);
  const currentMonthKey = getBerlinDateKey(now).slice(0, 7);

  const renderAnnouncementCard = (
    announcement: AnnouncementRow,
  ) => {
    const content = getLocalizedContent(announcement.id);
    const announcementTargets =
      targetsByAnnouncementId.get(announcement.id) ?? [];
    const announcementReads =
      readsByAnnouncementId.get(announcement.id) ?? [];
    const uniqueReaderCount = new Set(
      announcementReads.map((read) => read.user_id),
    ).size;
    const openCount = announcementReads.reduce(
      (total, read) => total + read.open_count,
      0,
    );
    const hasRead =
      ownReadAnnouncementIds.has(announcement.id);

    return (
      <article
        key={announcement.id}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {canManage && (
                <StatusPill
                  tone={statusTone(announcement.status)}
                >
                  {t(`status.${announcement.status}`)}
                </StatusPill>
              )}

              <StatusPill
                tone={priorityTone(announcement.priority)}
              >
                {t(`priority.${announcement.priority}`)}
              </StatusPill>

              {!canManage && !hasRead && (
                <StatusPill tone="warning">
                  {t("list.newBadge")}
                </StatusPill>
              )}
            </div>

            <h2 className="mt-3 break-words text-xl font-black text-slate-950">
              {content?.title ?? t("fallbacks.missingContent")}
            </h2>

            <p className="mt-2 text-sm font-medium leading-6 text-slate-600">
              {content
                ? excerpt(content.body)
                : t("fallbacks.missingBody")}
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              {announcementTargets.length > 0 ? (
                announcementTargets.map((target) => {
                  const audienceLabel = t(
                    `audience.${target.audience}`,
                  );
                  const label = target.class_id
                    ? `${audienceLabel} · ${
                        target.classes?.name ??
                        t("fallbacks.unknownClass")
                      }`
                    : audienceLabel;

                  return (
                    <span
                      key={`${target.audience}-${target.class_id ?? "global"}`}
                      className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-600"
                    >
                      {label}
                    </span>
                  );
                })
              ) : (
                <span className="text-xs font-bold text-rose-600">
                  {t("list.noTarget")}
                </span>
              )}
            </div>
          </div>

          <div className="grid shrink-0 gap-2 text-xs font-semibold text-slate-500 sm:grid-cols-2 lg:min-w-[300px] lg:grid-cols-1">
            <div className="rounded-xl bg-slate-50 px-3 py-2">
              <span className="block text-[11px] font-black tracking-[0.08em] text-slate-500">
                {t("list.publishAt")}
              </span>
              <span className="mt-1 block text-slate-700">
                {formatDateTime(
                  announcement.publish_at,
                  locale,
                ) ?? t("fallbacks.immediate")}
              </span>
            </div>

            <div className="rounded-xl bg-slate-50 px-3 py-2">
              <span className="block text-[11px] font-black tracking-[0.08em] text-slate-500">
                {t("list.expiresAt")}
              </span>
              <span className="mt-1 block text-slate-700">
                {formatDateTime(
                  announcement.expires_at,
                  locale,
                ) ?? t("fallbacks.noExpiry")}
              </span>
            </div>

            {canViewAnalytics && (
              <div className="rounded-xl border border-violet-100 bg-violet-50 px-3 py-2 text-violet-800">
                <span className="block text-[11px] font-black tracking-[0.08em] text-violet-500">
                  {t("list.readSummary")}
                </span>
                <span className="mt-1 block font-black">
                  {t("list.readSummaryValue", {
                    readers: uniqueReaderCount,
                    opens: openCount,
                  })}
                </span>
              </div>
            )}

            <Link
              href={`/duyurular/${announcement.id}`}
              prefetch={false}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-4 py-2.5 text-sm font-black text-white transition hover:bg-[#1b3140]"
            >
              {t("list.openDetail")}
            </Link>
          </div>
        </div>
      </article>
    );
  };

  const renderAccordionGroup = ({
    id,
    title,
    description,
    items,
    defaultOpen = false,
    tone = "slate",
  }: {
    id: string;
    title: string;
    description: string;
    items: AnnouncementRow[];
    defaultOpen?: boolean;
    tone?: "slate" | "violet" | "amber" | "rose" | "emerald";
  }) => {
    if (items.length === 0) return null;

    const toneClasses = {
      slate: "border-slate-200 bg-slate-50 text-slate-800",
      violet: "border-violet-200 bg-violet-50 text-violet-900",
      amber: "border-amber-200 bg-amber-50 text-amber-900",
      rose: "border-rose-200 bg-rose-50 text-rose-900",
      emerald: "border-emerald-200 bg-emerald-50 text-emerald-900",
    };

    return (
      <details
        key={id}
        open={defaultOpen}
        className="group overflow-hidden rounded-2xl border border-slate-200 bg-white"
      >
        <summary
          className={[
            "flex cursor-pointer list-none items-center justify-between gap-4 border-b px-4 py-4 transition hover:brightness-[0.98] sm:px-5",
            toneClasses[tone],
          ].join(" ")}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-black">{title}</h3>
              <span className="rounded-full bg-white/80 px-2.5 py-1 text-xs font-black shadow-sm">
                {items.length}
              </span>
            </div>
            <p className="mt-1 text-xs font-semibold leading-5 opacity-70">
              {description}
            </p>
          </div>

          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/70 shadow-sm"
          >
            <span className="h-0 w-0 border-x-[6px] border-t-[8px] border-x-transparent border-t-current transition-transform duration-200 group-open:rotate-180" />
          </span>
        </summary>

        <div className="space-y-3 bg-slate-50/60 p-3 sm:p-4">
          {items.map(renderAnnouncementCard)}
        </div>
      </details>
    );
  };

  let organizedContent: ReactNode;

  if (canManage) {
    const activeAnnouncements = accessibleAnnouncements.filter(
      (item) =>
        item.status === "published" &&
        !isExpired(item, now),
    );

    const draftAnnouncements = accessibleAnnouncements.filter(
      (item) => item.status === "draft",
    );

    const historyAnnouncements = accessibleAnnouncements.filter(
      (item) =>
        item.status === "archived" ||
        (item.status === "published" && isExpired(item, now)),
    );

    const selectedAnnouncements =
      requestedView === "drafts"
        ? draftAnnouncements
        : requestedView === "history"
          ? historyAnnouncements
          : activeAnnouncements;

    const scheduledItems =
      requestedView === "active"
        ? selectedAnnouncements.filter((item) =>
            isScheduled(item, now),
          )
        : [];

    const nonScheduledItems =
      requestedView === "active"
        ? selectedAnnouncements.filter(
            (item) => !isScheduled(item, now),
          )
        : selectedAnnouncements;

    const weekItems = nonScheduledItems.filter((item) =>
      isInCurrentWeek(
        item,
        weekBounds.start,
        weekBounds.end,
      ),
    );

    const weekIds = new Set(weekItems.map((item) => item.id));

    const monthItems = nonScheduledItems.filter(
      (item) =>
        !weekIds.has(item.id) &&
        isInCurrentMonth(item, currentMonthKey),
    );

    const groupedIds = new Set([
      ...scheduledItems.map((item) => item.id),
      ...weekItems.map((item) => item.id),
      ...monthItems.map((item) => item.id),
    ]);

    const olderItems = nonScheduledItems.filter(
      (item) => !groupedIds.has(item.id),
    );

    const tabItems: Array<{
      value: AdminView;
      label: string;
      count: number;
    }> = [
      {
        value: "active",
        label: t("organization.tabs.active"),
        count: activeAnnouncements.length,
      },
      {
        value: "drafts",
        label: t("organization.tabs.drafts"),
        count: draftAnnouncements.length,
      },
      {
        value: "history",
        label: t("organization.tabs.history"),
        count: historyAnnouncements.length,
      },
    ];

    organizedContent = (
      <>
        <div className="mb-5 flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2">
          {tabItems.map((tab) => {
            const active = requestedView === tab.value;

            return (
              <Link
                key={tab.value}
                href={`/duyurular?view=${tab.value}`}
                className={[
                  "inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-sm font-black transition",
                  active
                    ? "bg-[#264253] text-white shadow-sm"
                    : "bg-white text-slate-600 hover:bg-slate-100",
                ].join(" ")}
              >
                {tab.label}
                <span
                  className={[
                    "rounded-full px-2 py-0.5 text-xs",
                    active
                      ? "bg-white/15 text-white"
                      : "bg-slate-100 text-slate-500",
                  ].join(" ")}
                >
                  {tab.count}
                </span>
              </Link>
            );
          })}
        </div>

        {selectedAnnouncements.length === 0 ? (
          <EmptyState
            title={t(
              `organization.empty.admin.${requestedView}.title`,
            )}
            description={t(
              `organization.empty.admin.${requestedView}.description`,
            )}
          />
        ) : (
          <div className="space-y-3">
            {requestedView === "active" &&
              renderAccordionGroup({
                id: "scheduled",
                title: t("organization.groups.scheduled.title"),
                description: t(
                  "organization.groups.scheduled.description",
                ),
                items: scheduledItems,
                defaultOpen: true,
                tone: "violet",
              })}

            {renderAccordionGroup({
              id: "week",
              title: t("organization.groups.week.title"),
              description: t(
                "organization.groups.week.description",
              ),
              items: weekItems,
              defaultOpen: true,
              tone: "emerald",
            })}

            {renderAccordionGroup({
              id: "month",
              title: t("organization.groups.month.title"),
              description: t(
                "organization.groups.month.description",
              ),
              items: monthItems,
              defaultOpen: requestedView !== "active",
              tone: "slate",
            })}

            {renderAccordionGroup({
              id: "older",
              title:
                requestedView === "history"
                  ? t("organization.groups.historyOlder.title")
                  : t("organization.groups.older.title"),
              description:
                requestedView === "history"
                  ? t(
                      "organization.groups.historyOlder.description",
                    )
                  : t(
                      "organization.groups.older.description",
                    ),
              items: olderItems,
              defaultOpen: false,
              tone: requestedView === "history" ? "amber" : "slate",
            })}
          </div>
        )}
      </>
    );
  } else {
    const unreadItems = accessibleAnnouncements.filter(
      (item) => !ownReadAnnouncementIds.has(item.id),
    );

    const unreadIds = new Set(
      unreadItems.map((item) => item.id),
    );

    const importantItems = accessibleAnnouncements.filter(
      (item) =>
        !unreadIds.has(item.id) &&
        (item.priority === "important" ||
          item.priority === "urgent"),
    );

    const importantIds = new Set(
      importantItems.map((item) => item.id),
    );

    const regularItems = accessibleAnnouncements.filter(
      (item) =>
        !unreadIds.has(item.id) &&
        !importantIds.has(item.id),
    );

    const weekItems = regularItems.filter((item) =>
      isInCurrentWeek(
        item,
        weekBounds.start,
        weekBounds.end,
      ),
    );

    const weekIds = new Set(weekItems.map((item) => item.id));

    const monthItems = regularItems.filter(
      (item) =>
        !weekIds.has(item.id) &&
        isInCurrentMonth(item, currentMonthKey),
    );

    const organizedIds = new Set([
      ...weekItems.map((item) => item.id),
      ...monthItems.map((item) => item.id),
    ]);

    const olderItems = regularItems.filter(
      (item) => !organizedIds.has(item.id),
    );

    organizedContent =
      accessibleAnnouncements.length === 0 ? (
        <EmptyState
          title={t("empty.viewerTitle")}
          description={t("empty.viewerDescription")}
        />
      ) : (
        <div className="space-y-3">
          {renderAccordionGroup({
            id: "unread",
            title: t("organization.groups.unread.title"),
            description: t(
              "organization.groups.unread.description",
            ),
            items: unreadItems,
            defaultOpen: true,
            tone: "rose",
          })}

          {renderAccordionGroup({
            id: "important",
            title: t("organization.groups.important.title"),
            description: t(
              "organization.groups.important.description",
            ),
            items: importantItems,
            defaultOpen: true,
            tone: "amber",
          })}

          {renderAccordionGroup({
            id: "week",
            title: t("organization.groups.week.title"),
            description: t(
              "organization.groups.week.description",
            ),
            items: weekItems,
            defaultOpen: true,
            tone: "emerald",
          })}

          {renderAccordionGroup({
            id: "month",
            title: t("organization.groups.month.title"),
            description: t(
              "organization.groups.month.description",
            ),
            items: monthItems,
            defaultOpen: false,
            tone: "slate",
          })}

          {renderAccordionGroup({
            id: "older",
            title: t("organization.groups.older.title"),
            description: t(
              "organization.groups.older.description",
            ),
            items: olderItems,
            defaultOpen: false,
            tone: "slate",
          })}
        </div>
      );
  }

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1440px]">
        <PageHeader
          eyebrow={t("header.eyebrow")}
          title={t("header.title")}
          description={
            canManage
              ? t("header.adminDescription")
              : t("header.viewerDescription")
          }
          actions={
            canManage ? (
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill tone="violet">
                  {t("header.adminMode")}
                </StatusPill>
                <Link
                  href="/duyurular/yeni"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-sm font-black text-white transition hover:bg-[#1b3140]"
                >
                  {t("create.actions.new")}
                </Link>
              </div>
            ) : unreadCount > 0 ? (
              <StatusPill tone="warning">
                {t("header.unreadBadge", { count: unreadCount })}
              </StatusPill>
            ) : (
              <StatusPill tone="success">
                {t("header.allRead")}
              </StatusPill>
            )
          }
        />

        {successMessage && (
          <ToastNotification
            type="success"
            title={successMessage}
          />
        )}

        {accessErrorMessage && (
          <ToastNotification
            type="error"
            title={t("errors.accessTitle")}
            description={accessErrorMessage}
          />
        )}

        {databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">{t("databaseError.title")}</p>
            <p className="mt-1 text-sm">
              {t("databaseError.description")}
            </p>
          </div>
        )}

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {canManage ? (
            <>
              <StatCard
                title={t("stats.total")}
                value={announcements.length}
                description={t("stats.totalDescription")}
                tone="brand"
              />
              <StatCard
                title={t("stats.published")}
                value={publishedCount}
                description={t("stats.publishedDescription")}
                tone="emerald"
              />
              <StatCard
                title={t("stats.drafts")}
                value={draftCount}
                description={t("stats.draftsDescription")}
                tone="amber"
              />
              <StatCard
                title={t("stats.opens")}
                value={canViewAnalytics ? totalOpenCount : "—"}
                description={t("stats.opensDescription")}
                tone="violet"
              />
            </>
          ) : (
            <>
              <StatCard
                title={t("stats.visible")}
                value={accessibleAnnouncements.length}
                description={t("stats.visibleDescription")}
                tone="brand"
              />
              <StatCard
                title={t("stats.unread")}
                value={unreadCount}
                description={t("stats.unreadDescription")}
                tone={unreadCount > 0 ? "amber" : "emerald"}
              />
            </>
          )}
        </section>

        <SectionCard
          eyebrow={
            canManage
              ? t("list.adminEyebrow")
              : t("list.viewerEyebrow")
          }
          title={
            canManage
              ? t("list.adminTitle")
              : t("list.viewerTitle")
          }
          description={
            canManage
              ? t("organization.adminDescription")
              : t("organization.viewerDescription")
          }
        >
          {organizedContent}
        </SectionCard>
      </div>
    </main>
  );
}