import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import ToastNotification from "@/components/ui/ToastNotification";
import TimeField24h from "@/components/ui/TimeField24h";
import { createFacilityBooking } from "./actions";

type FacilityArea = {
  id: string;
  name: string;
  capacity: number | null;
};

type Booking = {
  id: string;
  usage_date: string;
  start_time: string;
  end_time: string;
  purpose: string;
  responsible_name: string;
  responsible_phone: string;
  responsible_email: string | null;
  note: string | null;
  status: "planned" | "confirmed" | "cancelled";
  created_by_user_id: string | null;
  facility_areas: {
    name: string;
  } | null;
};

type BookingPageProps = {
  searchParams: Promise<{
    date?: string;
    success?: string;
    error?: string;
    focus?: string;
  }>;
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

function getToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    return new Date().toISOString().slice(0, 10);
  }

  return `${year}-${month}-${day}`;
}

function formatDate(dateValue: string, locale: string) {
  const date = new Date(`${dateValue}T12:00:00`);

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    weekday: "long",
  }).format(date);
}

function statusLabel(status: Booking["status"], isGerman: boolean) {
  const labels = {
    planned: isGerman ? "Geplant" : "Planlandı",
    confirmed: isGerman ? "Bestätigt" : "Onaylandı",
    cancelled: isGerman ? "Storniert" : "İptal edildi",
  };

  return labels[status];
}

function statusClassName(status: Booking["status"]) {
  const classes = {
    planned: "bg-amber-100 text-amber-800",
    confirmed: "bg-green-100 text-green-800",
    cancelled: "bg-slate-100 text-slate-600",
  };

  return classes[status];
}
function getSuccessMessage(success: string | undefined, isGerman: boolean) {
  const messages: Record<string, string> = {
    "booking-created": isGerman ? "Reservierung wurde erfolgreich erstellt." : "Rezervasyon başarıyla oluşturuldu.",
    "booking-updated": isGerman ? "Reservierung wurde erfolgreich aktualisiert." : "Rezervasyon başarıyla güncellendi.",
    "booking-cancelled": isGerman ? "Reservierung wurde storniert. Der Eintrag bleibt im Verlauf erhalten." : "Rezervasyon iptal edildi. Kayıt geçmişte korunuyor.",
  };

  return success ? messages[success] : null;
}

export default async function FacilityBookingsPage({
  searchParams,
}: BookingPageProps) {
  const tAudit = await getTranslations("FinalI18nAudit3");
  const currentUser = await requirePermission("venue.view");
  const locale = await getLocale();
  const isGerman = locale === "de";
  const canCreateBooking = hasPermission(
    currentUser.role,
    "venue.bookings.create"
  );
  const canManageAllBookings = hasPermission(
    currentUser.role,
    "venue.bookings.manageAll"
  );
  const canManageOwnBookings = hasPermission(
    currentUser.role,
    "venue.bookings.manageOwn"
  );

  const { date, success, error: formError, focus } = await searchParams;

  const selectedDate = date || getToday();

  const [areasResponse, bookingsResponse] = await Promise.all([
    supabaseAdmin
      .from("facility_areas")
      .select("id, name, capacity")
      .eq("is_active", true)
      .order("sort_order")
      .order("name"),

    supabaseAdmin
      .from("facility_bookings")
      .select(
        "id, usage_date, start_time, end_time, purpose, responsible_name, responsible_phone, responsible_email, note, status, created_by_user_id, facility_areas(name)"
      )
      .eq("usage_date", selectedDate)
      .order("start_time"),
  ]);

  if (areasResponse.error || bookingsResponse.error) {
    console.error("[Rezervasyon verileri alınamadı]", {
      areasError: areasResponse.error,
      bookingsError: bookingsResponse.error,
    });
  }

  const areas = (areasResponse.data ?? []) as FacilityArea[];
  const bookings = (bookingsResponse.data ?? []) as unknown as Booking[];
  const successMessage = getSuccessMessage(success, isGerman);


  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col gap-5 rounded-3xl bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <Link
              href="/mekan-kullanimi"
              className="text-sm font-semibold text-blue-600 hover:underline"
            >
              {isGerman ? "← Zurück zu Räumen" : "← Mekân alanlarına dön"}
            </Link>

            <p className="mt-5 text-sm font-bold tracking-widest text-[#264253]">
              {isGerman ? "KUBIFO RAUMNUTZUNG" : "KUBIFO MEKÂN KULLANIMI"}
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              {isGerman ? "Reservierungsplan" : "Rezervasyon Planı"}
            </h1>

            <p className="mt-2 max-w-3xl text-slate-500">
              {isGerman ? "Kubifo-Nutzungsplan nach Raum, Datum, Zeitspanne und verantwortlicher Person verwalten." : "Alan, tarih, saat aralığı ve sorumlu kişi bilgileriyle Kubifo kullanım planını buradan takip edebilirsin."}
            </p>
          </div>

          <div className="rounded-2xl bg-[#edf4f7] px-5 py-4 text-[#264253]">
            <p className="text-xs font-bold tracking-widest">
              {isGerman ? "AUSGEWÄHLTES DATUM" : "SEÇİLİ TARİH"}
            </p>

            <p className="mt-1 text-lg font-black">
              {formatDate(selectedDate, locale)}
            </p>
          </div>
        </header>

        {successMessage && (
          <ToastNotification type="success" title={successMessage} />
        )}

        {formError && (
          <ToastNotification
            type="error"
            title={isGerman ? "Vorgang konnte nicht abgeschlossen werden." : "İşlem tamamlanamadı."}
            description={formError}
          />
        )}

        <div className="grid gap-6 xl:grid-cols-[0.9fr_1.4fr]">
          <section className="rounded-3xl bg-white p-6 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-violet-600">
              {isGerman ? "NEUE RESERVIERUNG" : "YENİ REZERVASYON"}
            </p>

            <h2 className="mt-2 text-2xl font-bold">
              {isGerman ? "Kubifo-Raum planen" : "Kubifo Alanı Planla"}
            </h2>

            {!canCreateBooking ? (
              <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm leading-6 text-slate-600">
                {isGerman ? "Du kannst den Reservierungsplan anzeigen, hast aber keine Berechtigung, neue Reservierungen zu erstellen." : "Rezervasyon planını görüntüleyebilirsin; ancak yeni rezervasyon oluşturma yetkin bulunmuyor."}
              </div>
            ) : areas.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm leading-6 text-slate-600">
                {isGerman ? "Zuerst muss mindestens ein Nutzungsraum definiert werden." : "Önce en az bir kullanım alanı tanımlamalısın."}
                <Link
                  href="/mekan-kullanimi"
                  className="mt-2 block font-bold text-violet-700 hover:underline"
                >
                  {isGerman ? "Zu den Räumen →" : "Mekân alanlarına git →"}
                </Link>
              </div>
            ) : (
              <form action={createFacilityBooking} className="mt-6 space-y-5">
                <div>
                  <label
                    htmlFor="areaId"
                    className="mb-2 block text-sm font-bold text-slate-700"
                  >
                    {isGerman ? "Zu verwendender Raum *" : "Kullanılacak Alan *"}
                  </label>

                  <select
                    id="areaId"
                    name="areaId"
                    required
                    defaultValue=""
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-violet-500"
                  >
                    <option value="" disabled>
                      {isGerman ? "Raum auswählen" : "Alan seçiniz"}
                    </option>

                    {areas.map((area) => (
                      <option key={area.id} value={area.id}>
                        {area.name}
                        {area.capacity ? ` · ${isGerman ? "Kapazität" : "Kapasite"}: ${area.capacity}` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="usageDate"
                    className="mb-2 block text-sm font-bold text-slate-700"
                  >
                    {isGerman ? "Datum *" : "Tarih *"}
                  </label>

                  <input
                    id="usageDate"
                    name="usageDate"
                    type="date"
                    required
                    defaultValue={selectedDate}
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
                  />
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <TimeField24h
                    id="startTime"
                    name="startTime"
                    label={isGerman ? "Startzeit" : "Başlangıç Saati"}
                    required
                  />

                  <TimeField24h
                    id="endTime"
                    name="endTime"
                    label={isGerman ? "Endzeit" : "Bitiş Saati"}
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="purpose"
                    className="mb-2 block text-sm font-bold text-slate-700"
                  >
                    {isGerman ? "Nutzungszweck *" : "Kullanım Amacı *"}
                  </label>

                  <input
                    id="purpose"
                    name="purpose"
                    required
                    minLength={2}
                    maxLength={200}
                    placeholder={isGerman ? "z. B. Elterngespräch / Kurs / Seminar" : "Örn. Veli toplantısı / Kurs / Seminer"}
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="responsibleName"
                    className="mb-2 block text-sm font-bold text-slate-700"
                  >
                    {isGerman ? "Verantwortliche Person *" : "Sorumlu Kişi *"}
                  </label>

                  <input
                    id="responsibleName"
                    name="responsibleName"
                    required
                    minLength={2}
                    maxLength={150}
                    placeholder={isGerman ? "z. B. Halil İbrahim Taşdemir" : "Örn. Halil İbrahim Taşdemir"}
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
                  />
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="responsiblePhone"
                      className="mb-2 block text-sm font-bold text-slate-700"
                    >
                      Telefon *
                    </label>

                    <input
                      id="responsiblePhone"
                      name="responsiblePhone"
                      type="tel"
                      required
                      maxLength={50}
                      placeholder={isGerman ? "z. B. 0151 12345678" : "Örn. 0151 12345678"}
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="responsibleEmail"
                      className="mb-2 block text-sm font-bold text-slate-700"
                    >
                      {isGerman ? "E-Mail" : "E-posta"}
                    </label>

                    <input
                      id="responsibleEmail"
                      name="responsibleEmail"
                      type="email"
                      maxLength={254}
                      placeholder="ornek@email.de"
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
                    />
                  </div>
                </div>

                {canManageAllBookings ? (
                  <div>
                    <label
                      htmlFor="status"
                      className="mb-2 block text-sm font-bold text-slate-700"
                    >
                      {isGerman ? "Status *" : "Durum *"}
                    </label>

                    <select
                      id="status"
                      name="status"
                      defaultValue="planned"
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-violet-500"
                    >
                      <option value="planned">{tAudit("bookings.planned")}</option>
                      <option value="confirmed">{tAudit("bookings.confirmed")}</option>
                    </select>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-800">
                    <input type="hidden" name="status" value="planned" />
                    {isGerman ? "Von Lehrkräften erstellte Reservierungen werden mit dem Status " : "Öğretmen tarafından oluşturulan rezervasyonlar"}
                    <span className="font-bold">{isGerman ? " Geplant " : " Planlandı "}</span>
                    {isGerman ? "gespeichert." : "durumunda kaydedilir."}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="note"
                    className="mb-2 block text-sm font-bold text-slate-700"
                  >
                    {isGerman ? "Notiz" : "Not"}
                  </label>

                  <textarea
                    id="note"
                    name="note"
                    rows={3}
                    maxLength={1000}
                    placeholder={isGerman ? "z. B. Tischordnung, Schlüsselübergabe oder besondere Anforderungen" : "Örn. Masa düzeni, anahtar teslimi veya özel ihtiyaçlar"}
                    className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
                >
                  {isGerman ? "Reservierung speichern" : "Rezervasyonu Kaydet"}
                </button>
              </form>
            )}
          </section>

          <section className="rounded-3xl bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm font-bold tracking-widest text-blue-600">
                  {isGerman ? "TAGESPLAN" : "GÜNLÜK PLAN"}
                </p>

                <h2 className="mt-2 text-2xl font-bold">
                  {formatDate(selectedDate, locale)}
                </h2>
              </div>

              <form method="get">
                <label
                  htmlFor="date"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  {isGerman ? "Datum ändern" : "Tarih değiştir"}
                </label>

                <div className="flex gap-2">
                  <input
                    id="date"
                    name="date"
                    type="date"
                    defaultValue={selectedDate}
                    className="rounded-xl border border-slate-200 px-3 py-2 outline-none transition focus:border-blue-500"
                  />

                  <button
                    type="submit"
                    className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-700 transition hover:bg-slate-50"
                  >
                    {isGerman ? "Anzeigen" : "Göster"}
                  </button>
                </div>
              </form>
            </div>

            {bookings.length > 0 ? (
              <div className="mt-6 space-y-4">
                {bookings.map((booking) => {
                  const canManageBooking =
                    canManageAllBookings ||
                    (canManageOwnBookings &&
                      booking.created_by_user_id === currentUser.id);

                  return (
                  <article
                    id={`booking-${booking.id}`}
                    key={booking.id}
                    className={`scroll-mt-28 rounded-2xl border p-5 transition ${
                      focus === booking.id
                        ? "border-emerald-300 bg-emerald-50/40 ring-4 ring-emerald-100"
                        : "border-slate-200"
                    }`}
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-3">
                          <h3 className="text-xl font-bold">
                            {booking.start_time.slice(0, 5)}–
                            {booking.end_time.slice(0, 5)}
                          </h3>

                          <span
                            className={`rounded-full px-3 py-1 text-xs font-bold ${statusClassName(
                              booking.status
                            )}`}
                          >
                            {statusLabel(booking.status, isGerman)}
                          </span>
                        </div>

                        <p className="mt-2 font-bold text-[#264253]">
                          {booking.facility_areas?.name ?? (isGerman ? "Raum nicht gefunden" : "Alan bulunamadı")}
                        </p>

                        <p className="mt-1 text-slate-700">
                          {booking.purpose}
                        </p>
                      </div>

                      <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm">
                        <p className="font-bold text-slate-800">
                          {booking.responsible_name}
                        </p>

                        <p className="mt-1 text-slate-600">
                          {booking.responsible_phone}
                        </p>

                        {booking.responsible_email && (
                          <p className="mt-1 text-slate-600">
                            {booking.responsible_email}
                          </p>
                        )}
                      </div>
                    </div>

                    {booking.note && (
                      <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
                        <span className="font-bold text-slate-700">{isGerman ? "Notiz: " : "Not: "}</span>
                        {booking.note}
                      </div>
                    )}
                    {booking.status !== "cancelled" && canManageBooking && (
  <div className="mt-5 flex flex-col gap-3 border-t border-slate-200 pt-4 sm:flex-row">
    <Link
      href={`/mekan-kullanimi/rezervasyonlar/${booking.id}/duzenle`}
      className="rounded-xl bg-violet-600 px-4 py-2 text-center text-sm font-bold text-white transition hover:bg-violet-700"
    >
      {isGerman ? "Bearbeiten" : "Düzenle"}
    </Link>

    <Link
      href={`/mekan-kullanimi/rezervasyonlar/${booking.id}/iptal`}
      className="rounded-xl bg-red-600 px-4 py-2 text-center text-sm font-bold text-white transition hover:bg-red-700"
    >
      {isGerman ? "Stornieren" : "İptal Et"}
    </Link>
  </div>
)}

                    {booking.status !== "cancelled" && !canManageBooking && (
                      <p className="mt-5 border-t border-slate-200 pt-4 text-xs font-bold text-slate-500">
                        {isGerman ? "Diese Reservierung wird schreibgeschützt angezeigt." : "Bu rezervasyon salt okunur olarak görüntüleniyor."}
                      </p>
                    )}
                  </article>
                  );
                })}
              </div>
            ) : (
              <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-slate-500">
                {isGerman ? "Für dieses Datum sind noch keine Reservierungen vorhanden." : "Bu tarih için henüz rezervasyon bulunmuyor."}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}