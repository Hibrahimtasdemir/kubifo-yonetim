import Link from "next/link";
import {
  notFound,
  redirect,
} from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { getActiveClasses } from "@/lib/campaigns/service";
import { getCampaignEditorData } from "@/lib/campaigns/editor";
import PageHeader from "@/components/ui/PageHeader";
import ToastNotification from "@/components/ui/ToastNotification";
import CampaignEditorForm from "@/components/campaigns/CampaignEditorForm";

type Props = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

const errorMessages: Record<
  string,
  string
> = {
  "invalid-category":
    "Geçersiz kampanya kategorisi.",
  "invalid-date-range":
    "Başlangıç ve bitiş tarihlerini kontrol et.",
  "invalid-content":
    "Başlık ve açıklama alanlarını kontrol et.",
  "invalid-target":
    "Geçersiz hedef kitle.",
  "class-required":
    "En az bir sınıf seçmelisin.",
  "invalid-class":
    "Seçilen sınıflardan biri geçerli değil.",
  "invalid-tasks":
    "En az bir geçerli görev eklemelisin.",
  "invalid-task":
    "Görev başlıklarını ve görev tipini kontrol et.",
  "invalid-task-target":
    "Sayaç hedefi pozitif bir tam sayı olmalı.",
  "save-failed":
    "Taslak güncellenemedi. Kampanya artık taslak durumda olmayabilir.",
};

export default async function EditCampaignPage({
  params,
  searchParams,
}: Props) {
  await requirePermission(
    "education.campaigns.manageAll",
  );

  const [route, query, classes] =
    await Promise.all([
      params,
      searchParams,
      getActiveClasses(),
    ]);

  const campaign =
    await getCampaignEditorData(
      route.id,
    );

  if (!campaign) {
    notFound();
  }

  if (
    campaign.status !== "draft"
  ) {
    redirect(
      `/kampanyalar/${campaign.id}?error=edit-only-draft`,
    );
  }

  const errorMessage =
    query.error
      ? errorMessages[query.error] ??
        "Taslak güncellenemedi."
      : null;

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1200px]">
        <PageHeader
          className="mb-6"
          eyebrow="ÖĞRENCİ & AİLE"
          title="Kampanyayı Düzenle"
          description="Taslak kampanyanın temel bilgilerini, hedef kitlesini ve görevlerini güncelle."
          actions={
            <Link
              href={`/kampanyalar/${campaign.id}`}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-black text-slate-700"
            >
              ← Kampanya detayına dön
            </Link>
          }
        />

        {errorMessage && (
          <ToastNotification
            type="error"
            title="Taslak güncellenemedi."
            description={errorMessage}
          />
        )}

        <CampaignEditorForm
          classes={classes}
          mode="edit"
          initialData={campaign}
        />
      </div>
    </main>
  );
}