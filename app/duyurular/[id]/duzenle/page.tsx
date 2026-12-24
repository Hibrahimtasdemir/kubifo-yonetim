import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth";
import { getAnnouncementAccess } from "@/lib/announcements/access";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import ToastNotification from "@/components/ui/ToastNotification";
import AnnouncementEditForm from "@/components/announcements/AnnouncementEditForm";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type Props = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
    success?: string;
  }>;
};

type ClassRow = {
  id: string;
  name: string;
};

type ContentRow = {
  locale: "tr" | "de";
  title: string;
  body: string;
};

type TargetRow = {
  audience: "all" | "teachers" | "guardians";
  class_id: string | null;
};

function toBerlinInputParts(value: string | null) {
  if (!value) {
    return {
      date: "",
      time: "",
    };
  }

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    return {
      date: "",
      time: "",
    };
  }

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(parsed);

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${get("hour")}:${get("minute")}`,
  };
}

export default async function EditAnnouncementPage({
  params,
  searchParams,
}: Props) {
  const [{ id }, query, currentUser, t, createT] =
    await Promise.all([
      params,
      searchParams,
      requirePermission("communication.announcements.manage"),
      getTranslations("Announcements.edit"),
      getTranslations("Announcements.create"),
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

  if (access.announcement.status === "archived") {
    redirect(`/duyurular/${id}`);
  }

  const [
    contentResponse,
    targetResponse,
    classesResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("announcement_contents")
      .select("locale, title, body")
      .eq("announcement_id", id),
    supabaseAdmin
      .from("announcement_targets")
      .select("audience, class_id")
      .eq("announcement_id", id),
    supabaseAdmin
      .from("classes")
      .select("id, name")
      .eq("is_active", true)
      .order("name"),
  ]);

  if (
    contentResponse.error ||
    targetResponse.error ||
    classesResponse.error
  ) {
    console.error("[Duyuru düzenleme verileri alınamadı]", {
      announcementId: id,
      contentError: contentResponse.error?.message ?? null,
      targetError: targetResponse.error?.message ?? null,
      classesError: classesResponse.error?.message ?? null,
    });
  }

  const contents =
    (contentResponse.data ?? []) as ContentRow[];
  const targets =
    (targetResponse.data ?? []) as TargetRow[];
  const classes =
    (classesResponse.data ?? []) as ClassRow[];

  const trContent =
    contents.find((item) => item.locale === "tr") ?? null;
  const deContent =
    contents.find((item) => item.locale === "de") ?? null;

  const classTargets = targets.filter(
    (target) => target.class_id,
  );

  const globalTarget = targets.find(
    (target) => !target.class_id,
  );

  const targetMode:
    | "all"
    | "teachers"
    | "guardians"
    | "classes" =
    classTargets.length > 0
      ? "classes"
      : globalTarget?.audience ?? "all";

  const classAudience:
    | "all"
    | "teachers"
    | "guardians" =
    classTargets[0]?.audience ?? "all";

  const selectedClassIds = classTargets
    .map((target) => target.class_id)
    .filter((classId): classId is string => Boolean(classId));

  const publishParts = toBerlinInputParts(
    access.announcement.publish_at,
  );
  const expiresParts = toBerlinInputParts(
    access.announcement.expires_at,
  );

  const knownErrorCodes = new Set([
    "invalid-priority",
    "invalid-target",
    "content-required",
    "incomplete-language",
    "invalid-title",
    "invalid-body",
    "invalid-publish-time",
    "invalid-expiry-time",
    "invalid-window",
    "class-required",
    "class-validation-failed",
    "invalid-class",
    "save-failed",
  ]);

  const errorMessage =
    query.error && knownErrorCodes.has(query.error)
      ? createT(`errors.${query.error}`)
      : query.error
        ? createT("errors.unknown")
        : null;

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1200px]">
        <PageHeader
          eyebrow={t("header.eyebrow")}
          title={t("header.title")}
          description={t("header.description")}
          actions={
            <Link
              href={`/duyurular/${id}`}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-black text-slate-700 transition hover:bg-slate-50"
            >
              {t("header.back")}
            </Link>
          }
        />

        {query.success === "announcement-copied" && (
          <ToastNotification
            type="success"
            title={t("success.copied")}
          />
        )}

        {errorMessage && (
          <ToastNotification
            type="error"
            title={createT("errors.title")}
            description={errorMessage}
          />
        )}

        <AnnouncementEditForm
          announcementId={id}
          classes={classes}
          initialValues={{
            titleTr: trContent?.title ?? "",
            bodyTr: trContent?.body ?? "",
            titleDe: deContent?.title ?? "",
            bodyDe: deContent?.body ?? "",
            priority: access.announcement.priority,
            publishDate: publishParts.date,
            publishTime: publishParts.time,
            expiresDate: expiresParts.date,
            expiresTime: expiresParts.time,
            targetMode,
            classAudience,
            selectedClassIds,
          }}
          labels={{
            content: {
              eyebrow: createT("content.eyebrow"),
              title: createT("content.title"),
              description: createT("content.description"),
              turkish: createT("content.turkish"),
              german: createT("content.german"),
              optional: createT("content.optional"),
              titleLabel: createT("content.titleLabel"),
              titlePlaceholderTr: createT(
                "content.titlePlaceholderTr",
              ),
              titlePlaceholderDe: createT(
                "content.titlePlaceholderDe",
              ),
              bodyLabel: createT("content.bodyLabel"),
              bodyPlaceholderTr: createT(
                "content.bodyPlaceholderTr",
              ),
              bodyPlaceholderDe: createT(
                "content.bodyPlaceholderDe",
              ),
              previewEyebrow: createT(
                "content.previewEyebrow",
              ),
              previewTitle: createT("content.previewTitle"),
              previewDescription: createT(
                "content.previewDescription",
              ),
              previewEmptyTitle: createT(
                "content.previewEmptyTitle",
              ),
              previewEmptyBody: createT(
                "content.previewEmptyBody",
              ),
              previewLanguage: createT(
                "content.previewLanguage",
              ),
            },
            settings: {
              eyebrow: createT("settings.eyebrow"),
              title: createT("settings.title"),
              description: createT("settings.description"),
              priority: createT("settings.priority"),
              priorities: {
                normal: createT(
                  "settings.priorities.normal",
                ),
                important: createT(
                  "settings.priorities.important",
                ),
                urgent: createT(
                  "settings.priorities.urgent",
                ),
              },
              publishDate: createT(
                "settings.publishDate",
              ),
              publishTime: createT(
                "settings.publishTime",
              ),
              publishHint: t("settings.publishHint"),
              expiresDate: createT(
                "settings.expiresDate",
              ),
              expiresTime: createT(
                "settings.expiresTime",
              ),
              expiresHint: createT(
                "settings.expiresHint",
              ),
            },
            targeting: {
              eyebrow: createT("targeting.eyebrow"),
              title: createT("targeting.title"),
              description: createT(
                "targeting.description",
              ),
              all: createT("targeting.all"),
              allDescription: createT(
                "targeting.allDescription",
              ),
              teachers: createT("targeting.teachers"),
              teachersDescription: createT(
                "targeting.teachersDescription",
              ),
              guardians: createT("targeting.guardians"),
              guardiansDescription: createT(
                "targeting.guardiansDescription",
              ),
              classes: createT("targeting.classes"),
              classesDescription: createT(
                "targeting.classesDescription",
              ),
              classAudience: createT(
                "targeting.classAudience",
              ),
              relatedAll: createT("targeting.relatedAll"),
              relatedTeachers: createT(
                "targeting.relatedTeachers",
              ),
              relatedGuardians: createT(
                "targeting.relatedGuardians",
              ),
              chooseClasses: createT(
                "targeting.chooseClasses",
              ),
              futureGuardianNote: createT(
                "targeting.futureGuardianNote",
              ),
            },
            actions: {
              save: t("actions.save"),
              saving: t("actions.saving"),
              hint: t("actions.hint"),
            },
          }}
        />
      </div>
    </main>
  );
}