import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import PushNotificationManager from "./PushNotificationManager";

export default async function NotificationSettingsPage() {
  const tAudit = await getTranslations("FinalI18nAudit3");
  await requirePermission(
    "communication.notifications.view",
  );

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-4xl">
        <PageHeader
          className="mb-6"
          eyebrow={tAudit("notificationSettings.eyebrow")}
          title="Telefon ve cihaz bildirimleri"
          description="KUBIFO&apos;yu bu cihazda bildirim gönderecek şekilde etkinleştir."
          actions={
            <Link
              href="/bildirimler"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-black text-slate-700 transition hover:bg-slate-50"
            >
              ← Bildirim Merkezine Dön
            </Link>
          }
        />

        <SectionCard
          eyebrow="PUSH NOTIFICATIONS"
          title="Bu cihaz"
          description="Her telefon, tablet veya bilgisayar ayrı ayrı kaydedilir. Bildirimleri açmak browser/işletim sistemi izni gerektirir."
        >
          <PushNotificationManager />
        </SectionCard>

        <SectionCard
          className="mt-6"
          eyebrow="PWA"
          title="KUBIFO&apos;yu ana ekrana ekle"
          description="Uygulama PWA olarak kurulduğunda normal bir uygulama gibi ana ekrandan açılabilir."
        >
          <div className="space-y-3 text-sm font-semibold leading-6 text-slate-600">
            <p>
              Android / Chrome: tarayıcı menüsünden
              <strong> {tAudit("notificationSettings.installApp")} </strong>
              veya
              <strong> Ana ekrana ekle </strong>
              seçeneğini kullan.
            </p>
            <p>
              iPhone / iPad: Safari&apos;de Paylaş menüsünden
              <strong> Ana Ekrana Ekle </strong>
              seçeneğini kullan. iOS&apos;ta Web Push için uygulamanın ana ekrana eklenmiş olması gerekir.
            </p>
          </div>
        </SectionCard>
      </div>
    </main>
  );
}