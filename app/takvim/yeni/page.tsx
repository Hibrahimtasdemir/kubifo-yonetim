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

function CalendarPlanningIcon() {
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
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M8 3v4M16 3v4M3 10h18" />
      <path d="M8 14h3M13 14h3M8 17h3" />
    </svg>
  );
}

export default async function NewCalendarEventPage({ searchParams }: Props) {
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
  const canManageAll = hasPermission(user.role, "education.calendar.manageAll");

  const errorMessage = query.error
    ? (locale === "de" ? deErrors : trErrors)[query.error] ??
      (locale === "de"
        ? "Der Termin konnte nicht gespeichert werden."
        : "Etkinlik kaydedilemedi.")
    : null;

  return (
    <main className="min-h-screen overflow-x-clip bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1320px]">
        <PageHeader
          className="mb-6"
          eyebrow={locale === "de" ? "KALENDER" : "TAKVİM"}
          title={locale === "de" ? "Neuen Termin erstellen" : "Yeni Etkinlik"}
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
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50"
            >
              <span aria-hidden="true">←</span>
              {locale === "de" ? "Kalender" : "Takvime dön"}
            </Link>
          }
        />

        <div className="mb-6 flex items-center gap-3 rounded-2xl border border-[#264253]/20 bg-[#edf4f7] p-4 shadow-sm">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#264253] text-white shadow-sm">
            <CalendarPlanningIcon />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-black text-[#264253]">
              {locale === "de" ? "Terminplanung" : "Etkinlik planlama"}
            </p>
            <p className="mt-1 text-sm font-semibold leading-6 text-slate-600">
              {locale === "de"
                ? "Bereich → Termindaten → Speichern oder veröffentlichen."
                : "Kapsam → etkinlik bilgileri → taslak veya yayınlama sırasıyla ilerle."}
            </p>
          </div>
        </div>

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

        <CalendarEventForm classes={classes} canManageAll={canManageAll} />
      </div>
    </main>
  );
}
