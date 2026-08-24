import Link from "next/link";
import { requirePermission } from "@/lib/auth";
import { getActiveClasses } from "@/lib/campaigns/service";
import PageHeader from "@/components/ui/PageHeader";
import ToastNotification from "@/components/ui/ToastNotification";
import CampaignEditorForm from "@/components/campaigns/CampaignEditorForm";

type Props = {
  searchParams: Promise<{
    error?: string;
  }>;
};

const errorMessages: Record<string, string> = {
  "invalid-category": "Geçersiz kampanya kategorisi.",
  "invalid-status": "Geçersiz kampanya durumu.",
  "invalid-date-range": "Başlangıç ve bitiş tarihlerini kontrol et.",
  "invalid-content": "TR/DE başlık ve açıklama alanlarını kontrol et.",
  "invalid-target": "Geçersiz hedef kitle.",
  "class-required": "En az bir sınıf seçmelisin.",
  "invalid-class": "Seçilen sınıflardan biri geçerli değil.",
  "invalid-tasks": "En az bir geçerli görev eklemelisin.",
  "invalid-task": "Görev başlıklarını ve görev tipini kontrol et.",
  "invalid-task-target": "Sayaç hedefi pozitif bir tam sayı olmalı.",
  "save-failed": "Kampanya kaydedilemedi. Tekrar deneyebilirsin.",
};

export default async function NewCampaignPage({
  searchParams,
}: Props) {
  await requirePermission(
    "education.campaigns.manageAll",
  );

  const [classes, query] = await Promise.all([
    getActiveClasses(),
    searchParams,
  ]);

  const errorMessage = query.error
    ? errorMessages[query.error] ??
      "Kampanya kaydedilemedi."
    : null;

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1200px]">
        <PageHeader
          className="mb-6"
          eyebrow="ÖĞRENCİ & AİLE"
          title="Yeni Kampanya"
          description="Süreli bir öğrenci/aile kampanyası oluştur, hedef sınıfları ve görevleri belirle."
          actions={
            <Link
              href="/kampanyalar"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-black text-slate-700"
            >
              ← Kampanyalara dön
            </Link>
          }
        />

        {errorMessage && (
          <ToastNotification
            type="error"
            title="Kampanya kaydedilemedi."
            description={errorMessage}
          />
        )}

        <CampaignEditorForm classes={classes} />
      </div>
    </main>
  );
}