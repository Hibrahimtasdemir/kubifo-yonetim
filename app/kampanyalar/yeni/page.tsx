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

export default async function NewCampaignPage({
  searchParams,
}: Props) {
  const [user, localeValue, query] =
    await Promise.all([
      requireAnyPermission(
        "education.campaigns.manageAll",
        "education.campaigns.manageAssigned",
      ),
      getLocale(),
      searchParams,
    ]);

  const locale: "tr" | "de" =
    localeValue === "de" ? "de" : "tr";

  const [classes, access] =
    await Promise.all([
      getManageableCampaignClasses(user),
      getCampaignManageContext(user),
    ]);

  const errorMessages =
    locale === "de"
      ? {
          "invalid-category":
            "Ungültige Kampagnenkategorie.",
          "invalid-status":
            "Ungültiger Kampagnenstatus.",
          "invalid-date-range":
            "Bitte Start- und Enddatum prüfen.",
          "invalid-content":
            "Bitte Titel und Beschreibung prüfen.",
          "invalid-target":
            "Ungültige Zielgruppe.",
          "target-not-allowed":
            "Du kannst Kampagnen nur für deine zugewiesenen Klassen verwalten.",
          "class-required":
            "Bitte mindestens eine Klasse auswählen.",
          "invalid-class":
            "Mindestens eine ausgewählte Klasse ist ungültig.",
          "invalid-tasks":
            "Bitte mindestens eine gültige Aufgabe hinzufügen.",
          "invalid-task":
            "Bitte Aufgabentitel und Aufgabentyp prüfen.",
          "invalid-task-target":
            "Das Zählerziel muss eine positive ganze Zahl sein.",
          "save-failed":
            "Die Kampagne konnte nicht gespeichert werden.",
        }
      : {
          "invalid-category":
            "Geçersiz kampanya kategorisi.",
          "invalid-status":
            "Geçersiz kampanya durumu.",
          "invalid-date-range":
            "Başlangıç ve bitiş tarihlerini kontrol et.",
          "invalid-content":
            "TR/DE başlık ve açıklama alanlarını kontrol et.",
          "invalid-target":
            "Geçersiz hedef kitle.",
          "target-not-allowed":
            "Yalnızca görevli olduğun sınıflar için kampanya yönetebilirsin.",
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
            "Kampanya kaydedilemedi. Tekrar deneyebilirsin.",
        };

  const errorMessage = query.error
    ? errorMessages[
        query.error as keyof typeof errorMessages
      ] ??
      (locale === "de"
        ? "Die Kampagne konnte nicht gespeichert werden."
        : "Kampanya kaydedilemedi.")
    : null;

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1200px]">
        <PageHeader
          className="mb-6"
          eyebrow={
            locale === "de"
              ? "SCHÜLER & FAMILIE"
              : "ÖĞRENCİ & AİLE"
          }
          title={
            locale === "de"
              ? "Neue Kampagne"
              : "Yeni Kampanya"
          }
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
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-black text-slate-700"
            >
              ←{" "}
              {locale === "de"
                ? "Zu den Kampagnen"
                : "Kampanyalara dön"}
            </Link>
          }
        />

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