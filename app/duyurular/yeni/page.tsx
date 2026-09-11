import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import ToastNotification from "@/components/ui/ToastNotification";
import AnnouncementCreateForm from "@/components/announcements/AnnouncementCreateForm";

type Props = {
  searchParams: Promise<{
    error?: string;
  }>;
};

type ClassRow = {
  id: string;
  name: string;
};

function WorkflowIcon({
  kind,
}: {
  kind: "content" | "schedule" | "audience";
}) {
  const paths =
    kind === "content" ? (
      <>
        <path d="M5 4h14v16H5z" />
        <path d="M8 8h8M8 12h8M8 16h5" />
      </>
    ) : kind === "schedule" ? (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M8 3v4M16 3v4M3 10h18" />
        <path d="M12 13v3l2 1" />
      </>
    ) : (
      <>
        <circle cx="8" cy="8" r="3" />
        <circle cx="17" cy="9" r="2.5" />
        <path d="M3 20c.5-4 2.2-6 5-6s4.5 2 5 6" />
        <path d="M13 15c3.8-1.2 6.5.4 7 4" />
      </>
    );

  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths}
    </svg>
  );
}

export default async function NewAnnouncementPage({
  searchParams,
}: Props) {
  const [, t, localeValue, query, classesResponse] = await Promise.all([
    requirePermission("communication.announcements.manage"),
    getTranslations("Announcements.create"),
    getLocale(),
    searchParams,
    supabaseAdmin
      .from("classes")
      .select("id, name")
      .eq("is_active", true)
      .order("name"),
  ]);

  const locale = localeValue === "de" ? "de" : "tr";

  if (classesResponse.error) {
    console.error("[Duyuru sınıf listesi alınamadı]", {
      message: classesResponse.error.message,
      code: classesResponse.error.code,
    });
  }

  const classes = (classesResponse.data ?? []) as ClassRow[];

  const knownErrorCodes = new Set([
    "invalid-submit-mode",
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
      ? t(`errors.${query.error}`)
      : query.error
        ? t("errors.unknown")
        : null;

  const workflow =
    locale === "de"
      ? [
          {
            title: "Inhalt erstellen",
            description:
              "Türkischen und deutschen Text eingeben und die Vorschau direkt prüfen.",
            kind: "content" as const,
          },
          {
            title: "Veröffentlichung planen",
            description:
              "Priorität, Startzeitpunkt und optionales Ablaufdatum festlegen.",
            kind: "schedule" as const,
          },
          {
            title: "Zielgruppe wählen",
            description:
              "Alle, Lehrkräfte, Eltern oder ausgewählte Klassen gezielt erreichen.",
            kind: "audience" as const,
          },
        ]
      : [
          {
            title: "İçeriği Hazırla",
            description:
              "Türkçe ve Almanca metni gir, duyurunun önizlemesini anında kontrol et.",
            kind: "content" as const,
          },
          {
            title: "Yayını Planla",
            description:
              "Önceliği, yayın zamanını ve gerekiyorsa bitiş tarihini belirle.",
            kind: "schedule" as const,
          },
          {
            title: "Hedef Kitleyi Seç",
            description:
              "Herkes, öğretmenler, veliler veya belirli sınıflara doğrudan ulaş.",
            kind: "audience" as const,
          },
        ];

  return (
    <main className="min-h-screen bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1320px]">
        <PageHeader
          className="mb-6"
          eyebrow={t("header.eyebrow")}
          title={t("header.title")}
          description={t("header.description")}
          actions={
            <Link
              href="/duyurular"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-black text-slate-700 transition hover:bg-slate-50"
            >
              <span aria-hidden="true">←</span>
              {t("header.back")}
            </Link>
          }
        />

        {errorMessage && (
          <ToastNotification
            type="error"
            title={t("errors.title")}
            description={errorMessage}
          />
        )}

        {classesResponse.error && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">{t("classLoadError.title")}</p>
            <p className="mt-1 text-sm">
              {t("classLoadError.description")}
            </p>
          </div>
        )}

        <section className="mb-6 grid gap-3 md:grid-cols-3">
          {workflow.map((step, index) => (
            <article
              key={step.title}
              className="announcement-workflow-card rounded-2xl p-4 sm:p-5"
            >
              <div className="flex items-start gap-3">
                <span className="announcement-workflow-icon">
                  <WorkflowIcon kind={step.kind} />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-black tracking-[0.12em] text-[#264253]">
                    {locale === "de"
                      ? `SCHRITT ${index + 1}`
                      : `ADIM ${index + 1}`}
                  </p>
                  <h2 className="mt-1 text-base font-black text-slate-950">
                    {step.title}
                  </h2>
                  <p className="mt-1 text-sm font-medium leading-6 text-slate-600">
                    {step.description}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </section>

        <AnnouncementCreateForm
          classes={classes}
          labels={{
            content: {
              eyebrow: t("content.eyebrow"),
              title: t("content.title"),
              description: t("content.description"),
              turkish: t("content.turkish"),
              german: t("content.german"),
              optional: t("content.optional"),
              titleLabel: t("content.titleLabel"),
              titlePlaceholderTr: t("content.titlePlaceholderTr"),
              titlePlaceholderDe: t("content.titlePlaceholderDe"),
              bodyLabel: t("content.bodyLabel"),
              bodyPlaceholderTr: t("content.bodyPlaceholderTr"),
              bodyPlaceholderDe: t("content.bodyPlaceholderDe"),
              previewEyebrow: t("content.previewEyebrow"),
              previewTitle: t("content.previewTitle"),
              previewDescription: t("content.previewDescription"),
              previewEmptyTitle: t("content.previewEmptyTitle"),
              previewEmptyBody: t("content.previewEmptyBody"),
              previewLanguage: t("content.previewLanguage"),
            },
            settings: {
              eyebrow: t("settings.eyebrow"),
              title: t("settings.title"),
              description: t("settings.description"),
              priority: t("settings.priority"),
              priorities: {
                normal: t("settings.priorities.normal"),
                important: t("settings.priorities.important"),
                urgent: t("settings.priorities.urgent"),
              },
              publishDate: t("settings.publishDate"),
              publishTime: t("settings.publishTime"),
              publishHint: t("settings.publishHint"),
              expiresDate: t("settings.expiresDate"),
              expiresTime: t("settings.expiresTime"),
              expiresHint: t("settings.expiresHint"),
            },
            targeting: {
              eyebrow: t("targeting.eyebrow"),
              title: t("targeting.title"),
              description: t("targeting.description"),
              all: t("targeting.all"),
              allDescription: t("targeting.allDescription"),
              teachers: t("targeting.teachers"),
              teachersDescription: t("targeting.teachersDescription"),
              guardians: t("targeting.guardians"),
              guardiansDescription: t("targeting.guardiansDescription"),
              classes: t("targeting.classes"),
              classesDescription: t("targeting.classesDescription"),
              classAudience: t("targeting.classAudience"),
              relatedAll: t("targeting.relatedAll"),
              relatedTeachers: t("targeting.relatedTeachers"),
              relatedGuardians: t("targeting.relatedGuardians"),
              chooseClasses: t("targeting.chooseClasses"),
              futureGuardianNote: t("targeting.futureGuardianNote"),
            },
            actions: {
              draft: t("actions.draft"),
              publish: t("actions.publish"),
              saving: t("actions.saving"),
              draftHint: t("actions.draftHint"),
              publishHint: t("actions.publishHint"),
            },
          }}
        />
      </div>
    </main>
  );
}
