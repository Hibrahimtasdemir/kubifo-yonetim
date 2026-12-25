import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import type { AppUser } from "@/lib/auth";
import { getParentDashboardData } from "@/lib/dashboard/parentDashboardData";
import { getPendingGuardianDiaryCount } from "@/lib/guardian/diaries";
import { getNotificationCenterData } from "@/lib/notifications/announcementNotifications";
import { getFamilyParticipationDashboardSummary } from "@/lib/family-participation/service";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import ParentChildProgress from "@/components/dashboard/parent/ParentChildProgress";
import ParentAnnouncementsPanel from "@/components/dashboard/parent/ParentAnnouncementsPanel";
import CampaignDashboardPanel from "@/components/dashboard/CampaignDashboardPanel";
import DashboardCalendarPanel from "@/components/dashboard/DashboardCalendarPanel";
import DelightActionLink from "@/components/ui/DelightActionLink";
import AttentionGlow from "@/components/ui/AttentionGlow";
import DelightActionTile from "@/components/ui/DelightActionTile";
import { formatMeetingDay } from "@/lib/format/meeting-day";
type AppLocale = "tr" | "de";

const copy = {
  tr: {
    title: "Merhaba, ailenizin KUBIFO özeti",
    description:
      "Çocuklarınla ilgili güncel bilgiler, bekleyen işler ve duyurular tek ekranda.",
    familyParticipation: "Aile Katılımı",
    notifications: "Bildirimler",
    childCount: "ÇOCUKLARIM",
    childCountDescription: "Aktif öğrenci",
    classCount: "AKTİF SINIF",
    classCountDescription: "Güncel sınıf bağlantısı",
    unreadCount: "OKUNMAMIŞ",
    unreadCountDescription: "Yeni bildirim",
    pending: "BEKLEYEN",
    pendingDescription: "Aile içeriği ve günlük onayı",
    todayEyebrow: "BUGÜN SENİN İÇİN",
    todayTitle: "Dikkat edilmesi gerekenler",
    newLabel: "yeni",
    diaryPendingTitle: "Öğrenme günlüğünü onayla",
    diaryPendingDescription: "Çocuğunun gönderdiği günlük onayını bekliyor.",
    diaryPendingUnknown: "Bekleyen günlükler şu anda okunamadı.",
    familyPendingTitle: "Aile katılım içeriğini tamamla",
    familyPendingDescription:
      "Okudum / tamamladım onayı bekleyen içerik var.",
    announcementTitle: "Yeni bildirimlerin var",
    announcementDescription:
      "Henüz açmadığın bildirimler bulunuyor.",
    allClearTitle: "Şu anda bekleyen işlem yok",
    allClearDescription:
      "Yeni bildirim, onay bekleyen günlük veya aile katılım içeriği bulunmuyor.",
    childrenEyebrow: "ÇOCUKLARIM",
    childrenTitle: "Sınıf ve eğitim gelişimi",
    childrenAll: "Tümünü Gör",
    detail: "Detayı Gör",
    studentsFallback: "Öğrenci",
    curriculumProgress: "Yıllık müfredat ilerlemesi",
    nextWeek: "Sıradaki hafta",
    completed: "tamamlandı",
    curriculumCompleted: "Yıllık müfredat tamamlandı",
    noCurriculum: "Aktif müfredat atanmadı",
    noClass: "Aktif sınıf bağlantısı bulunmuyor.",
    quickTitle: "Ailen için hızlı erişim",
    quickDescription: "Sık kullanılan alanlara doğrudan ulaş.",
    quickFamily: "Aile Katılım Merkezi",
    quickCampaigns: "Kampanyalar",
    quickChildren: "Çocuklarım",
    quickAnnouncements: "Duyurular",
    missingLinkTitle: "Veli profili bağlantısı eksik",
    missingLinkDescription:
      "Bu kullanıcı hesabı mevcut bir veli kaydıyla eşleştirilmeden çocuk bilgileri gösterilemez.",
    noChildrenTitle: "Bağlı aktif öğrenci bulunmuyor",
    noChildrenDescription:
      "Veli kaydına bağlı aktif bir öğrenci bulunmuyor. Yöneticiyle öğrenci-veli bağlantısını kontrol edebilirsin.",
    loadErrorTitle: "Veli dashboard verileri alınamadı",
    loadErrorDescription:
      "Sayfayı yenile. Sorun devam ederse yöneticiye haber ver.",
  },
  de: {
    title: "Hallo, eure KUBIFO-Familienübersicht",
    description:
      "Aktuelle Informationen, offene Aufgaben und Mitteilungen zu deinen Kindern auf einer Seite.",
    familyParticipation: "Familienzentrum",
    notifications: "Benachrichtigungen",
    childCount: "MEINE KINDER",
    childCountDescription: "Aktive Schüler",
    classCount: "AKTIVE KLASSEN",
    classCountDescription: "Aktuelle Klassenzuordnungen",
    unreadCount: "UNGELESEN",
    unreadCountDescription: "Neue Benachrichtigungen",
    pending: "OFFEN",
    pendingDescription: "Familieninhalte und Lerntagebücher",
    todayEyebrow: "HEUTE FÜR DICH",
    todayTitle: "Wichtige Hinweise",
    newLabel: "neu",
    diaryPendingTitle: "Lerntagebuch prüfen",
    diaryPendingDescription: "Ein eingereichtes Lerntagebuch wartet auf deine Freigabe.",
    diaryPendingUnknown: "Offene Lerntagebücher konnten nicht geladen werden.",
    familyPendingTitle: "Familieninhalt abschließen",
    familyPendingDescription:
      "Ein Inhalt wartet noch auf deine Bestätigung.",
    announcementTitle: "Neue Benachrichtigungen",
    announcementDescription:
      "Es gibt Benachrichtigungen, die du noch nicht geöffnet hast.",
    allClearTitle: "Keine offenen Aufgaben",
    allClearDescription:
      "Zurzeit gibt es keine neuen Benachrichtigungen, Lerntagebücher oder Familieninhalte.",
    childrenEyebrow: "MEINE KINDER",
    childrenTitle: "Klasse und Lernfortschritt",
    childrenAll: "Alle anzeigen",
    detail: "Details",
    studentsFallback: "Schüler",
    curriculumProgress: "Jahreslehrplan",
    nextWeek: "Nächste Woche",
    completed: "abgeschlossen",
    curriculumCompleted: "Jahreslehrplan abgeschlossen",
    noCurriculum: "Kein aktiver Lehrplan",
    noClass: "Keine aktive Klassenzuordnung vorhanden.",
    quickTitle: "Schnellzugriff für deine Familie",
    quickDescription: "Direkter Zugriff auf häufig genutzte Bereiche.",
    quickFamily: "Familienzentrum",
    quickCampaigns: "Kampagnen",
    quickChildren: "Meine Kinder",
    quickAnnouncements: "Mitteilungen",
    missingLinkTitle: "Verknüpfung zum Elternprofil fehlt",
    missingLinkDescription:
      "Kinderinformationen können erst angezeigt werden, wenn dieses Benutzerkonto mit einem bestehenden Elternprofil verknüpft ist.",
    noChildrenTitle: "Keine aktiven Kinder zugeordnet",
    noChildrenDescription:
      "Dem Elternprofil ist derzeit kein aktiver Schüler zugeordnet. Bitte prüfe die Schüler-Eltern-Verknüpfung mit der Verwaltung.",
    loadErrorTitle: "Eltern-Dashboard konnte nicht geladen werden",
    loadErrorDescription:
      "Lade die Seite neu. Wenn das Problem bleibt, wende dich an die Verwaltung.",
  },
} as const;

function getAppLocale(locale: string): AppLocale {
  return locale === "de" ? "de" : "tr";
}

function formatTime(value: string) {
  return value.slice(0, 5);
}

function MetricCard({
  label,
  value,
  description,
  tone,
}: {
  label: string;
  value: string | number;
  description: string;
  tone:
    | "violet"
    | "sky"
    | "amber"
    | "emerald";
}) {
  const tones = {
    violet: {
      wrapper:
        "border-violet-300 bg-gradient-to-br from-white to-violet-50/80",
      accent: "bg-violet-500",
      label: "text-violet-700",
      value: "text-violet-800",
      glow: "bg-violet-400/12",
    },

    sky: {
      wrapper:
        "border-sky-300 bg-gradient-to-br from-white to-sky-50/80",
      accent: "bg-sky-500",
      label: "text-sky-700",
      value: "text-sky-800",
      glow: "bg-sky-400/12",
    },

    amber: {
      wrapper:
        "border-amber-300 bg-gradient-to-br from-white to-amber-50/80",
      accent: "bg-amber-500",
      label: "text-amber-700",
      value: "text-amber-800",
      glow: "bg-amber-400/12",
    },

    emerald: {
      wrapper:
        "border-emerald-300 bg-gradient-to-br from-white to-emerald-50/80",
      accent: "bg-emerald-500",
      label: "text-emerald-700",
      value: "text-emerald-800",
      glow: "bg-emerald-400/12",
    },
  } as const;

  const current = tones[tone];

  return (
    <article
      className={`group/metric relative min-w-0 overflow-hidden rounded-[24px] border p-5 shadow-[0_16px_40px_-34px_rgba(15,23,42,0.55)] transition duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_24px_50px_-30px_rgba(15,23,42,0.48)] motion-reduce:transform-none motion-reduce:transition-none ${current.wrapper}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -right-10 -top-12 h-28 w-28 rounded-full ${current.glow} opacity-0 blur-2xl transition duration-300 group-hover/metric:opacity-100 motion-reduce:transition-none`}
      />

      <span
        aria-hidden="true"
        className={`absolute left-5 top-0 h-1 w-14 rounded-b-full ${current.accent} transition-all duration-300 group-hover/metric:w-20 motion-reduce:transition-none`}
      />

      <p
        className={`relative z-10 pt-1 text-[11px] font-black uppercase tracking-[0.1em] ${current.label}`}
      >
        {label}
      </p>

      <p
        className={`relative z-10 mt-4 text-3xl font-black leading-none ${current.value}`}
      >
        {value}
      </p>

      <p className="relative z-10 mt-3 text-sm font-semibold leading-5 text-slate-500">
        {description}
      </p>
    </article>
  );
}

async function EmptyParentDashboard({
  locale,
  reason,
}: {
  locale: AppLocale;
  reason: "missing-link" | "no-children" | "load-error";
}) {
  const auditT = await getTranslations("FinalI18nAudit10.parentDashboard");
  const t = {
    ...copy[locale],
    eyebrow: auditT("eyebrow"),
  };

  const title =
    reason === "missing-link"
      ? t.missingLinkTitle
      : reason === "no-children"
        ? t.noChildrenTitle
        : t.loadErrorTitle;

  const description =
    reason === "missing-link"
      ? t.missingLinkDescription
      : reason === "no-children"
        ? t.noChildrenDescription
        : t.loadErrorDescription;

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1200px]">
        <PageHeader
          className="mb-6"
          eyebrow={t.eyebrow}
          title={t.title}
          description={t.description}
          actions={
  <DelightActionLink
    href="/bildirimler"
    variant="primary"
    showArrow
  >
    {t.notifications}
  </DelightActionLink>
}
        />

        <SectionCard>
          <EmptyState title={title} description={description} />
        </SectionCard>
      </div>
    </main>
  );
}

export default async function ParentDashboard({
  currentUser,
}: {
  currentUser: AppUser;
}) {
  const locale = getAppLocale(await getLocale());
  const auditT = await getTranslations("FinalI18nAudit10.parentDashboard");
  const t = {
    ...copy[locale],
    eyebrow: auditT("eyebrow"),
  };

  const dashboardData =
    await getParentDashboardData(currentUser);

  if (dashboardData.status === "missing-guardian-link") {
    return (
      <EmptyParentDashboard
        locale={locale}
        reason="missing-link"
      />
    );
  }

  if (dashboardData.status === "no-children") {
    return (
      <EmptyParentDashboard
        locale={locale}
        reason="no-children"
      />
    );
  }

  if (dashboardData.status === "load-error") {
    return (
      <EmptyParentDashboard
        locale={locale}
        reason="load-error"
      />
    );
  }

  const [
    notifications,
    familyParticipationSummary,
    pendingDiaryCount,
  ] = await Promise.all([
    // Zildeki sayıyla aynı kaynak ve aynı sınır kullanılır.
    getNotificationCenterData({
      user: currentUser,
      locale,
      limit: 100,
    }),
    getFamilyParticipationDashboardSummary(currentUser),
    getPendingGuardianDiaryCount(currentUser),
  ]);

  const pendingFamilyCount =
    familyParticipationSummary.pendingAcknowledgementCount;
  const unreadCount = notifications.unreadCount;
  const hasDiaryAttention =
    pendingDiaryCount === null || pendingDiaryCount > 0;
  const pendingTotal = pendingFamilyCount + (pendingDiaryCount ?? 0);
  const familyHref =
    pendingFamilyCount > 0
      ? "/aile-katilimi?view=pending"
      : "/aile-katilimi";
  const attentionCount =
    (pendingFamilyCount > 0 ? 1 : 0) +
    (hasDiaryAttention ? 1 : 0) +
    (unreadCount > 0 ? 1 : 0);

  return (
    <main className="min-h-screen overflow-x-clip bg-[#f6f8fa] p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1440px]">
        <header className="mb-5 rounded-2xl bg-white p-5 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <p className="text-[11px] font-black uppercase tracking-[0.12em] text-violet-600">
                {t.eyebrow}
              </p>
              <h1 className="mt-2 break-words text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
                {t.title}
              </h1>
              <p className="mt-2 max-w-3xl text-sm font-medium leading-6 text-slate-500">
                {t.description}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
  <DelightActionLink
    href={familyHref}
    variant="secondary"
  >
    {t.familyParticipation}

    {pendingFamilyCount > 0 && (
      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-black text-emerald-700">
        {pendingFamilyCount}
      </span>
    )}
  </DelightActionLink>

  <DelightActionLink
    href="/bildirimler"
    variant="primary"
    showArrow
  >
    {t.notifications}

    {unreadCount > 0 && (
      <span className="rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-black text-[#264253]">
        {unreadCount}
      </span>
    )}
  </DelightActionLink>
</div>
          </div>
        </header>

        <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label={t.childCount}
            value={dashboardData.children.length}
            description={t.childCountDescription}
            tone="violet"
          />
          <MetricCard
            label={t.classCount}
            value={dashboardData.activeClassCount}
            description={t.classCountDescription}
            tone="sky"
          />
          <MetricCard
            label={t.unreadCount}
            value={unreadCount}
            description={t.unreadCountDescription}
            tone={unreadCount > 0 ? "amber" : "emerald"}
          />
          <MetricCard
            label={t.pending}
            value={pendingTotal}
            description={t.pendingDescription}
            tone={pendingTotal > 0 ? "amber" : "emerald"}
          />
        </section>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_350px]">
          <div className="min-w-0 space-y-5">
            <section
  className={`relative isolate overflow-hidden rounded-2xl border bg-white p-4 transition duration-300 sm:p-[18px] ${
    attentionCount > 0
      ? "border-amber-300 shadow-[0_18px_40px_-24px_rgba(245,158,11,0.42)] ring-1 ring-amber-200/70"
      : "border-emerald-200 shadow-[0_12px_30px_-24px_rgba(16,185,129,0.24)]"
  }`}
>
  <AttentionGlow
    tone={attentionCount > 0 ? "warning" : "success"}
    active={attentionCount > 0}
  />
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-black uppercase tracking-[0.1em] text-violet-600">
                    {t.todayEyebrow}
                  </p>
                  <h2 className="mt-1 text-lg font-black text-slate-950">
                    {t.todayTitle}
                  </h2>
                </div>

                {attentionCount > 0 && (
                  <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-black text-amber-700">
                    {attentionCount} {t.newLabel}
                  </span>
                )}
              </div>

              {attentionCount === 0 ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <p className="font-black text-emerald-950">
                    {t.allClearTitle}
                  </p>
                  <p className="mt-1 text-sm font-semibold leading-6 text-emerald-800">
                    {t.allClearDescription}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {hasDiaryAttention && (
                    <Link
                      href="/veli/gunlukler"
                      className="group flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 transition hover:border-violet-200 hover:bg-violet-50/30"
                    >
                      <span
                        aria-hidden="true"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-sm font-black text-violet-700"
                      >
                        {pendingDiaryCount ?? "!"}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-black text-slate-900">
                          {t.diaryPendingTitle}
                        </span>
                        <span className="mt-0.5 block text-xs font-semibold text-slate-500">
                          {pendingDiaryCount === null
                            ? t.diaryPendingUnknown
                            : t.diaryPendingDescription}
                        </span>
                      </span>
                      <span className="text-xl font-black text-slate-500 group-hover:text-violet-700">
                        ›
                      </span>
                    </Link>
                  )}

                  {pendingFamilyCount > 0 && (
                    <Link
                      href={familyHref}
                      className="group flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 transition hover:border-emerald-200 hover:bg-emerald-50/30"
                    >
                      <span
                        aria-hidden="true"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-sm font-black text-emerald-600"
                      >
                        ✓
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-black text-slate-900">
                          {t.familyPendingTitle}
                        </span>
                        <span className="mt-0.5 block text-xs font-semibold text-slate-500">
                          {pendingFamilyCount} ·{" "}
                          {t.familyPendingDescription}
                        </span>
                      </span>
                      <span className="text-xl font-black text-slate-500 group-hover:text-emerald-600">
                        ›
                      </span>
                    </Link>
                  )}

                  {unreadCount > 0 && (
                    <Link
                      href="/bildirimler"
                      className="group flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 transition hover:border-sky-200 hover:bg-sky-50/30"
                    >
                      <span
                        aria-hidden="true"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sm font-black text-sky-600"
                      >
                        i
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-black text-slate-900">
                          {t.announcementTitle}
                        </span>
                        <span className="mt-0.5 block text-xs font-semibold text-slate-500">
                          {unreadCount} ·{" "}
                          {t.announcementDescription}
                        </span>
                      </span>
                      <span className="text-xl font-black text-slate-500 group-hover:text-sky-600">
                        ›
                      </span>
                    </Link>
                  )}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-[18px]">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-black uppercase tracking-[0.1em] text-violet-600">
                    {t.childrenEyebrow}
                  </p>
                  <h2 className="mt-1 text-lg font-black text-slate-950">
                    {t.childrenTitle}
                  </h2>
                </div>

                <Link
                  href="/veli/cocuklar"
                  className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-black text-[#264253] transition hover:bg-slate-50"
                >
                  {t.childrenAll}
                </Link>
              </div>

              <div className="grid gap-3 xl:grid-cols-2">
                {dashboardData.children.map((child) => {
                  const primaryClass = child.classes[0] ?? null;
                  const curriculum = primaryClass?.curriculum ?? null;
                  const childName =
                    `${child.firstName} ${child.lastName}`.trim();
                  const initials =
                    `${child.firstName.charAt(0)}${child.lastName.charAt(0)}`.toUpperCase();

                  return (
                    <article
                      key={child.id}
                      className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4"
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-violet-50 text-sm font-black text-violet-700">
                          {initials || t.studentsFallback.charAt(0)}
                        </div>

                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-base font-black text-slate-950">
                            {childName}
                          </h3>
                          <p className="mt-1 truncate text-xs font-semibold text-slate-500">
                            {primaryClass
                              ? `${primaryClass.name} · ${formatMeetingDay(primaryClass.meetingDay, locale === "de")} ${formatTime(
                                  primaryClass.startTime,
                                )}–${formatTime(primaryClass.endTime)}`
                              : t.noClass}
                          </p>
                        </div>

                        <Link
                          href={`/veli/cocuklar/${child.id}`}
                          className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-black text-[#264253] transition hover:bg-slate-50"
                        >
                          {t.detail}
                        </Link>
                      </div>

                      {curriculum ? (
                        <div className="mt-4">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-[11px] font-black text-slate-500">
                                {t.curriculumProgress}
                              </p>
                              <p className="mt-1 text-sm font-black text-slate-900">
                                {curriculum.completedCount}/
                                {curriculum.totalWeeks} {t.completed}
                              </p>
                            </div>

                            <span className="rounded-full bg-violet-50 px-2.5 py-1 text-[11px] font-black text-violet-700">
                              {curriculum.progressPercentage}%
                            </span>
                          </div>

                          <div
                            className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200"
                            role="progressbar"
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={
                              curriculum.progressPercentage
                            }
                          >
                            <div
                              className="h-full rounded-full bg-violet-600"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.max(
                                    0,
                                    curriculum.progressPercentage,
                                  ),
                                )}%`,
                              }}
                            />
                          </div>

                          <p className="mt-3 line-clamp-2 text-xs font-semibold text-slate-500">
                            {curriculum.nextWeekNumber
                              ? `${t.nextWeek}: ${curriculum.nextWeekNumber}${
                                  curriculum.nextWeekTheme
                                    ? ` · ${curriculum.nextWeekTheme}`
                                    : ""
                                }`
                              : t.curriculumCompleted}
                          </p>
                        </div>
                      ) : (
                        <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-500">
                          {t.noCurriculum}
                        </p>
                      )}

                      <ParentChildProgress
                        locale={locale}
                        progress={child.educationProgress}
                        compact
                      />
                    </article>
                  );
                })}
              </div>
            </section>
          </div>

          <aside className="min-w-0 space-y-4">
            <ParentAnnouncementsPanel
              locale={locale}
              items={notifications.items}
              hasError={notifications.error}
            />

            <CampaignDashboardPanel
              currentUser={currentUser}
              locale={locale}
            />

            <DashboardCalendarPanel
              currentUser={currentUser}
              locale={locale}
            />

            <section className="rounded-2xl bg-[#264253] p-4 text-white">
              <h2 className="text-lg font-black">
                {t.quickTitle}
              </h2>
              <p className="mt-1 text-xs font-semibold leading-5 text-slate-300">
                {t.quickDescription}
              </p>

              <div className="mt-4 grid gap-2">
  {[
    {
      href: familyHref,
      label: t.quickFamily,
    },
    {
      href: "/kampanyalar",
      label: t.quickCampaigns,
    },
    {
      href: "/veli/cocuklar",
      label: t.quickChildren,
    },
    {
      href: "/duyurular",
      label: t.quickAnnouncements,
    },
  ].map((action) => (
    <DelightActionTile
      key={action.href}
      href={action.href}
      title={action.label}
      compact
      className="border-white/80 bg-white text-[#264253] hover:border-white hover:bg-[#1b3140] hover:text-white"
    />
  ))}
</div>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}