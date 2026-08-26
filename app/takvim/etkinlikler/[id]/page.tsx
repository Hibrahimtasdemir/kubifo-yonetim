import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import {
  requireAnyPermission,
} from "@/lib/auth";
import { getCalendarAccessContext } from "@/lib/calendar/access";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import ToastNotification from "@/components/ui/ToastNotification";
import CalendarStatusActionForm from "@/components/calendar/CalendarStatusActionForm";

type Props = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

type Locale = "tr" | "de";

function formatDateTime(
  value: string,
  locale: Locale,
  allDay: boolean,
) {
  const date = new Date(value);

  const dateLabel =
    new Intl.DateTimeFormat(
      locale === "de"
        ? "de-DE"
        : "tr-TR",
      {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric",
        timeZone: "Europe/Berlin",
      },
    ).format(date);

  if (allDay) {
    return dateLabel;
  }

  const time =
    new Intl.DateTimeFormat(
      locale === "de"
        ? "de-DE"
        : "tr-TR",
      {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZone: "Europe/Berlin",
      },
    ).format(date);

  return `${dateLabel} · ${time}`;
}

function statusLabel(
  status: string,
  locale: Locale,
) {
  const labels = {
    tr: {
      draft: "Taslak",
      published: "Yayınlandı",
      cancelled: "İptal edildi",
    },
    de: {
      draft: "Entwurf",
      published: "Veröffentlicht",
      cancelled: "Abgesagt",
    },
  };

  return (
    labels[locale][
      status as keyof typeof labels.tr
    ] ?? status
  );
}

function statusClasses(status: string) {
  if (status === "published") {
    return "bg-emerald-50 text-emerald-700";
  }

  if (status === "cancelled") {
    return "bg-rose-50 text-rose-700";
  }

  return "bg-amber-50 text-amber-700";
}

export default async function CalendarEventDetailPage({
  params,
  searchParams,
}: Props) {
  const [
    user,
    localeValue,
    route,
    query,
  ] = await Promise.all([
    requireAnyPermission(
      "education.calendar.viewAll",
      "education.calendar.viewAssigned",
      "education.calendar.viewOwnFamily",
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
        "id, scope, category, status, starts_at, ends_at, is_all_day, location, created_by_user_id",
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

  const allowedClassIds =
    new Set(access.classIds);

  const canSeeTarget =
    access.canViewAll ||
    targets.some((target) => {
      if (
        target.target_type === "all"
      ) {
        return true;
      }

      if (
        target.target_type ===
          "teachers" &&
        user.role === "teacher"
      ) {
        return true;
      }

      if (
        target.target_type ===
          "guardians" &&
        user.role === "guardian"
      ) {
        return true;
      }

      return (
        target.target_type === "class" &&
        Boolean(target.class_id) &&
        allowedClassIds.has(
          target.class_id as string,
        )
      );
    });

  if (!canSeeTarget) {
    redirect("/yetkisiz");
  }

  const contents =
    contentResponse.data ?? [];

  const content =
    contents.find(
      (item) =>
        item.locale === locale,
    ) ??
    contents.find(
      (item) =>
        item.locale === "tr",
    ) ??
    contents.find(
      (item) =>
        item.locale === "de",
    ) ??
    null;

  const classTargetIds = targets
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

  const classResponse =
    classTargetIds.length > 0
      ? await supabaseAdmin
          .from("classes")
          .select("id, name")
          .in("id", classTargetIds)
      : {
          data: [],
          error: null,
        };

  const classNames =
    (classResponse.data ?? []).map(
      (item) => item.name,
    );

  const canManage =
    access.canManageAll ||
    (access.canManageAssigned &&
      event.scope === "class" &&
      classTargetIds.length > 0 &&
      classTargetIds.every(
        (classId) =>
          allowedClassIds.has(classId),
      ));

  const success =
    query.success === "published"
      ? locale === "de"
        ? "Der Termin wurde veröffentlicht."
        : "Etkinlik yayınlandı."
      : query.success === "cancelled"
        ? locale === "de"
          ? "Der Termin wurde abgesagt."
          : "Etkinlik iptal edildi."
        : query.success === "updated"
          ? locale === "de"
            ? "Der Entwurf wurde aktualisiert."
            : "Etkinlik taslağı güncellendi."
          : null;

  const errorMessage =
    query.error === "transition-failed"
      ? locale === "de"
        ? "Der Status konnte nicht aktualisiert werden. Bitte versuche es erneut."
        : "Etkinlik durumu güncellenemedi. Lütfen tekrar dene."
      : null;

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          className="mb-6"
          eyebrow={
            locale === "de"
              ? "KALENDERTERMIN"
              : "TAKVİM ETKİNLİĞİ"
          }
          title={
            content?.title ??
            (locale === "de"
              ? "Termin"
              : "Etkinlik")
          }
          description={
            locale === "de"
              ? "Details und Status des manuellen Kalendereintrags."
              : "Manuel takvim kaydının detay ve durum bilgileri."
          }
          actions={
            <Link
              href="/takvim"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-black text-slate-700 transition hover:bg-slate-50"
            >
              ←{" "}
              {locale === "de"
                ? "Kalender"
                : "Takvim"}
            </Link>
          }
        />

        {success && (
          <ToastNotification
            type="success"
            title={
              locale === "de"
                ? "Kalender aktualisiert"
                : "Takvim güncellendi"
            }
            description={success}
          />
        )}

        {errorMessage && (
          <ToastNotification
            type="error"
            title={
              locale === "de"
                ? "Aktion fehlgeschlagen"
                : "İşlem başarısız"
            }
            description={errorMessage}
          />
        )}

        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <SectionCard
            eyebrow={
              locale === "de"
                ? "DETAILS"
                : "DETAYLAR"
            }
            title={
              locale === "de"
                ? "Terminübersicht"
                : "Etkinlik Özeti"
            }
          >
            <div className="space-y-5">
              <div>
                <span
                  className={`inline-flex rounded-full px-3 py-1.5 text-xs font-black ${statusClasses(
                    event.status,
                  )}`}
                >
                  {statusLabel(
                    event.status,
                    locale,
                  )}
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-black uppercase tracking-wide text-slate-400">
                    {locale === "de"
                      ? "BEGINN"
                      : "BAŞLANGIÇ"}
                  </p>
                  <p className="mt-2 font-black text-slate-900">
                    {formatDateTime(
                      event.starts_at,
                      locale,
                      event.is_all_day,
                    )}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-black uppercase tracking-wide text-slate-400">
                    {locale === "de"
                      ? "ENDE"
                      : "BİTİŞ"}
                  </p>
                  <p className="mt-2 font-black text-slate-900">
                    {formatDateTime(
                      event.ends_at,
                      locale,
                      event.is_all_day,
                    )}
                  </p>
                </div>
              </div>

              {event.is_all_day && (
                <p className="text-sm font-bold text-violet-700">
                  {locale === "de"
                    ? "Ganztägiger Termin"
                    : "Tüm gün etkinliği"}
                </p>
              )}

              {content?.description && (
                <div>
                  <p className="text-xs font-black uppercase tracking-wide text-slate-400">
                    {locale === "de"
                      ? "BESCHREIBUNG"
                      : "AÇIKLAMA"}
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-sm font-semibold leading-7 text-slate-700">
                    {content.description}
                  </p>
                </div>
              )}

              {event.location && (
                <div>
                  <p className="text-xs font-black uppercase tracking-wide text-slate-400">
                    {locale === "de"
                      ? "ORT"
                      : "YER"}
                  </p>
                  <p className="mt-2 font-bold text-slate-800">
                    {event.location}
                  </p>
                </div>
              )}

              <div>
                <p className="text-xs font-black uppercase tracking-wide text-slate-400">
                  {locale === "de"
                    ? "ZIELGRUPPE"
                    : "HEDEF KİTLE"}
                </p>

                <div className="mt-2 flex flex-wrap gap-2">
                  {classNames.length > 0 ? (
                    classNames.map(
                      (name) => (
                        <span
                          key={name}
                          className="rounded-full bg-sky-50 px-3 py-1.5 text-xs font-black text-sky-700"
                        >
                          {name}
                        </span>
                      ),
                    )
                  ) : (
                    <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-black text-slate-600">
                      {locale === "de"
                        ? "Vereinsweit"
                        : "Dernek geneli"}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </SectionCard>

          <aside className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-black uppercase tracking-[0.14em] text-violet-600">
                {locale === "de"
                  ? "STATUS"
                  : "DURUM"}
              </p>

              <h2 className="mt-1 text-lg font-black text-slate-950">
                {locale === "de"
                  ? "Termin verwalten"
                  : "Etkinliği Yönet"}
              </h2>

              {canManage &&
                event.status === "draft" && (
                  <Link
                    href={`/takvim/etkinlikler/${event.id}/duzenle`}
                    className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-[#264253]/20 bg-[#edf4f7] px-4 text-sm font-black text-[#264253] transition hover:bg-[#e4eef2]"
                  >
                    {locale === "de"
                      ? "Entwurf bearbeiten"
                      : "Taslağı Düzenle"}
                  </Link>
                )}

              {!canManage ? (
                <p className="mt-3 text-sm font-semibold leading-6 text-slate-500">
                  {locale === "de"
                    ? "Du kannst diesen Termin ansehen, aber nicht verwalten."
                    : "Bu etkinliği görüntüleyebilirsin ancak yönetme yetkin yok."}
                </p>
              ) : event.status ===
                "draft" ? (
                <CalendarStatusActionForm
                  eventId={event.id}
                  expectedStatus="draft"
                  newStatus="published"
                />
              ) : event.status ===
                "published" ? (
                <CalendarStatusActionForm
                  eventId={event.id}
                  expectedStatus="published"
                  newStatus="cancelled"
                />
              ) : (
                <p className="mt-3 text-sm font-semibold leading-6 text-slate-500">
                  {locale === "de"
                    ? "Dieser Termin wurde abgesagt und kann nicht erneut veröffentlicht werden."
                    : "Bu etkinlik iptal edildi; tekrar yayınlanamaz."}
                </p>
              )}
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}