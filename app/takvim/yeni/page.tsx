import Link from "next/link";
import { getLocale } from "next-intl/server";
import { requireAnyPermission } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { getCalendarClassOptions } from "@/lib/calendar/service";
import PageHeader from "@/components/ui/PageHeader";
import ToastNotification from "@/components/ui/ToastNotification";
import CalendarEventForm from "@/components/calendar/CalendarEventForm";

type Props = {
  searchParams: Promise<{ error?: string }>;
};

const trErrors: Record<string, string> = {
  "invalid-category": "Geçersiz etkinlik kategorisi.",
  "invalid-status": "Geçersiz etkinlik durumu.",
  "invalid-date-range": "Başlangıç ve bitiş tarihlerini kontrol et.",
  "invalid-content": "Başlık ve açıklama alanlarını kontrol et.",
  "invalid-scope": "Geçersiz etkinlik kapsamı.",
  "invalid-audience": "Geçersiz hedef kitle.",
  "class-required": "En az bir sınıf seçmelisin.",
  "invalid-class": "Seçilen sınıflardan biri geçerli değil.",
  "invalid-time": "Başlangıç ve bitiş saatlerini kontrol et.",
  "save-failed": "Etkinlik kaydedilemedi. Tekrar deneyebilirsin.",
};

const deErrors: Record<string, string> = {
  "invalid-category": "Ungültige Terminkategorie.",
  "invalid-status": "Ungültiger Status.",
  "invalid-date-range": "Bitte Start- und Enddatum prüfen.",
  "invalid-content": "Bitte Titel und Beschreibung prüfen.",
  "invalid-scope": "Ungültiger Bereich.",
  "invalid-audience": "Ungültige Zielgruppe.",
  "class-required": "Bitte mindestens eine Klasse auswählen.",
  "invalid-class": "Eine ausgewählte Klasse ist ungültig.",
  "invalid-time": "Bitte Start- und Endzeit prüfen.",
  "save-failed": "Der Termin konnte nicht gespeichert werden.",
};

export default async function NewCalendarEventPage({
  searchParams,
}: Props) {
  const [user, localeValue, query] = await Promise.all([
    requireAnyPermission(
      "education.calendar.manageAll",
      "education.calendar.manageAssigned",
    ),
    getLocale(),
    searchParams,
  ]);

  const locale = localeValue === "de" ? "de" : "tr";
  const classes = await getCalendarClassOptions(user);
  const canManageAll = hasPermission(
    user.role,
    "education.calendar.manageAll",
  );

  const errorMessage = query.error
    ? (locale === "de" ? deErrors : trErrors)[query.error] ??
      (locale === "de"
        ? "Der Termin konnte nicht gespeichert werden."
        : "Etkinlik kaydedilemedi.")
    : null;

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1200px]">
        <PageHeader
          className="mb-6"
          eyebrow={locale === "de" ? "KALENDER" : "TAKVİM"}
          title={
            locale === "de"
              ? "Neuen Termin erstellen"
              : "Yeni Etkinlik"
          }
          description={
            canManageAll
              ? locale === "de"
                ? "Vereinsweite oder klassenbezogene Termine planen."
                : "Dernek geneli veya sınıf bazlı bir etkinlik planla."
              : locale === "de"
                ? "Plane Termine und Ziele für deine zugewiesenen Klassen."
                : "Kendi sınıfların için etkinlik, hedef ve program oluştur."
          }
          actions={
            <Link
              href="/takvim"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-black text-slate-700"
            >
              ← {locale === "de" ? "Kalender" : "Takvime dön"}
            </Link>
          }
        />

        {errorMessage && (
          <ToastNotification
            type="error"
            title={
              locale === "de"
                ? "Speichern fehlgeschlagen"
                : "Etkinlik kaydedilemedi"
            }
            description={errorMessage}
          />
        )}

        <CalendarEventForm
          classes={classes}
          canManageAll={canManageAll}
        />
      </div>
    </main>
  );
}