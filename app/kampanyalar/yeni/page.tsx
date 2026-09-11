import Link from "next/link";
import { getLocale } from "next-intl/server";
import { requireAnyPermission } from "@/lib/auth";
import {
  getCampaignManageContext,
  getManageableCampaignClasses,
} from "@/lib/campaigns/access";
import PageHeader from "@/components/ui/PageHeader";
import ToastNotification from "@/components/ui/ToastNotification";
import CampaignEditorForm from "@/components/campaigns/CampaignEditorForm";

type Props = {
  searchParams: Promise<{
    error?: string;
  }>;
};

function CampaignHeaderIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M4 13v-2l11-4v10z" />
      <path d="M15 10l4-2v8l-4-2" />
      <path d="M6 13l1 6h3l-1-6" />
    </svg>
  );
}

export default async function NewCampaignPage({ searchParams }: Props) {
  const [user, localeValue, query] = await Promise.all([
    requireAnyPermission(
      "education.campaigns.manageAll",
      "education.campaigns.manageAssigned",
    ),
    getLocale(),
    searchParams,
  ]);

  const locale: "tr" | "de" = localeValue === "de" ? "de" : "tr";

  const [classes, access] = await Promise.all([
    getManageableCampaignClasses(user),
    getCampaignManageContext(user),
  ]);

  const errorMessages =
    locale === "de"
      ? {
          "invalid-category": "Ungültige Kampagnenkategorie.",
          "invalid-status": "Ungültiger Kampagnenstatus.",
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
          "save-failed": "Die Kampagne konnte nicht gespeichert werden.",
        }
      : {
          "invalid-category": "Geçersiz kampanya kategorisi.",
          "invalid-status": "Geçersiz kampanya durumu.",
          "invalid-date-range": "Başlangıç ve bitiş tarihlerini kontrol et.",
          "invalid-content": "TR/DE başlık ve açıklama alanlarını kontrol et.",
          "invalid-target": "Geçersiz hedef kitle.",
          "target-not-allowed":
            "Yalnızca görevli olduğun sınıflar için kampanya yönetebilirsin.",
          "class-required": "En az bir sınıf seçmelisin.",
          "invalid-class": "Seçilen sınıflardan biri geçerli değil.",
          "invalid-tasks": "En az bir geçerli görev eklemelisin.",
          "invalid-task": "Görev başlıklarını ve görev tipini kontrol et.",
          "invalid-task-target": "Sayaç hedefi pozitif bir tam sayı olmalı.",
          "save-failed": "Kampanya kaydedilemedi. Tekrar deneyebilirsin.",
        };

  const errorMessage = query.error
    ? errorMessages[query.error as keyof typeof errorMessages] ??
      (locale === "de"
        ? "Die Kampagne konnte nicht gespeichert werden."
        : "Kampanya kaydedilemedi.")
    : null;

  return (
    <main className="min-h-screen overflow-x-clip bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1320px]">
        <PageHeader
          className="mb-6"
          eyebrow={locale === "de" ? "SCHÜLER & FAMILIE" : "ÖĞRENCİ & AİLE"}
          title={locale === "de" ? "Neue Kampagne" : "Yeni Kampanya"}
          description={
            access.canManageAll
              ? locale === "de"
                ? "Erstelle eine zeitlich begrenzte Kampagne und lege Zielgruppe sowie Aufgaben fest."
                : "Süreli bir öğrenci/aile kampanyası oluştur, hedef sınıfları ve görevleri belirle."
              : locale === "de"
                ? "Erstelle eine Kampagne für eine oder mehrere deiner zugewiesenen Klassen."
                : "Görevli olduğun sınıflardan biri veya birkaçı için kampanya oluştur."
          }
          actions={
            <Link
              href="/kampanyalar"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50"
            >
              <span aria-hidden="true">←</span>
              {locale === "de" ? "Zu den Kampagnen" : "Kampanyalara dön"}
            </Link>
          }
        />

        <div className="mb-6 flex items-center gap-3 rounded-2xl border border-[#264253]/20 bg-[#edf4f7] p-4 shadow-sm">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#264253] text-white shadow-sm">
            <CampaignHeaderIcon />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-black text-[#264253]">
              {locale === "de" ? "Kampagnen-Workflow" : "Kampanya akışı"}
            </p>
            <p className="mt-1 text-sm font-semibold leading-6 text-slate-600">
              {locale === "de"
                ? "Grunddaten → Zielgruppe → Aufgaben → Veröffentlichen."
                : "Temel bilgiler → hedef kitle → görevler → yayınlama sırasıyla ilerle."}
            </p>
          </div>
        </div>

        {errorMessage && (
          <ToastNotification
            type="error"
            title={
              locale === "de"
                ? "Kampagne konnte nicht gespeichert werden."
                : "Kampanya kaydedilemedi."
            }
            description={errorMessage}
          />
        )}

        <CampaignEditorForm
          classes={classes}
          allowAllStudents={access.canManageAll}
        />
      </div>
    </main>
  );
}
