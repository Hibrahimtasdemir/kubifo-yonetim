import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import type { AppUser } from "@/lib/auth";
import {
  getTeacherDashboardData,
  type TeacherDashboardLocale,
} from "@/lib/dashboard/teacherDashboardData";
import { getTeacherBirthdaySummary } from "@/lib/dashboard/teacherBirthdays";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import TeacherPortalCommandCenter from "@/components/dashboard/teacher/TeacherPortalCommandCenter";
import TeacherAnnouncementsPanel from "@/components/dashboard/teacher/TeacherAnnouncementsPanel";
import TeacherAttentionCenter from "@/components/dashboard/teacher/TeacherAttentionCenter";
import TeacherBirthdaysPanel from "@/components/dashboard/teacher/TeacherBirthdaysPanel";
import TeacherClassWorkspace from "@/components/dashboard/teacher/TeacherClassWorkspace";
import CampaignDashboardPanel from "@/components/dashboard/CampaignDashboardPanel";
import DashboardCalendarPanel from "@/components/dashboard/DashboardCalendarPanel";

const copyByLocale = {
  tr: {
    dashboardTitle: "Öğretmen Dashboard'u",
    description: "Sınıflarını, öğrencilerini, haftanın müfredatını ve yoklama durumunu tek ekrandan takip et.",
    classesAction: "Sınıflarım",
    quickEyebrow: "HIZLI İŞLEMLER",
    quickTitle: "Sık kullandığın alanlar",
    quickDescription: "Ders öncesi ve sonrası en çok kullandığın bölümlere doğrudan ulaş.",
    resources: "Kaynak Kütüphanesi",
    students: "Öğrencilerim",
    family: "Aile Katılımı",
    campaigns: "Kampanyalar",
    noAssignmentTitle: "Henüz atanmış sınıf bulunmuyor",
    noAssignmentDescription: "Öğretmen hesabın aktif; ancak sana atanmış bir sınıf bulunmuyor. Yönetici sınıf atamasını tamamladığında burada görünecek.",
    noActiveClassesTitle: "Aktif sınıf bulunmuyor",
    noActiveClassesDescription: "Sana ait sınıf ataması var; ancak atanmış sınıfların hiçbiri şu anda aktif değil. Gerekirse yöneticiyle sınıf durumunu kontrol et.",
    profileMissingTitle: "Öğretmen profili bağlantısı eksik",
    profileMissingDescription: "Bu kullanıcı hesabı bir öğretmen kaydıyla eşleştirilmeden sınıf ve yoklama verileri gösterilemez.",
    databaseErrorTitle: "Öğretmen dashboard verileri alınamadı.",
    databaseErrorDescription: "Sayfayı yenile. Sorun devam ederse terminal veya Vercel loglarını kontrol et.",
  },
  de: {
    dashboardTitle: "Lehrkraft-Dashboard",
    description: "Behalte deine Klassen, Schüler, den Wochenlehrplan und den Anwesenheitsstatus auf einer Seite im Blick.",
    classesAction: "Meine Klassen",
    quickEyebrow: "SCHNELLZUGRIFF",
    quickTitle: "Häufig verwendete Bereiche",
    quickDescription: "Direkter Zugriff auf wichtige Bereiche vor und nach dem Unterricht.",
    resources: "Materialbibliothek",
    students: "Meine Schüler",
    family: "Familienzentrum",
    campaigns: "Kampagnen",
    noAssignmentTitle: "Noch keine Klasse zugewiesen",
    noAssignmentDescription: "Dein Lehrkraftkonto ist aktiv, aber derzeit ist dir keine Klasse zugewiesen. Nach der Zuweisung erscheint sie hier.",
    noActiveClassesTitle: "Keine aktive Klasse vorhanden",
    noActiveClassesDescription: "Dir ist eine Klasse zugewiesen, aber derzeit ist keine dieser Klassen aktiv. Prüfe den Klassenstatus bei Bedarf mit der Verwaltung.",
    profileMissingTitle: "Verknüpfung zum Lehrkraftprofil fehlt",
    profileMissingDescription: "Klassen- und Anwesenheitsdaten können erst angezeigt werden, wenn dieses Benutzerkonto mit einer Lehrkraft verknüpft ist.",
    databaseErrorTitle: "Die Dashboard-Daten der Lehrkraft konnten nicht geladen werden.",
    databaseErrorDescription: "Lade die Seite neu. Wenn das Problem bleibt, prüfe die Terminal- oder Vercel-Logs.",
  },
} as const;

function getAppLocale(locale: string): TeacherDashboardLocale {
  return locale === "de" ? "de" : "tr";
}

async function EmptyTeacherDashboard({ locale, reason }: { locale: TeacherDashboardLocale; reason: "profile" | "assignment" | "inactive" | "load" }) {
  const auditT = await getTranslations("FinalI18nAudit10.teacherDashboard");
  const copy = {
    ...copyByLocale[locale],
    eyebrow: auditT("eyebrow"),
  };

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1440px]">
        <PageHeader
          className="mb-6"
          eyebrow={copy.eyebrow}
          title={copy.dashboardTitle}
          description={copy.description}
          actions={
            <Link href="/siniflar" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-sm font-bold text-white">
              {copy.classesAction}
            </Link>
          }
        />
        <SectionCard>
          <EmptyState
            title={reason === "profile" ? copy.profileMissingTitle : reason === "assignment" ? copy.noAssignmentTitle : reason === "inactive" ? copy.noActiveClassesTitle : copy.databaseErrorTitle}
            description={reason === "profile" ? copy.profileMissingDescription : reason === "assignment" ? copy.noAssignmentDescription : reason === "inactive" ? copy.noActiveClassesDescription : copy.databaseErrorDescription}
          />
        </SectionCard>
      </div>
    </main>
  );
}

export default async function TeacherDashboard({ currentUser }: { currentUser: AppUser }) {
  const locale = getAppLocale(await getLocale());
  const auditT = await getTranslations("FinalI18nAudit10.teacherDashboard");
  const copy = {
    ...copyByLocale[locale],
    eyebrow: auditT("eyebrow"),
  };
  const [dashboardData, birthdaySummary] = await Promise.all([
    getTeacherDashboardData({ currentUser, locale }),
    getTeacherBirthdaySummary({ currentUser }),
  ]);

  if (dashboardData.status === "missing-profile") return <EmptyTeacherDashboard locale={locale} reason="profile" />;
  if (dashboardData.status === "no-assignment") return <EmptyTeacherDashboard locale={locale} reason="assignment" />;
  if (dashboardData.status === "no-active-classes") return <EmptyTeacherDashboard locale={locale} reason="inactive" />;
  if (dashboardData.status === "load-error") return <EmptyTeacherDashboard locale={locale} reason="load" />;

  return (
    <main className="min-h-screen overflow-x-clip bg-[#f6f8fa] p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1440px]">
        {dashboardData.databaseError && (
          <div role="alert" className="mb-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">{copy.databaseErrorTitle}</p>
            <p className="mt-1 text-sm leading-6">{copy.databaseErrorDescription}</p>
          </div>
        )}

        <TeacherPortalCommandCenter
          locale={locale}
          teacherName={currentUser.fullName}
          classCount={dashboardData.classCount}
          studentCount={dashboardData.studentCount}
          completedAttendanceCount={dashboardData.completedAttendanceCount}
          totalClassCount={dashboardData.classCount}
          followUpCount={dashboardData.followUpCount}
          unreadAnnouncementCount={dashboardData.announcementSummary.unreadCount}
          attendanceDate={dashboardData.attendanceDate}
        />

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 space-y-5">
            <TeacherAttentionCenter locale={locale} items={dashboardData.attentionItems} />
            <TeacherClassWorkspace locale={locale} attendanceDate={dashboardData.attendanceDate} items={dashboardData.workspaceItems} />
          </div>

          <aside className="min-w-0 space-y-4">
            <TeacherAnnouncementsPanel
              locale={locale}
              unreadCount={dashboardData.announcementSummary.unreadCount}
              items={dashboardData.announcementSummary.items}
              hasError={dashboardData.announcementSummary.error}
            />

            <TeacherBirthdaysPanel
              locale={locale}
              items={birthdaySummary.items}
              hasError={birthdaySummary.hasError}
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
              <p className="text-[10px] font-black uppercase tracking-[0.1em] text-slate-300">{copy.quickEyebrow}</p>
              <h2 className="mt-1 text-lg font-black">{copy.quickTitle}</h2>
              <p className="mt-1 text-xs font-semibold leading-5 text-slate-300">{copy.quickDescription}</p>

              <div className="mt-4 grid gap-2">
                <Link href="/kaynaklar" className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-black text-[#264253] transition hover:bg-slate-50">{copy.resources}</Link>
                <Link href="/ogrenciler" className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-black text-[#264253] transition hover:bg-slate-50">{copy.students}</Link>
                <Link href="/aile-katilimi" className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-black text-[#264253] transition hover:bg-slate-50">{copy.family}</Link>
                <Link href="/kampanyalar" className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-black text-[#264253] transition hover:bg-slate-50">{copy.campaigns}</Link>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
