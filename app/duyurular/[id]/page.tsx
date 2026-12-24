import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth";
import { getAnnouncementAccess } from "@/lib/announcements/access";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import StatusPill from "@/components/ui/StatusPill";
import EmptyState from "@/components/ui/EmptyState";
import ToastNotification from "@/components/ui/ToastNotification";
import AnnouncementReadMarker from "@/components/announcements/AnnouncementReadMarker";
import AnnouncementAdminActions from "@/components/announcements/AnnouncementAdminActions";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type Props = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

type ContentRow = {
  locale: "tr" | "de";
  title: string;
  body: string;
};

type TargetRow = {
  audience: "all" | "teachers" | "guardians";
  class_id: string | null;
  classes: {
    name: string;
  } | null;
};

type ReadRow = {
  user_id: string;
  first_read_at: string;
  last_read_at: string;
  open_count: number;
};

type UserProfileRow = {
  id: string;
  full_name: string | null;
  role: string;
};

function formatDateTime(
  value: string | null,
  locale: string,
) {
  if (!value) {
    return null;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Europe/Berlin",
    },
  ).format(date);
}

function statusTone(
  status: "draft" | "published" | "archived",
) {
  if (status === "published") return "success" as const;
  if (status === "draft") return "warning" as const;
  return "neutral" as const;
}

function priorityTone(
  priority: "normal" | "important" | "urgent",
) {
  if (priority === "urgent") return "danger" as const;
  if (priority === "important") return "warning" as const;
  return "info" as const;
}

export default async function AnnouncementDetailPage({
  params,
  searchParams,
}: Props) {
  const [{ id }, query, currentUser, locale, t] =
    await Promise.all([
      params,
      searchParams,
      requirePermission("communication.announcements.view"),
      getLocale(),
      getTranslations("Announcements.detail"),
    ]);

  if (!UUID_PATTERN.test(id)) {
    notFound();
  }

  const access = await getAnnouncementAccess(
    currentUser,
    id,
  );

  if (!access.found || !access.announcement) {
    notFound();
  }

  if (!access.allowed) {
    redirect("/duyurular?error=announcement-unavailable");
  }

  const canManage = hasPermission(
    currentUser.role,
    "communication.announcements.manage",
  );
  const canViewAnalytics = hasPermission(
    currentUser.role,
    "communication.announcements.viewAnalytics",
  );

  const [contentResponse, targetResponse, readResponse] =
    await Promise.all([
      supabaseAdmin
        .from("announcement_contents")
        .select("locale, title, body")
        .eq("announcement_id", id),
      supabaseAdmin
        .from("announcement_targets")
        .select("audience, class_id, classes(name)")
        .eq("announcement_id", id),
      canViewAnalytics
        ? supabaseAdmin
            .from("announcement_reads")
            .select(
              "user_id, first_read_at, last_read_at, open_count",
            )
            .eq("announcement_id", id)
            .order("first_read_at", { ascending: false })
        : Promise.resolve({
            data: [] as ReadRow[],
            error: null,
          }),
    ]);

  if (
    contentResponse.error ||
    targetResponse.error ||
    readResponse.error
  ) {
    console.error("[Duyuru detay verileri alınamadı]", {
      announcementId: id,
      contentError: contentResponse.error?.message ?? null,
      targetError: targetResponse.error?.message ?? null,
      readError: readResponse.error?.message ?? null,
    });
  }

  const contents =
    (contentResponse.data ?? []) as ContentRow[];
  const targets =
    (targetResponse.data ?? []) as unknown as TargetRow[];
  const reads =
    (readResponse.data ?? []) as ReadRow[];

  const localizedContent =
    contents.find((item) => item.locale === locale) ??
    contents.find((item) => item.locale === "tr") ??
    contents.find((item) => item.locale === "de") ??
    null;

  if (!localizedContent) {
    notFound();
  }

  const readerIds = Array.from(
    new Set(reads.map((read) => read.user_id)),
  );

  let profiles: UserProfileRow[] = [];

  if (canViewAnalytics && readerIds.length > 0) {
    const { data, error } = await supabaseAdmin
      .from("user_profiles")
      .select("id, full_name, role")
      .in("id", readerIds);

    if (error) {
      console.error("[Duyuru okuyucu profilleri alınamadı]", {
        announcementId: id,
        message: error.message,
        code: error.code,
      });
    }

    profiles = (data ?? []) as UserProfileRow[];
  }

  const profileById = new Map(
    profiles.map((profile) => [profile.id, profile]),
  );

  const uniqueReaderCount = readerIds.length;
  const totalOpenCount = reads.reduce(
    (total, read) => total + read.open_count,
    0,
  );

  const announcement = access.announcement;

  const successMessage =
    query.success === "announcement-updated"
      ? t("lifecycle.success.updated")
      : query.success === "announcement-published"
        ? t("lifecycle.success.published")
        : query.success === "announcement-archived"
          ? t("lifecycle.success.archived")
          : null;

  const errorMessage =
    query.error === "archived-readonly"
      ? t("lifecycle.errors.archivedReadonly")
      : query.error === "publish-not-allowed"
        ? t("lifecycle.errors.publishNotAllowed")
        : query.error === "publish-failed"
          ? t("lifecycle.errors.publishFailed")
          : query.error === "archive-not-allowed"
            ? t("lifecycle.errors.archiveNotAllowed")
            : query.error === "archive-failed"
              ? t("lifecycle.errors.archiveFailed")
              : query.error === "copy-not-allowed"
                ? t("lifecycle.errors.copyNotAllowed")
                : query.error === "copy-failed"
                  ? t("lifecycle.errors.copyFailed")
                  : query.error
                    ? t("lifecycle.errors.unknown")
                    : null;

  const roleLabels: Record<string, string> = {
    admin: t("roles.admin"),
    finance: t("roles.finance"),
    teacher: t("roles.teacher"),
    guardian: t("roles.guardian"),
    pending: t("roles.pending"),
  };

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      {!canManage && (
        <AnnouncementReadMarker announcementId={id} />
      )}

      <div className="mx-auto max-w-[1200px]">
        <PageHeader
          eyebrow={t("header.eyebrow")}
          title={localizedContent.title}
          description={t("header.description")}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/duyurular"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-black text-slate-700 transition hover:bg-slate-50"
              >
                {t("header.back")}
              </Link>

              {canManage && (
                <AnnouncementAdminActions
                  announcementId={id}
                  status={announcement.status}
                  labels={{
                    edit: t("lifecycle.actions.edit"),
                    publish: t("lifecycle.actions.publish"),
                    archive: t("lifecycle.actions.archive"),
                    copy: t("lifecycle.actions.copy"),
                    publishConfirm: t(
                      "lifecycle.confirm.publish",
                    ),
                    archiveConfirm: t(
                      "lifecycle.confirm.archive",
                    ),
                    copyConfirm: t(
                      "lifecycle.confirm.copy",
                    ),
                  }}
                />
              )}
            </div>
          }
        />

        {successMessage && (
          <ToastNotification
            type="success"
            title={successMessage}
          />
        )}

        {errorMessage && (
          <ToastNotification
            type="error"
            title={t("lifecycle.errors.title")}
            description={errorMessage}
          />
        )}

        <div className="mb-6 flex flex-wrap gap-2">
          <StatusPill tone={statusTone(announcement.status)}>
            {t(`status.${announcement.status}`)}
          </StatusPill>

          <StatusPill tone={priorityTone(announcement.priority)}>
            {t(`priority.${announcement.priority}`)}
          </StatusPill>

          {targets.map((target) => {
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
                className="inline-flex rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-black text-slate-600 shadow-sm"
              >
                {label}
              </span>
            );
          })}
        </div>

        <SectionCard
          className="mb-6"
          eyebrow={t("content.eyebrow")}
          title={t("content.title")}
          description={t("content.description")}
        >
          <article className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
            <h2 className="break-words text-2xl font-black text-slate-950 sm:text-3xl">
              {localizedContent.title}
            </h2>

            <div className="mt-5 whitespace-pre-wrap break-words text-[15px] font-medium leading-8 text-slate-700">
              {localizedContent.body}
            </div>
          </article>
        </SectionCard>

        <SectionCard
          className="mb-6"
          eyebrow={t("timing.eyebrow")}
          title={t("timing.title")}
          description={t("timing.description")}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-[11px] font-black tracking-[0.1em] text-slate-500">
                {t("timing.created")}
              </p>
              <p className="mt-2 text-sm font-black text-slate-800">
                {formatDateTime(
                  announcement.created_at,
                  locale,
                ) ?? "—"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-[11px] font-black tracking-[0.1em] text-slate-500">
                {t("timing.published")}
              </p>
              <p className="mt-2 text-sm font-black text-slate-800">
                {formatDateTime(
                  announcement.publish_at,
                  locale,
                ) ?? t("fallbacks.immediate")}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-[11px] font-black tracking-[0.1em] text-slate-500">
                {t("timing.expires")}
              </p>
              <p className="mt-2 text-sm font-black text-slate-800">
                {formatDateTime(
                  announcement.expires_at,
                  locale,
                ) ?? t("fallbacks.noExpiry")}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-[11px] font-black tracking-[0.1em] text-slate-500">
                {t("timing.updated")}
              </p>
              <p className="mt-2 text-sm font-black text-slate-800">
                {formatDateTime(
                  announcement.updated_at,
                  locale,
                ) ?? "—"}
              </p>
            </div>
          </div>
        </SectionCard>

        {canViewAnalytics && (
          <>
            <section className="mb-6 grid gap-4 sm:grid-cols-2">
              <StatCard
                title={t("analytics.uniqueReaders")}
                value={uniqueReaderCount}
                description={t(
                  "analytics.uniqueReadersDescription",
                )}
                tone="emerald"
              />

              <StatCard
                title={t("analytics.totalOpens")}
                value={totalOpenCount}
                description={t(
                  "analytics.totalOpensDescription",
                )}
                tone="violet"
              />
            </section>

            <SectionCard
              eyebrow={t("analytics.eyebrow")}
              title={t("analytics.title")}
              description={t("analytics.description")}
            >
              {reads.length === 0 ? (
                <EmptyState
                  title={t("analytics.emptyTitle")}
                  description={t(
                    "analytics.emptyDescription",
                  )}
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full border-separate border-spacing-0">
                    <thead>
                      <tr className="text-left text-xs font-black tracking-[0.08em] text-slate-500">
                        <th className="border-b border-slate-200 px-3 py-3">
                          {t("analytics.person")}
                        </th>
                        <th className="border-b border-slate-200 px-3 py-3">
                          {t("analytics.role")}
                        </th>
                        <th className="border-b border-slate-200 px-3 py-3">
                          {t("analytics.firstRead")}
                        </th>
                        <th className="border-b border-slate-200 px-3 py-3">
                          {t("analytics.lastRead")}
                        </th>
                        <th className="border-b border-slate-200 px-3 py-3 text-right">
                          {t("analytics.openCount")}
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {reads.map((read) => {
                        const profile =
                          profileById.get(read.user_id);

                        return (
                          <tr
                            key={read.user_id}
                            className="text-sm text-slate-700"
                          >
                            <td className="border-b border-slate-100 px-3 py-4 font-black text-slate-900">
                              {profile?.full_name?.trim() ||
                                t(
                                  "analytics.unknownUser",
                                )}
                            </td>
                            <td className="border-b border-slate-100 px-3 py-4 font-semibold text-slate-500">
                              {profile
                                ? roleLabels[profile.role] ??
                                  profile.role
                                : "—"}
                            </td>
                            <td className="border-b border-slate-100 px-3 py-4 font-semibold">
                              {formatDateTime(
                                read.first_read_at,
                                locale,
                              ) ?? "—"}
                            </td>
                            <td className="border-b border-slate-100 px-3 py-4 font-semibold">
                              {formatDateTime(
                                read.last_read_at,
                                locale,
                              ) ?? "—"}
                            </td>
                            <td className="border-b border-slate-100 px-3 py-4 text-right text-base font-black text-violet-700">
                              {read.open_count}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </SectionCard>
          </>
        )}
      </div>
    </main>
  );
}