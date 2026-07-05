import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createFacilityArea } from "./actions";

type FacilityArea = {
  id: string;
  name: string;
  description: string | null;
  capacity: number | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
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
  await requireAnyRole("admin");

  const { success, error: formError } = await searchParams;

  const { data, error } = await supabaseAdmin
    .from("facility_areas")
    .select(
      "id, name, description, capacity, is_active, sort_order, created_at"
    )
    .order("sort_order")
    .order("name");

  if (error) {
    console.error("[Mekân alanları alınamadı]", error);
  }

  const areas = (data ?? []) as FacilityArea[];

  const activeAreaCount = areas.filter((area) => area.is_active).length;

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col gap-5 rounded-3xl bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <Link
              href="/"
              className="text-sm font-semibold text-blue-600 hover:underline"
            >
              ← Ana sayfaya dön
            </Link>

            <p className="mt-5 text-sm font-bold tracking-widest text-[#264253]">
              KUBIFO MEKÂN YÖNETİMİ
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              Alanlar ve Kullanım Planı
            </h1>

            <p className="mt-2 max-w-3xl text-slate-500">
              Kubifo içindeki kullanılabilir alanları burada tanımla. Bir sonraki
              adımda bu alanlar için tarih, saat, sorumlu kişi ve iletişim
              bilgileriyle rezervasyon oluşturacağız.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
  <Link
    href="/mekan-kullanimi/rezervasyonlar"
    className="rounded-xl bg-[#264253] px-5 py-3 text-center font-bold text-white transition hover:bg-[#1b3140]"
  >
    Rezervasyon Planı
  </Link>

  <div className="rounded-2xl bg-[#edf4f7] px-5 py-4 text-[#264253]">
    <p className="text-xs font-bold tracking-widest">
      AKTİF KULLANILABİLİR ALAN
    </p>

    <p className="mt-1 text-3xl font-black">{activeAreaCount}</p>
  </div>
</div>
        </header>

        {success === "area-created" && (
          <div className="mb-6 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800">
            <p className="font-bold">Alan başarıyla eklendi.</p>
            <p className="mt-1 text-sm">
              Bir sonraki aşamada bu alan için rezervasyon oluşturabileceksin.
            </p>
          </div>
        )}

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Alan eklenemedi.</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Alan listesi alınamadı.</p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <div className="grid gap-6 xl:grid-cols-[0.9fr_1.5fr]">
          <section className="rounded-3xl bg-white p-6 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-violet-600">
              YENİ ALAN
            </p>

            <h2 className="mt-2 text-2xl font-bold">
              Kullanılabilir Alan Ekle
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Örneğin: Seminarraum, Kursraum 1, Mehrzweckraum, Mutfak veya
              Bahçe alanı.
            </p>

            <form action={createFacilityArea} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="name"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  Alan Adı *
                </label>

                <input
                  id="name"
                  name="name"
                  required
                  placeholder="Örn. Seminarraum"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
                />
              </div>

              <div>
                <label
                  htmlFor="description"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  Açıklama
                </label>

                <textarea
                  id="description"
                  name="description"
                  rows={3}
                  placeholder="Örn. Toplantılar, veli görüşmeleri ve küçük grup çalışmaları için."
                  className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
                />
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="capacity"
                    className="mb-2 block text-sm font-bold text-slate-700"
                  >
                    Kapasite
                  </label>

                  <input
                    id="capacity"
                    name="capacity"
                    type="number"
                    min="1"
                    placeholder="Örn. 25"
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sortOrder"
                    className="mb-2 block text-sm font-bold text-slate-700"
                  >
                    Sıralama
                  </label>

                  <input
                    id="sortOrder"
                    name="sortOrder"
                    type="number"
                    defaultValue="0"
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
              >
                Alanı Kaydet
              </button>
            </form>
          </section>

          <section className="rounded-3xl bg-white p-6 shadow-sm">
            <div className="mb-6">
              <p className="text-sm font-bold tracking-widest text-blue-600">
                TANIMLI ALANLAR
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                Kubifo Kullanım Alanları
              </h2>
            </div>

            {areas.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2">
                {areas.map((area) => (
                  <article
                    key={area.id}
                    className="rounded-2xl border border-slate-200 p-5"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="text-xl font-bold">{area.name}</h3>

                        {area.description && (
                          <p className="mt-2 text-sm leading-6 text-slate-600">
                            {area.description}
                          </p>
                        )}
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                          area.is_active
                            ? "bg-green-100 text-green-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {area.is_active ? "Aktif" : "Pasif"}
                      </span>
                    </div>

                    <div className="mt-5 flex flex-wrap gap-3 text-sm">
                      <span className="rounded-xl bg-slate-50 px-3 py-2 font-semibold text-slate-700">
                        Kapasite: {area.capacity ?? "Belirtilmedi"}
                      </span>

                      <span className="rounded-xl bg-slate-50 px-3 py-2 font-semibold text-slate-700">
                        Sıra: {area.sort_order}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-slate-500">
                Henüz kullanım alanı tanımlanmadı. Soldaki formdan ilk alanı
                ekleyebilirsin.
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}