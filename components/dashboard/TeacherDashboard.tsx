import Link from "next/link";
import { getLocale } from "next-intl/server";
import type { AppUser } from "@/lib/auth";
import {
  getTeacherDashboardData,
  type TeacherDashboardLocale,
} from "@/lib/dashboard/teacherDashboardData";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import TeacherPortalCommandCenter from "@/components/dashboard/teacher/TeacherPortalCommandCenter";
import TeacherAnnouncementsPanel from "@/components/dashboard/teacher/TeacherAnnouncementsPanel";
import TeacherAttentionCenter from "@/components/dashboard/teacher/TeacherAttentionCenter";
import TeacherClassWorkspace from "@/components/dashboard/teacher/TeacherClassWorkspace";

const copyByLocale = {
  tr: {
    eyebrow: "ÖĞRETMEN PANELİ",
    dashboardTitle: "Öğretmen Dashboard'u",
    description:
      "Sınıflarını, öğrencilerini, haftanın müfredatını ve yoklama durumunu tek ekrandan takip et.",
    attendanceAction: "Yoklamaya Git",
    classesAction: "Sınıflarım",
    noAssignmentTitle: "Henüz atanmış sınıf bulunmuyor",
    noAssignmentDescription:
      "Öğretmen hesabın aktif; ancak sana atanmış bir sınıf bulunmuyor. Yönetici sınıf atamasını tamamladığında burada görünecek.",
    noActiveClassesTitle: "Aktif sınıf bulunmuyor",
    noActiveClassesDescription:
      "Sana ait sınıf ataması var; ancak atanmış sınıfların hiçbiri şu anda aktif değil. Gerekirse yöneticiyle sınıf durumunu kontrol et.",
    profileMissingTitle: "Öğretmen profili bağlantısı eksik",
    profileMissingDescription:
      "Bu kullanıcı hesabı bir öğretmen kaydıyla eşleştirilmeden sınıf ve yoklama verileri gösterilemez.",
    databaseErrorTitle: "Öğretmen dashboard verileri alınamadı.",
    databaseErrorDescription:
      "Sayfayı yenile. Sorun devam ederse terminal veya Vercel loglarını kontrol et.",
  },
  de: {
    eyebrow: "LEHRKRAFT-DASHBOARD",
    dashboardTitle: "Lehrkraft-Dashboard",
    description:
      "Behalte deine Klassen, Schüler, den Wochenlehrplan und den Anwesenheitsstatus auf einer Seite im Blick.",
    attendanceAction: "Zur Anwesenheit",
    classesAction: "Meine Klassen",
    noAssignmentTitle: "Noch keine Klasse zugewiesen",
    noAssignmentDescription:
      "Dein Lehrkraftkonto ist aktiv, aber derzeit ist dir keine Klasse zugewiesen. Nach der Zuweisung erscheint sie hier.",
    noActiveClassesTitle: "Keine aktive Klasse vorhanden",
    noActiveClassesDescription:
      "Dir ist eine Klasse zugewiesen, aber derzeit ist keine dieser Klassen aktiv. Prüfe den Klassenstatus bei Bedarf mit der Verwaltung.",
    profileMissingTitle: "Verknüpfung zum Lehrkraftprofil fehlt",
    profileMissingDescription:
      "Klassen- und Anwesenheitsdaten können erst angezeigt werden, wenn dieses Benutzerkonto mit einer Lehrkraft verknüpft ist.",
    databaseErrorTitle: "Die Dashboard-Daten der Lehrkraft konnten nicht geladen werden.",
    databaseErrorDescription:
      "Lade die Seite neu. Wenn das Problem bleibt, prüfe die Terminal- oder Vercel-Logs.",
  },
} as const;

function getAppLocale(locale: string): TeacherDashboardLocale {
  return locale === "de" ? "de" : "tr";
}

function EmptyTeacherDashboard({
  locale,
  reason,
}: {
  locale: TeacherDashboardLocale;
  reason: "profile" | "assignment" | "inactive" | "load";
}) {
  const copy = copyByLocale[locale];

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1440px]">
        <PageHeader
          className="mb-6"
          eyebrow={copy.eyebrow}
          title={copy.dashboardTitle}
          description={copy.description}
          actions={
            <Link
              href="/siniflar"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#1d3441]"
            >
              {copy.classesAction}
            </Link>
          }
        />

        <SectionCard>
          <EmptyState
            title={
              reason === "profile"
                ? copy.profileMissingTitle
                : reason === "assignment"
                  ? copy.noAssignmentTitle
                  : reason === "inactive"
                    ? copy.noActiveClassesTitle
                    : copy.databaseErrorTitle
            }
            description={
              reason === "profile"
                ? copy.profileMissingDescription
                : reason === "assignment"
                  ? copy.noAssignmentDescription
                  : reason === "inactive"
                    ? copy.noActiveClassesDescription
                    : copy.databaseErrorDescription
            }
          />
        </SectionCard>
      </div>
    </main>
  );
}

export default async function TeacherDashboard({
  currentUser,
}: {
  currentUser: AppUser;
}) {
  const locale = getAppLocale(await getLocale());
  const copy = copyByLocale[locale];
  const dashboardData = await getTeacherDashboardData({
    currentUser,
    locale,
  });

  if (dashboardData.status === "missing-profile") {
    return (
      <EmptyTeacherDashboard
        locale={locale}
        reason="profile"
      />
    );
  }

  if (dashboardData.status === "no-assignment") {
    return (
      <EmptyTeacherDashboard
        locale={locale}
        reason="assignment"
      />
    );
  }

  if (dashboardData.status === "no-active-classes") {
    return (
      <EmptyTeacherDashboard
        locale={locale}
        reason="inactive"
      />
    );
  }

  if (dashboardData.status === "load-error") {
    return (
      <EmptyTeacherDashboard
        locale={locale}
        reason="load"
      />
    );
  }

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1440px]">
        <PageHeader
          className="mb-6"
          eyebrow={copy.eyebrow}
          title={copy.dashboardTitle}
          description={copy.description}
          actions={
            <>
              <Link
                href={`/yoklama?date=${dashboardData.attendanceDate}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-violet-700"
              >
                {copy.attendanceAction}
              </Link>

              <Link
                href="/siniflar"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#264253]/20 bg-[#edf4f7] px-5 py-3 text-sm font-bold text-[#264253] transition hover:bg-[#dfecef]"
              >
                {copy.classesAction}
              </Link>
            </>
          }
        />

        {dashboardData.databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              {copy.databaseErrorTitle}
            </p>
            <p className="mt-1 text-sm leading-6">
              {copy.databaseErrorDescription}
            </p>
          </div>
        )}

        <TeacherPortalCommandCenter
          locale={locale}
          teacherName={currentUser.fullName}
          classCount={dashboardData.classCount}
          studentCount={dashboardData.studentCount}
          completedAttendanceCount={
            dashboardData.completedAttendanceCount
          }
          totalClassCount={dashboardData.classCount}
          followUpCount={dashboardData.followUpCount}
          unreadAnnouncementCount={
            dashboardData.announcementSummary.unreadCount
          }
          attendanceDate={dashboardData.attendanceDate}
        />

        <TeacherAnnouncementsPanel
          locale={locale}
          unreadCount={
            dashboardData.announcementSummary.unreadCount
          }
          items={dashboardData.announcementSummary.items}
          hasError={
            dashboardData.announcementSummary.error
          }
        />

        <TeacherAttentionCenter
          locale={locale}
          items={dashboardData.attentionItems}
        />

        <TeacherClassWorkspace
          locale={locale}
          attendanceDate={dashboardData.attendanceDate}
          items={dashboardData.workspaceItems}
        />
      </div>
    </main>
  );
}