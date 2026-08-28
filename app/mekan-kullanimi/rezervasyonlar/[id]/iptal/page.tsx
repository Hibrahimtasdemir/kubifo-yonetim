import Link from "next/link";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireFacilityBookingManagementAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import ToastNotification from "@/components/ui/ToastNotification";
import { cancelFacilityBooking } from "../actions";

type Booking = {
  id: string;
  usage_date: string;
  start_time: string;
  end_time: string;
  purpose: string;
  responsible_name: string;
  status: "planned" | "confirmed" | "cancelled";
  cancelled_at: string | null;
  cancellation_reason: string | null;
  facility_areas: {
    name: string;
  } | null;
};

type CancelBookingPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

function formatDate(dateValue: string, locale: string) {
  const date = new Date(`${dateValue}T12:00:00`);

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    weekday: "long",
  }).format(date);
}

function formatDateTime(dateValue: string | null, locale: string, isGerman: boolean) {
  if (!dateValue) {
    return isGerman ? "Nicht angegeben" : "Belirtilmemiş";
  }

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return "Belirtilmemiş";
  }

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export default async function CancelFacilityBookingPage({
  params,
  searchParams,
}: CancelBookingPageProps) {
  const { id } = await params;
  const locale = await getLocale();
  const isGerman = locale === "de";
  await requireFacilityBookingManagementAccess(id);
  const { error: formError } = await searchParams;

  const { data, error } = await supabaseAdmin
    .from("facility_bookings")
    .select(
      "id, usage_date, start_time, end_time, purpose, responsible_name, status, cancelled_at, cancellation_reason, facility_areas(name)"
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    notFound();
  }

  const booking = data as unknown as Booking;

  if (booking.status === "cancelled") {
    return (
      <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
        <div className="mx-auto max-w-2xl rounded-3xl bg-white p-8 shadow-sm">
          <p className="text-sm font-bold tracking-widest text-amber-600">
            {isGerman ? "RESERVIERUNG BEREITS STORNIERT" : "REZERVASYON ZATEN İPTAL EDİLMİŞ"}
          </p>

          <h1 className="mt-2 text-2xl font-bold">
            {isGerman ? "Diese Reservierung ist nicht aktiv." : "Bu rezervasyon aktif değil."}
          </h1>

          <p className="mt-5 text-sm text-slate-500">{isGerman ? "Stornodatum" : "İptal tarihi"}</p>
          <p className="mt-1 font-bold">
            {formatDateTime(booking.cancelled_at, locale, isGerman)}
          </p>

          <p className="mt-4 text-sm text-slate-500">{isGerman ? "Stornierungsgrund" : "İptal nedeni"}</p>
          <p className="mt-1 font-bold">
            {booking.cancellation_reason || (isGerman ? "Nicht angegeben" : "Belirtilmemiş")}
          </p>

          <Link
            href={`/mekan-kullanimi/rezervasyonlar?date=${booking.usage_date}`}
            className="mt-6 inline-block rounded-xl bg-slate-800 px-5 py-3 font-bold text-white"
          >
            {isGerman ? "Zurück zum Tagesplan" : "Günlük plana dön"}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-2xl">
        <header className="rounded-3xl bg-white p-6 shadow-sm">
          <Link
            href={`/mekan-kullanimi/rezervasyonlar?date=${booking.usage_date}`}
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            {isGerman ? "← Zurück zum Tagesplan" : "← Günlük plana dön"}
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-red-600">
            {isGerman ? "RESERVIERUNG STORNIEREN" : "REZERVASYON İPTALİ"}
          </p>

          <h1 className="mt-2 text-3xl font-bold">
            {isGerman ? "Reservierung stornieren" : "Rezervasyonu İptal Et"}
          </h1>

          <div className="mt-5 rounded-2xl bg-slate-50 p-5">
            <p className="text-sm text-slate-500">{isGerman ? "Raum" : "Alan"}</p>
            <p className="mt-1 text-lg font-bold">
              {booking.facility_areas?.name ?? (isGerman ? "Raum nicht gefunden" : "Alan bulunamadı")}
            </p>

            <p className="mt-4 text-sm text-slate-500">{isGerman ? "Datum und Uhrzeit" : "Tarih ve saat"}</p>
            <p className="mt-1 font-bold">
              {formatDate(booking.usage_date, locale)} ·{" "}
              {booking.start_time.slice(0, 5)}–
              {booking.end_time.slice(0, 5)}
            </p>

            <p className="mt-4 text-sm text-slate-500">{isGerman ? "Nutzungszweck" : "Kullanım amacı"}</p>
            <p className="mt-1 font-bold">{booking.purpose}</p>

            <p className="mt-4 text-sm text-slate-500">{isGerman ? "Verantwortliche Person" : "Sorumlu kişi"}</p>
            <p className="mt-1 font-bold">{booking.responsible_name}</p>
          </div>
        </header>

        {formError && (
          <ToastNotification
            type="error"
            title={isGerman ? "Stornierung konnte nicht abgeschlossen werden." : "İptal işlemi tamamlanamadı."}
            description={formError}
          />
        )}

        <form
          action={cancelFacilityBooking}
          className="mt-6 rounded-3xl bg-white p-6 shadow-sm"
        >
          <input type="hidden" name="bookingId" value={booking.id} />

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-900">
            {isGerman ? "Dieser Vorgang löscht die Reservierung nicht. Der Eintrag bleibt im Verlauf erhalten, der Raum und Zeitraum werden jedoch wieder für neue Reservierungen freigegeben." : "Bu işlem rezervasyonu silmez. Kayıt geçmişte korunur, ancak aynı alan ve saat aralığı yeni rezervasyonlara tekrar açılır."}
          </div>

          <div className="mt-6">
            <label
              htmlFor="cancellationReason"
              className="mb-2 block text-sm font-bold"
            >
              {isGerman ? "Stornierungsgrund *" : "İptal Nedeni *"}
            </label>

            <textarea
              id="cancellationReason"
              name="cancellationReason"
              required
              rows={4}
              minLength={5}
              maxLength={500}
              placeholder={isGerman ? "z. B. Veranstaltung verschoben, zu geringe Teilnahme oder Absage durch die verantwortliche Person." : "Örn. Etkinlik ertelendi, katılım yetersiz kaldı veya sorumlu kişi iptal etti."}
              className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
            />
          </div>

          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
            <Link
              href={`/mekan-kullanimi/rezervasyonlar?date=${booking.usage_date}`}
              className="rounded-xl border border-slate-200 px-5 py-3 text-center font-bold text-slate-700 hover:bg-slate-50"
            >
              {isGerman ? "Abbrechen" : "Vazgeç"}
            </Link>

            <button
              type="submit"
              className="rounded-xl bg-red-600 px-5 py-3 font-bold text-white hover:bg-red-700"
            >
              {isGerman ? "Reservierung stornieren" : "Rezervasyonu İptal Et"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}