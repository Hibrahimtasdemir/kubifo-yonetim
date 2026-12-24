import Link from "next/link";
import { getLocale } from "next-intl/server";
import { requirePermission } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createFacilityArea } from "./actions";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";
import EmptyState from "@/components/ui/EmptyState";
import ToastNotification from "@/components/ui/ToastNotification";

type FacilityArea = {
  id: string;
  name: string;
  description: string | null;
  capacity: number | null;
  is_active: boolean;
  sort_order: number;
};

type FacilityManagementPageProps = {
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

export default async function FacilityManagementPage({
  searchParams,
}: FacilityManagementPageProps) {
  const currentUser = await requirePermission("venue.view");
  const locale = await getLocale();
  const isGerman = locale === "de";
  const canManageAreas = hasPermission(
    currentUser.role,
    "venue.areas.manage"
  );
  const canCreateBooking = hasPermission(
    currentUser.role,
    "venue.bookings.create"
  );

  const { success, error: formError } = await searchParams;

  const baseQuery = supabaseAdmin
    .from("facility_areas")
    .select("id, name, description, capacity, is_active, sort_order")
    .order("sort_order")
    .order("name");

  const { data, error } = canManageAreas
    ? await baseQuery
    : await baseQuery.eq("is_active", true);

  if (error) {
    console.error("[Mekân alanları alınamadı]", error);
  }

  const areas = (data ?? []) as FacilityArea[];
  const activeAreaCount = areas.filter((area) => area.is_active).length;
  const totalCapacity = areas.reduce(
    (total, area) => total + (area.capacity ?? 0),
    0
  );

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1440px]">
        <PageHeader
          eyebrow={isGerman ? "KUBIFO RAUMNUTZUNG" : "KUBIFO MEKÂN KULLANIMI"}
          title={isGerman ? "Räume und Nutzungsplan" : "Alanlar ve Kullanım Planı"}
          description={
            canManageAreas
              ? (isGerman ? "Verfügbare Räume definieren und zum Reservierungsplan wechseln." : "Kullanılabilir alanları tanımla ve rezervasyon planına geç.")
              : (isGerman ? "Aktive reservierbare Räume anzeigen und den Nutzungsplan verfolgen." : "Dernekte rezervasyon yapılabilen aktif alanları görüntüle ve kullanım planını takip et.")
          }
          actions={
            <Link
              href="/mekan-kullanimi/rezervasyonlar"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-center text-sm font-bold text-white transition hover:bg-[#1b3140]"
            >
              {isGerman ? "Reservierungsplan" : "Rezervasyon Planı"}
            </Link>
          }
        />

        {canManageAreas && success === "area-created" && (
          <ToastNotification
            type="success"
            title={isGerman ? "Raum wurde erfolgreich hinzugefügt." : "Alan başarıyla eklendi."}
            description={isGerman ? "Dieser Raum kann jetzt im Reservierungsplan verwendet werden." : "Bu alan artık rezervasyon planında kullanılabilir."}
          />
        )}

        {canManageAreas && formError && (
          <ToastNotification
            type="error"
            title={isGerman ? "Raum konnte nicht hinzugefügt werden." : "Alan eklenemedi."}
            description={formError}
          />
        )}

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">{isGerman ? "Raumliste konnte nicht geladen werden." : "Alan listesi alınamadı."}</p>
            <p className="mt-1 text-sm">
              {isGerman ? "Bitte prüfe die Fehlermeldung im Terminal." : "Terminaldeki hata mesajını kontrol et."}
            </p>
          </div>
        )}

        {!canManageAreas && (
          <div className="mb-6 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-blue-800">
            <p className="font-bold">{isGerman ? "Reservierungszugriff für Lehrkräfte" : "Öğretmen rezervasyon erişimi"}</p>
            <p className="mt-1 text-sm leading-6">
              {isGerman ? "Du kannst aktive Räume und den gesamten Reservierungsplan anzeigen." : "Aktif alanları ve bütün rezervasyon planını görüntüleyebilirsin."}
              {canCreateBooking
                ? (isGerman ? " Du kannst neue Reservierungen erstellen sowie eigene Reservierungen bearbeiten oder stornieren." : " Yeni rezervasyon oluşturabilir, kendi rezervasyonlarını düzenleyebilir veya iptal edebilirsin.")
                : ""}
            </p>
          </div>
        )}

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard
            title={isGerman ? "AKTIVE RÄUME" : "AKTİF ALAN"}
            value={activeAreaCount}
            description={isGerman ? "Für Reservierungen verfügbare Räume" : "Rezervasyon için kullanılabilir alanlar"}
            tone="brand"
          />

          <StatCard
            title={isGerman ? "GESAMTKAPAZITÄT" : "TOPLAM KAPASİTE"}
            value={totalCapacity}
            description={isGerman ? "Summe der angegebenen Raumkapazitäten" : "Kapasitesi belirtilen alanların toplamı"}
            tone="blue"
          />

          <StatCard
            title={isGerman ? "SICHTBARE EINTRÄGE" : "GÖRÜNEN KAYIT"}
            value={areas.length}
            description={
              canManageAreas
                ? (isGerman ? "Alle aktiven und inaktiven Raumeinträge" : "Aktif ve pasif tüm alan kayıtları")
                : (isGerman ? "Aktive, für Lehrkräfte sichtbare Räume" : "Öğretmene açık aktif alan kayıtları")
            }
            tone="slate"
          />
        </section>

        <div
          className={
            canManageAreas
              ? "grid gap-6 xl:grid-cols-[0.9fr_1.5fr]"
              : "grid gap-6"
          }
        >
          {canManageAreas && (
            <SectionCard
              eyebrow={isGerman ? "NEUER RAUM" : "YENİ ALAN"}
              title={isGerman ? "Nutzbaren Raum hinzufügen" : "Kullanılabilir Alan Ekle"}
              description={isGerman ? "Räume wie Seminarraum, Klassenraum, Mehrzweckraum, Küche oder Garten definieren." : "Seminer odası, sınıf, çok amaçlı salon, mutfak veya bahçe gibi alanları tanımla."}
            >
              <form action={createFacilityArea} className="space-y-5">
                <div>
                  <label
                    htmlFor="name"
                    className="mb-2 block text-sm font-bold text-slate-700"
                  >
                    {isGerman ? "Raumname *" : "Alan Adı *"}
                  </label>

                  <input
  id="name"
  name="name"
  required
  minLength={2}
  maxLength={100}
  placeholder={isGerman ? "z. B. Seminarraum" : "Örn. Seminarraum"}
  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
/>
                </div>

                <div>
                  <label
                    htmlFor="description"
                    className="mb-2 block text-sm font-bold text-slate-700"
                  >
                    {isGerman ? "Beschreibung" : "Açıklama"}
                  </label>

                  <textarea
                    id="description"
                    name="description"
                    rows={3}
                    maxLength={500}
                    placeholder={isGerman ? "z. B. für Besprechungen, Elterngespräche und Kleingruppenarbeit." : "Örn. Toplantılar, veli görüşmeleri ve küçük grup çalışmaları için."}
                    className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
                  />
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="capacity"
                      className="mb-2 block text-sm font-bold text-slate-700"
                    >
                      {isGerman ? "Kapazität" : "Kapasite"}
                    </label>

                    <input
                      id="capacity"
                      name="capacity"
                      type="number"
                      min="1"
                      placeholder={isGerman ? "z. B. 25" : "Örn. 25"}
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="sortOrder"
                      className="mb-2 block text-sm font-bold text-slate-700"
                    >
                      {isGerman ? "Reihenfolge" : "Sıralama"}
                    </label>

                    <input
                      id="sortOrder"
                      name="sortOrder"
                      type="number"
                      min="0"
                      max="9999"
                      defaultValue="0"
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
                >
                  {isGerman ? "Raum speichern" : "Alanı Kaydet"}
                </button>
              </form>
            </SectionCard>
          )}

          <SectionCard
            eyebrow={isGerman ? "DEFINIERTE RÄUME" : "TANIMLI ALANLAR"}
            title={
              canManageAreas
                ? (isGerman ? "Kubifo Nutzungsräume" : "Kubifo Kullanım Alanları")
                : (isGerman ? "Verfügbare Räume" : "Kullanılabilir Alanlar")
            }
            description={
              canManageAreas
                ? (isGerman ? "Kapazität und Reihenfolge der aktiven und inaktiven Räume." : "Aktif ve pasif alanların kapasite ve sıralama bilgileri.")
                : (isGerman ? "Aktive Räume, die Lehrkräfte reservieren können." : "Öğretmenlerin rezervasyon için kullanabileceği aktif alanlar.")
            }
          >
            {areas.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {areas.map((area) => (
                  <article
                    key={area.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <h3 className="break-words text-xl font-black">
                          {area.name}
                        </h3>

                        {area.description && (
                          <p className="mt-2 text-sm leading-6 text-slate-600">
                            {area.description}
                          </p>
                        )}
                      </div>

                      <StatusPill
                        tone={area.is_active ? "success" : "neutral"}
                        shine={area.is_active}
                        className="shrink-0"
                      >
                        {area.is_active ? (isGerman ? "Aktiv" : "Aktif") : (isGerman ? "Inaktiv" : "Pasif")}
                      </StatusPill>
                    </div>

                    <div className="mt-5 flex flex-wrap gap-3 text-sm">
                      <span className="rounded-xl bg-slate-50 px-3 py-2 font-semibold text-slate-700">
                        {isGerman ? "Kapazität" : "Kapasite"}: {area.capacity ?? (isGerman ? "Nicht angegeben" : "Belirtilmedi")}
                      </span>

                      {canManageAreas && (
                        <span className="rounded-xl bg-slate-50 px-3 py-2 font-semibold text-slate-700">
                          {isGerman ? "Reihenfolge" : "Sıra"}: {area.sort_order}
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                title={isGerman ? "Keine verfügbaren Räume gefunden" : "Kullanılabilir alan bulunamadı"}
                description={
                  canManageAreas
                    ? "İlk kullanım alanını soldaki formdan ekleyebilirsin."
                    : "Öğretmen kullanımına açık aktif alan bulunmuyor."
                }
              />
            )}
          </SectionCard>
        </div>
      </div>
    </main>
  );
}