import Link from "next/link";
import {
  notFound,
  redirect,
} from "next/navigation";
import { getLocale } from "next-intl/server";
import {
  requireAnyPermission,
} from "@/lib/auth";
import {
  getCalendarAccessContext,
} from "@/lib/calendar/access";
import {
  getCalendarClassOptions,
} from "@/lib/calendar/service";
import { supabaseAdmin } from "@/lib/supabase/admin";
import CalendarEventEditForm from "@/components/calendar/CalendarEventEditForm";
import PageHeader from "@/components/ui/PageHeader";
import ToastNotification from "@/components/ui/ToastNotification";

type Props = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

type Locale = "tr" | "de";

function berlinDate(
  value: string,
) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

function berlinTime(
  value: string,
) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(value));
}

export default async function CalendarEventEditPage({
  params,
  searchParams,
}: Props) {
  const [user, localeValue, route, query] =
    await Promise.all([
      requireAnyPermission(
        "education.calendar.manageAll",
        "education.calendar.manageAssigned",
      ),
      getLocale(),
      params,
      searchParams,
    ]);

  const locale: Locale =
    localeValue === "de" ? "de" : "tr";

  const access =
    await getCalendarAccessContext(user);

  const eventResponse =
    await supabaseAdmin
      .from("calendar_events")
      .select(
        "id, scope, category, status, starts_at, ends_at, is_all_day, location",
      )
      .eq("id", route.id)
      .maybeSingle();

  if (
    eventResponse.error ||
    !eventResponse.data
  ) {
    notFound();
  }

  const event = eventResponse.data;

  if (event.status !== "draft") {
    redirect(
      `/takvim/etkinlikler/${event.id}`,
    );
  }

  const [
    contentResponse,
    targetResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("calendar_event_contents")
      .select(
        "locale, title, description",
      )
      .eq("event_id", event.id),

    supabaseAdmin
      .from("calendar_event_targets")
      .select(
        "target_type, class_id",
      )
      .eq("event_id", event.id),
  ]);

  if (
    contentResponse.error ||
    targetResponse.error
  ) {
    notFound();
  }

  const targets =
    targetResponse.data ?? [];

  const classIds = targets
    .filter(
      (target) =>
        target.target_type ===
          "class" &&
        Boolean(target.class_id),
    )
    .map(
      (target) =>
        target.class_id as string,
    );

  const allowedClassIds =
    new Set(access.classIds);

  const canManage =
    access.canManageAll ||
    (access.canManageAssigned &&
      event.scope === "class" &&
      classIds.length > 0 &&
      classIds.every(
        (classId) =>
          allowedClassIds.has(classId),
      ));

  if (!canManage) {
    redirect("/yetkisiz");
  }

  const classes =
    await getCalendarClassOptions(user);

  const contents =
    contentResponse.data ?? [];

  const tr =
    contents.find(
      (item) => item.locale === "tr",
    ) ?? null;

  const de =
    contents.find(
      (item) => item.locale === "de",
    ) ?? null;

  const audienceTarget =
    targets.find(
      (target) =>
        target.target_type !== "class",
    );

  const audience =
    audienceTarget?.target_type ===
      "teachers" ||
    audienceTarget?.target_type ===
      "guardians"
      ? audienceTarget.target_type
      : "all";

  const errorMessage =
    query.error === "invalid-category"
      ? locale === "de"
        ? "Bitte wähle eine gültige Kategorie."
        : "Lütfen geçerli bir kategori seç."
      : query.error === "invalid-date-range"
        ? locale === "de"
          ? "Bitte prüfe Start- und Enddatum."
          : "Başlangıç ve bitiş tarihlerini kontrol et."
        : query.error === "invalid-content"
          ? locale === "de"
            ? "Bitte prüfe Titel und Beschreibung."
            : "Başlık ve açıklama alanlarını kontrol et."
          : query.error === "class-required"
            ? locale === "de"
              ? "Bitte wähle mindestens eine Klasse."
              : "En az bir sınıf seçmelisin."
            : query.error === "invalid-class"
              ? locale === "de"
                ? "Eine ausgewählte Klasse ist nicht mehr aktiv."
                : "Seçilen sınıflardan biri artık aktif değil."
              : query.error === "invalid-time"
                ? locale === "de"
                  ? "Bitte prüfe die Uhrzeiten."
                  : "Saat alanlarını kontrol et."
                : query.error === "save-failed"
                  ? locale === "de"
                    ? "Der Entwurf konnte nicht gespeichert werden. Bitte versuche es erneut."
                    : "Taslak kaydedilemedi. Lütfen tekrar dene."
                  : null;

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          className="mb-6"
          eyebrow={
            locale === "de"
              ? "ENTWURF BEARBEITEN"
              : "TASLAĞI DÜZENLE"
          }
          title={
            locale === "de"
              ? "Kalendertermin bearbeiten"
              : "Takvim Etkinliğini Düzenle"
          }
          description={
            locale === "de"
              ? "Nur Entwürfe können bearbeitet werden."
              : "Yalnızca taslak durumundaki etkinlikler düzenlenebilir."
          }
          actions={
            <Link
              href={`/takvim/etkinlikler/${event.id}`}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-black text-slate-700 transition hover:bg-slate-50"
            >
              ←{" "}
              {locale === "de"
                ? "Details"
                : "Detaya dön"}
            </Link>
          }
        />

        {errorMessage && (
          <ToastNotification
            type="error"
            title={
              locale === "de"
                ? "Speichern fehlgeschlagen"
                : "Kayıt başarısız"
            }
            description={errorMessage}
          />
        )}

        <CalendarEventEditForm
          classes={classes}
          canManageAll={
            access.canManageAll
          }
          initialValues={{
            eventId: event.id,
            scope: event.scope,
            audience,
            classIds,
            category: event.category,
            location:
              event.location ?? "",
            startDate: berlinDate(
              event.starts_at,
            ),
            endDate: berlinDate(
              event.ends_at,
            ),
            startTime: berlinTime(
              event.starts_at,
            ),
            endTime: berlinTime(
              event.ends_at,
            ),
            isAllDay:
              event.is_all_day,
            titleTr:
              tr?.title ?? "",
            titleDe:
              de?.title ?? "",
            descriptionTr:
              tr?.description ?? "",
            descriptionDe:
              de?.description ?? "",
          }}
        />
      </div>
    </main>
  );
}