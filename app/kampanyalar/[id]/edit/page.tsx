import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireAnyPermission } from "@/lib/auth";
import {
  canManageCampaign,
  getCampaignManageContext,
  getManageableCampaignClasses,
} from "@/lib/campaigns/access";
import { getCampaignEditorData } from "@/lib/campaigns/editor";
import PageHeader from "@/components/ui/PageHeader";
import ToastNotification from "@/components/ui/ToastNotification";
import CampaignEditorForm from "@/components/campaigns/CampaignEditorForm";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
};

export default async function EditCampaignPage({ params, searchParams }: Props) {
  const [user, localeValue, route, query] = await Promise.all([
    requireAnyPermission(
      "education.campaigns.manageAll",
      "education.campaigns.manageAssigned",
    ),
    getLocale(),
    params,
    searchParams,
  ]);

  const locale: "tr" | "de" = localeValue === "de" ? "de" : "tr";
  const campaign = await getCampaignEditorData(route.id);

  if (!campaign) {
    notFound();
  }

  if (!(await canManageCampaign(user, campaign.id))) {
    redirect("/yetkisiz");
  }

  if (campaign.status !== "draft") {
    redirect(`/kampanyalar/${campaign.id}?error=edit-only-draft`);
  }

  const [classes, access] = await Promise.all([
    getManageableCampaignClasses(user),
    getCampaignManageContext(user),
  ]);

  const errorMessages =
    locale === "de"
      ? {
          "invalid-category": "Ungültige Kampagnenkategorie.",
          "invalid-date-range": "Bitte Start- und Enddatum prüfen.",
          "invalid-content": "Bitte Titel und Beschreibung prüfen.",
          "invalid-target": "Ungültige Zielgruppe.",
          "target-not-allowed":
            "Du kannst Kampagnen nur für deine zugewiesenen Klassen verwalten.",
          "class-required": "Bitte mindestens eine Klasse auswählen.",
          "invalid-class": "Mindestens eine ausgewählte Klasse ist ungültig.",
          "invalid-tasks": "Bitte mindestens eine gültige Aufgabe hinzufügen.",
          "invalid-task": "Bitte Aufgabentitel und Aufgabentyp prüfen.",
          "invalid-task-target":
            "Das Zählerziel muss eine positive ganze Zahl sein.",
          "save-failed": "Der Entwurf konnte nicht aktualisiert werden.",
        }
      : {
          "invalid-category": "Geçersiz kampanya kategorisi.",
          "invalid-date-range": "Başlangıç ve bitiş tarihlerini kontrol et.",
          "invalid-content": "Başlık ve açıklama alanlarını kontrol et.",
          "invalid-target": "Geçersiz hedef kitle.",
          "target-not-allowed":
            "Yalnızca görevli olduğun sınıflar için kampanya yönetebilirsin.",
          "class-required": "En az bir sınıf seçmelisin.",
          "invalid-class": "Seçilen sınıflardan biri geçerli değil.",
          "invalid-tasks": "En az bir geçerli görev eklemelisin.",
          "invalid-task": "Görev başlıklarını ve görev tipini kontrol et.",
          "invalid-task-target": "Sayaç hedefi pozitif bir tam sayı olmalı.",
          "save-failed":
            "Taslak güncellenemedi. Kampanya artık taslak durumda olmayabilir.",
        };

  const errorMessage = query.error
    ? errorMessages[query.error as keyof typeof errorMessages] ??
      (locale === "de"
        ? "Der Entwurf konnte nicht aktualisiert werden."
        : "Taslak güncellenemedi.")
    : null;

  return (
    <main className="min-h-screen overflow-x-clip bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1320px]">
        <PageHeader
          className="mb-6"
          eyebrow={locale === "de" ? "SCHÜLER & FAMILIE" : "ÖĞRENCİ & AİLE"}
          title={locale === "de" ? "Kampagne bearbeiten" : "Kampanyayı Düzenle"}
          description={
            locale === "de"
              ? "Grunddaten, Zielgruppe und Aufgaben des Entwurfs aktualisieren."
              : "Taslak kampanyanın temel bilgilerini, hedef kitlesini ve görevlerini güncelle."
          }
          actions={
            <Link
              href={`/kampanyalar/${campaign.id}`}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50"
            >
              <span aria-hidden="true">←</span>
              {locale === "de" ? "Zur Kampagne" : "Kampanya detayına dön"}
            </Link>
          }
        />

        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
          <p className="text-sm font-black text-amber-900">
            {locale === "de" ? "Entwurf bearbeiten" : "Taslak düzenleme"}
          </p>
          <p className="mt-1 text-sm font-semibold leading-6 text-amber-800">
            {locale === "de"
              ? "Struktur, Zielgruppe und Aufgaben können nur im Entwurfsstatus geändert werden."
              : "Kampanyanın yapısı, hedef kitlesi ve görevleri yalnızca taslak durumundayken değiştirilebilir."}
          </p>
        </div>

        {errorMessage && (
          <ToastNotification
            type="error"
            title={
              locale === "de"
                ? "Entwurf konnte nicht aktualisiert werden."
                : "Taslak güncellenemedi."
            }
            description={errorMessage}
          />
        )}

        <CampaignEditorForm
          classes={classes}
          mode="edit"
          initialData={campaign}
          allowAllStudents={access.canManageAll}
        />
      </div>
    </main>
  );
}
