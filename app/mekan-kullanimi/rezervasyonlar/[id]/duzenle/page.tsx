import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireFacilityBookingManagementAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import ToastNotification from "@/components/ui/ToastNotification";
import TimeField24h from "@/components/ui/TimeField24h";
import { updateFacilityBooking } from "../actions";
import FormDraftKeeper from "@/components/forms/FormDraftKeeper";

type FacilityArea = {
  id: string;
  name: string;
  capacity: number | null;
};

type Booking = {
  id: string;
  area_id: string;
  usage_date: string;
  start_time: string;
  end_time: string;
  purpose: string;
  responsible_name: string;
  responsible_phone: string;
  responsible_email: string | null;
  note: string | null;
  status: "planned" | "confirmed" | "cancelled";
  facility_areas: {
    name: string;
  } | null;
};

type EditBookingPageProps = {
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

export default async function EditFacilityBookingPage({
  params,
  searchParams,
}: EditBookingPageProps) {
  const tAudit = await getTranslations("FinalI18nAudit3");
  const { id } = await params;
  const locale = await getLocale();
  const isGerman = locale === "de";
  const access =
    await requireFacilityBookingManagementAccess(id);
  const { error: formError } = await searchParams;

  const [bookingResponse, areasResponse] = await Promise.all([
    supabaseAdmin
      .from("facility_bookings")
      .select(
        "id, area_id, usage_date, start_time, end_time, purpose, responsible_name, responsible_phone, responsible_email, note, status, facility_areas(name)"
      )
      .eq("id", id)
      .maybeSingle(),

    supabaseAdmin
      .from("facility_areas")
      .select("id, name, capacity")
      .eq("is_active", true)
      .order("sort_order")
      .order("name"),
  ]);

  if (bookingResponse.error || !bookingResponse.data) {
    notFound();
  }

  if (areasResponse.error) {
    console.error("[Mekân alanları alınamadı]", areasResponse.error);
  }

  const booking = bookingResponse.data as unknown as Booking;
  const areas = (areasResponse.data ?? []) as FacilityArea[];

  if (booking.status === "cancelled") {
    return (
      <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
        <div className="mx-auto max-w-2xl rounded-3xl bg-white p-8 shadow-sm">
          <p className="text-sm font-bold tracking-widest text-amber-600">
            {isGerman ? "RESERVIERUNG STORNIERT" : "REZERVASYON İPTAL EDİLMİŞ"}
          </p>

          <h1 className="mt-2 text-2xl font-bold">
            {isGerman ? "Diese Reservierung kann nicht mehr bearbeitet werden." : "Bu rezervasyon artık düzenlenemez."}
          </h1>

          <p className="mt-3 text-slate-600">
            İptal edilen kayıt geçmişte korunur. Yeni kullanım gerekiyorsa yeni
            bir rezervasyon oluşturmalısın.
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
      <div className="mx-auto max-w-3xl">
        <header className="rounded-3xl bg-white p-6 shadow-sm">
          <Link
            href={`/mekan-kullanimi/rezervasyonlar?date=${booking.usage_date}`}
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            {isGerman ? "← Zurück zum Tagesplan" : "← Günlük plana dön"}
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-violet-600">
            {isGerman ? "RESERVIERUNG BEARBEITEN" : "REZERVASYON DÜZENLEME"}
          </p>

          <h1 className="mt-2 text-3xl font-bold">
            {isGerman ? "Raumnutzung aktualisieren" : "Mekân Kullanımını Güncelle"}
          </h1>

          <p className="mt-2 text-slate-500">
            {formatDate(booking.usage_date, locale)}{" "}
            <span className="font-semibold">
              {booking.facility_areas?.name ?? (isGerman ? "Raum" : "mekân")}
            </span>{" "}
            {isGerman ? "Reservierung bearbeiten." : "rezervasyonunu düzenliyorsun."}
          </p>
        </header>

        {formError && (
          <ToastNotification
            type="error"
            title={isGerman ? "Reservierung konnte nicht aktualisiert werden." : "Rezervasyon güncellenemedi."}
            description={formError}
          />
        )}

        <form
          action={updateFacilityBooking}
          className="mt-6 rounded-3xl bg-white p-6 shadow-sm md:p-8"
        >
          <FormDraftKeeper hasError={Boolean(formError)} />
          <input type="hidden" name="bookingId" value={booking.id} />

          <div className="grid gap-5 md:grid-cols-2">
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
                defaultValue={booking.area_id}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-violet-500"
              >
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
                defaultValue={booking.usage_date}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
              />
            </div>

            <TimeField24h
              id="startTime"
              name="startTime"
              label={isGerman ? "Startzeit" : "Başlangıç Saati"}
              defaultValue={booking.start_time}
              required
            />

            <TimeField24h
              id="endTime"
              name="endTime"
              label={isGerman ? "Endzeit" : "Bitiş Saati"}
              defaultValue={booking.end_time}
              required
            />
          </div>

          <div className="mt-5">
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
              defaultValue={booking.purpose}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
            />
          </div>

          <div className="mt-5 grid gap-5 md:grid-cols-2">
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
                defaultValue={booking.responsible_name}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
              />
            </div>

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
                defaultValue={booking.responsible_phone}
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
                defaultValue={booking.responsible_email ?? ""}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
              />
            </div>

            {access.canManageAll ? (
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
                  defaultValue={booking.status}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-violet-500"
                >
                  <option value="planned">{tAudit("bookings.planned")}</option>
                  <option value="confirmed">{tAudit("bookings.confirmed")}</option>
                </select>
              </div>
            ) : (
              <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-800">
                <input type="hidden" name="status" value="planned" />
                Öğretmen tarafından güncellenen rezervasyon
                <span className="font-bold"> Planlandı </span>
                durumuna alınır.
              </div>
            )}
          </div>

          <div className="mt-5">
            <label
              htmlFor="note"
              className="mb-2 block text-sm font-bold text-slate-700"
            >
              {isGerman ? "Notiz" : "Not"}
            </label>

            <textarea
              id="note"
              name="note"
              rows={4}
              maxLength={1000}
              defaultValue={booking.note ?? ""}
              className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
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
              className="rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
            >
              {isGerman ? "Änderungen speichern" : "Değişiklikleri Kaydet"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}