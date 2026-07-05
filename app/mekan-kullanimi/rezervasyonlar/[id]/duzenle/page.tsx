import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { updateFacilityBooking } from "../actions";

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

function formatDate(dateValue: string) {
  const date = new Date(`${dateValue}T12:00:00`);

  return new Intl.DateTimeFormat("tr-TR", {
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
  await requireAnyRole("admin");

  const { id } = await params;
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
            REZERVASYON İPTAL EDİLMİŞ
          </p>

          <h1 className="mt-2 text-2xl font-bold">
            Bu rezervasyon artık düzenlenemez.
          </h1>

          <p className="mt-3 text-slate-600">
            İptal edilen kayıt geçmişte korunur. Yeni kullanım gerekiyorsa yeni
            bir rezervasyon oluşturmalısın.
          </p>

          <Link
            href={`/mekan-kullanimi/rezervasyonlar?date=${booking.usage_date}`}
            className="mt-6 inline-block rounded-xl bg-slate-800 px-5 py-3 font-bold text-white"
          >
            Günlük plana dön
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
            ← Günlük plana dön
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-violet-600">
            REZERVASYON DÜZENLEME
          </p>

          <h1 className="mt-2 text-3xl font-bold">
            Mekân Kullanımını Güncelle
          </h1>

          <p className="mt-2 text-slate-500">
            {formatDate(booking.usage_date)} tarihli{" "}
            <span className="font-semibold">
              {booking.facility_areas?.name ?? "mekân"}
            </span>{" "}
            rezervasyonunu düzenliyorsun.
          </p>
        </header>

        {formError && (
          <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Rezervasyon güncellenemedi.</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        <form
          action={updateFacilityBooking}
          className="mt-6 rounded-3xl bg-white p-6 shadow-sm md:p-8"
        >
          <input type="hidden" name="bookingId" value={booking.id} />

          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <label
                htmlFor="areaId"
                className="mb-2 block text-sm font-bold text-slate-700"
              >
                Kullanılacak Alan *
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
                    {area.capacity ? ` · Kapasite: ${area.capacity}` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="usageDate"
                className="mb-2 block text-sm font-bold text-slate-700"
              >
                Tarih *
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

            <div>
              <label
                htmlFor="startTime"
                className="mb-2 block text-sm font-bold text-slate-700"
              >
                Başlangıç Saati *
              </label>

              <input
                id="startTime"
                name="startTime"
                type="time"
                required
                defaultValue={booking.start_time.slice(0, 5)}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
              />
            </div>

            <div>
              <label
                htmlFor="endTime"
                className="mb-2 block text-sm font-bold text-slate-700"
              >
                Bitiş Saati *
              </label>

              <input
                id="endTime"
                name="endTime"
                type="time"
                required
                defaultValue={booking.end_time.slice(0, 5)}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
              />
            </div>
          </div>

          <div className="mt-5">
            <label
              htmlFor="purpose"
              className="mb-2 block text-sm font-bold text-slate-700"
            >
              Kullanım Amacı *
            </label>

            <input
              id="purpose"
              name="purpose"
              required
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
                Sorumlu Kişi *
              </label>

              <input
                id="responsibleName"
                name="responsibleName"
                required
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
                defaultValue={booking.responsible_phone}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
              />
            </div>

            <div>
              <label
                htmlFor="responsibleEmail"
                className="mb-2 block text-sm font-bold text-slate-700"
              >
                E-posta
              </label>

              <input
                id="responsibleEmail"
                name="responsibleEmail"
                type="email"
                defaultValue={booking.responsible_email ?? ""}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
              />
            </div>

            <div>
              <label
                htmlFor="status"
                className="mb-2 block text-sm font-bold text-slate-700"
              >
                Durum *
              </label>

              <select
                id="status"
                name="status"
                defaultValue={booking.status}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-violet-500"
              >
                <option value="planned">Planlandı</option>
                <option value="confirmed">Onaylandı</option>
              </select>
            </div>
          </div>

          <div className="mt-5">
            <label
              htmlFor="note"
              className="mb-2 block text-sm font-bold text-slate-700"
            >
              Not
            </label>

            <textarea
              id="note"
              name="note"
              rows={4}
              defaultValue={booking.note ?? ""}
              className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
            />
          </div>

          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
            <Link
              href={`/mekan-kullanimi/rezervasyonlar?date=${booking.usage_date}`}
              className="rounded-xl border border-slate-200 px-5 py-3 text-center font-bold text-slate-700 hover:bg-slate-50"
            >
              Vazgeç
            </Link>

            <button
              type="submit"
              className="rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
            >
              Değişiklikleri Kaydet
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}