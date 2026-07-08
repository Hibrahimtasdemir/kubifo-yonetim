import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { createAssociationMember } from "../actions";

type NewMemberPageProps = {
  searchParams: Promise<{
    error?: string;
  }>;
};

function getTodayInBerlin() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

export default async function NewMemberPage({
  searchParams,
}: NewMemberPageProps) {
  await requireAnyRole("admin", "finance");

  const { error: formError } = await searchParams;
  const today = getTodayInBerlin();

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8 rounded-2xl bg-white p-6 shadow-sm">
          <Link
            href="/uyeler"
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            ← Üyelere dön
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-[#264253]">
            ÜYELİK YÖNETİMİ
          </p>

          <h1 className="mt-2 text-3xl font-bold">Yeni Üye Ekle</h1>

          <p className="mt-2 text-slate-500">
            Dernek üyesi bilgilerini ve üyelik aidatı takibini burada başlat.
          </p>
        </header>

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Üye kaydedilemedi.</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        <form
          action={createAssociationMember}
          className="rounded-2xl bg-white p-6 shadow-sm md:p-8"
        >
          <section>
            <h2 className="text-xl font-bold">Üye Bilgileri</h2>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="memberNumber"
                  className="mb-2 block text-sm font-semibold"
                >
                  Üye Numarası
                </label>

                <input
                  id="memberNumber"
                  name="memberNumber"
                  placeholder="Örn. KBF-001"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
                />
              </div>

              <div>
                <label
                  htmlFor="joinedDate"
                  className="mb-2 block text-sm font-semibold"
                >
                  Üyelik Başlangıç Tarihi *
                </label>

                <input
                  id="joinedDate"
                  name="joinedDate"
                  type="date"
                  required
                  defaultValue={today}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
                />
              </div>

              <div>
                <label
                  htmlFor="firstName"
                  className="mb-2 block text-sm font-semibold"
                >
                  Ad *
                </label>

                <input
                  id="firstName"
                  name="firstName"
                  required
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
                />
              </div>

              <div>
                <label
                  htmlFor="lastName"
                  className="mb-2 block text-sm font-semibold"
                >
                  Soyad *
                </label>

                <input
                  id="lastName"
                  name="lastName"
                  required
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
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
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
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
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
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
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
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
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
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
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
                />
              </div>
            </div>
          </section>

          <div className="my-8 border-t border-slate-200" />

          <section>
            <h2 className="text-xl font-bold">Aidat Bilgisi</h2>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="membershipFeeAmount"
                  className="mb-2 block text-sm font-semibold"
                >
                  Üyelik Aidatı (€)
                </label>

                <input
                  id="membershipFeeAmount"
                  name="membershipFeeAmount"
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue="0"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
                />
              </div>

              <div>
                <label
                  htmlFor="membershipFeePeriod"
                  className="mb-2 block text-sm font-semibold"
                >
                  Aidat Periyodu
                </label>

                <select
                  id="membershipFeePeriod"
                  name="membershipFeePeriod"
                  defaultValue="yearly"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-[#264253]"
                >
                  <option value="yearly">Yıllık</option>
                  <option value="monthly">Aylık</option>
                </select>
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
              className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-[#264253]"
            />
          </section>

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link
              href="/uyeler"
              className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              İptal
            </Link>

            <button
              type="submit"
              className="rounded-xl bg-[#264253] px-5 py-3 font-bold text-white transition hover:bg-[#1b3140]"
            >
              Üyeyi Kaydet
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}