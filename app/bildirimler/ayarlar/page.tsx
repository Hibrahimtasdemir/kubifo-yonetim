import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import PushNotificationManager from "./PushNotificationManager";

function InfoIcon({
  kind,
}: {
  kind: "device" | "pwa";
}) {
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
      {kind === "device" ? (
        <>
          <rect x="6" y="2" width="12" height="20" rx="2" />
          <path d="M10 18h4" />
          <path d="M9 10h6" />
        </>
      ) : (
        <>
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <path d="M8 12h8M12 8v8" />
        </>
      )}
    </svg>
  );
}

export default async function NotificationSettingsPage() {
  const [tAudit, auditT, localeValue] = await Promise.all([
    getTranslations("FinalI18nAudit3"),
    getTranslations("FinalI18nAudit11.notificationSettings"),
    getLocale(),
    requirePermission(
      "communication.notifications.view",
    ),
  ]);

  const locale = localeValue === "de" ? "de" : "tr";

  const ui = {
    ...(locale === "de" ? {
          title: "Gerätebenachrichtigungen",
          description:
            "KUBIFO auf diesem Gerät für Push-Benachrichtigungen aktivieren und den PWA-Zugriff verwalten.",
          back: "Zum Benachrichtigungszentrum",
          pushEyebrow: "PUSH-BENACHRICHTIGUNGEN",
          pushTitle: "Dieses Gerät",
          pushDescription:
            "Jedes Smartphone, Tablet oder jeder Computer wird separat registriert. Die Aktivierung benötigt die Browser- bzw. Betriebssystemberechtigung.",
          pwaEyebrow: "PWA",
          pwaTitle: "KUBIFO zum Startbildschirm hinzufügen",
          pwaDescription:
            "Als PWA installiert lässt sich KUBIFO wie eine normale App direkt vom Startbildschirm öffnen.",
          android: "Android / Chrome: Im Browsermenü",
          androidEnd: "oder „Zum Startbildschirm hinzufügen“ auswählen.",
          ios: "iPhone / iPad: In Safari über Teilen „Zum Home-Bildschirm“ auswählen. Für Web Push unter iOS muss die App zum Home-Bildschirm hinzugefügt sein.",
        }
      : {
          title: "Telefon ve Cihaz Bildirimleri",
          description:
            "KUBIFO'yu bu cihazda push bildirimi gönderecek şekilde etkinleştir ve PWA erişimini yönet.",
          back: "Bildirim Merkezine Dön",
          pushEyebrow: "PUSH BİLDİRİMLERİ",
          pushTitle: "Bu Cihaz",
          pushDescription:
            "Her telefon, tablet veya bilgisayar ayrı ayrı kaydedilir. Bildirimleri açmak browser/işletim sistemi izni gerektirir.",
          pwaEyebrow: "PWA",
          pwaTitle: "KUBIFO'yu Ana Ekrana Ekle",
          pwaDescription:
            "Uygulama PWA olarak kurulduğunda normal bir uygulama gibi ana ekrandan açılabilir.",
          android: "Android / Chrome: Tarayıcı menüsünden",
          androidEnd: "veya „Ana ekrana ekle“ seçeneğini kullan.",
          ios: "iPhone / iPad: Safari'de Paylaş menüsünden „Ana Ekrana Ekle“ seçeneğini kullan. iOS'ta Web Push için uygulamanın ana ekrana eklenmiş olması gerekir.",
        }),
    eyebrow: auditT("eyebrow"),
  };

  return (
    <main className="min-h-screen overflow-x-clip bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1100px]">
        <PageHeader
          className="mb-6"
          eyebrow={ui.eyebrow}
          title={ui.title}
          description={ui.description}
          actions={
            <Link
              href="/bildirimler"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-black text-slate-700 transition hover:bg-slate-50"
            >
              <span aria-hidden="true">←</span>
              {ui.back}
            </Link>
          }
        />

        <SectionCard
          eyebrow={ui.pushEyebrow}
          title={ui.pushTitle}
          description={ui.pushDescription}
        >
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[#264253]/15 bg-[#edf4f7] p-4 text-[#264253]">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-[#264253]/15 bg-white shadow-sm">
              <InfoIcon kind="device" />
            </span>
            <p className="pt-1 text-sm font-semibold leading-6">
              {ui.pushDescription}
            </p>
          </div>

          <PushNotificationManager locale={locale} />
        </SectionCard>

        <SectionCard
          className="mt-6"
          eyebrow={ui.pwaEyebrow}
          title={ui.pwaTitle}
          description={ui.pwaDescription}
        >
          <div className="flex items-start gap-4 rounded-2xl border border-slate-300 bg-slate-50 p-4 sm:p-5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-slate-200 bg-white text-[#264253] shadow-sm">
              <InfoIcon kind="pwa" />
            </span>
            <div className="space-y-3 text-sm font-semibold leading-6 text-slate-600">
              <p>
                {ui.android}{" "}
                <strong className="text-slate-900">
                  {tAudit("notificationSettings.installApp")}
                </strong>{" "}
                {ui.androidEnd}
              </p>
              <p>{ui.ios}</p>
            </div>
          </div>
        </SectionCard>
      </div>
    </main>
  );
}
