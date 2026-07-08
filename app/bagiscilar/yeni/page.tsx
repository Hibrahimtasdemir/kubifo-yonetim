import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { createDonor } from "../actions";

type NewDonorPageProps = {
  searchParams: Promise<{
    error?: string;
  }>;
};

export default async function NewDonorPage({
  searchParams,
}: NewDonorPageProps) {
  await requireAnyRole("admin", "finance");

  const { error: formError } = await searchParams;

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8 rounded-2xl bg-white p-6 shadow-sm">
          <Link
            href="/bagiscilar"
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            ← Bağışçılara dön
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-violet-700">
            BAĞIŞ YÖNETİMİ
          </p>

          <h1 className="mt-2 text-3xl font-bold">Yeni Bağışçı Ekle</h1>

          <p className="mt-2 text-slate-500">
            Bağış yapan kişi veya kurum bilgilerini kaydet.
          </p>
        </header>

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Bağışçı kaydedilemedi.</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        <form action={createDonor} className="rounded-2xl bg-white p-6 shadow-sm md:p-8">
          <section>
            <h2 className="text-xl font-bold">Bağışçı Bilgileri</h2>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="donorType"
                  className="mb-2 block text-sm font-semibold"
                >
                  Bağışçı Türü *
                </label>

                <select
                  id="donorType"
                  name="donorType"
                  defaultValue="person"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-violet-500"
                >
                  <option value="person">Kişi</option>
                  <option value="organization">Kurum</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="displayName"
                  className="mb-2 block text-sm font-semibold"
                >
                  Görünen Ad *
                </label>

                <input
                  id="displayName"
                  name="displayName"
                  required
                  placeholder="Örn. Ahmet Yılmaz veya ABC GmbH"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="contactPersonName"
                  className="mb-2 block text-sm font-semibold"
                >
                  İrtibat Kişisi
                </label>

                <input
                  id="contactPersonName"
                  name="contactPersonName"
                  placeholder="Kurum bağışçılarında yetkili kişi"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label
                  htmlFor="phone"
                  className="mb-2 block text-sm font-semibold"
                >
                  Telefon
                </label>

                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-semibold"
                >
                  E-posta
                </label>

                <input
                  id="email"
                  name="email"
                  type="email"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
                />
              </div>
            </div>
          </section>

          <div className="my-8 border-t border-slate-200" />

          <section>
            <h2 className="text-xl font-bold">Adres</h2>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label
                  htmlFor="streetAddress"
                  className="mb-2 block text-sm font-semibold"
                >
                  Cadde / Sokak
                </label>

                <input
                  id="streetAddress"
                  name="streetAddress"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label
                  htmlFor="postalCode"
                  className="mb-2 block text-sm font-semibold"
                >
                  Posta Kodu
                </label>

                <input
                  id="postalCode"
                  name="postalCode"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label
                  htmlFor="city"
                  className="mb-2 block text-sm font-semibold"
                >
                  Şehir
                </label>

                <input
                  id="city"
                  name="city"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
                />
              </div>
            </div>
          </section>

          <div className="my-8 border-t border-slate-200" />

          <section>
            <label htmlFor="note" className="mb-2 block text-sm font-semibold">
              Dahili Not
            </label>

            <textarea
              id="note"
              name="note"
              rows={4}
              className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
            />
          </section>

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link
              href="/bagiscilar"
              className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              İptal
            </Link>

            <button
              type="submit"
              className="rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
            >
              Bağışçıyı Kaydet
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}