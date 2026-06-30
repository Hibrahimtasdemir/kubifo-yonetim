"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";

export default function NewStudentPage() {
  const [isSubmitted, setIsSubmitted] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitted(true);
  }

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8 rounded-2xl bg-white p-6 shadow-sm">
          <Link
            href="/ogrenciler"
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            ← Öğrenci listesine dön
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-blue-600">
            YENİ KAYIT
          </p>

          <h1 className="mt-2 text-3xl font-bold">Yeni Öğrenci Ekle</h1>

          <p className="mt-2 text-slate-500">
            Öğrenci, veli ve kurs bilgilerini girerek yeni kayıt oluştur.
          </p>
        </header>

        {isSubmitted && (
          <div className="mb-6 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800">
            <p className="font-bold">Form başarıyla kontrol edildi.</p>
            <p className="mt-1 text-sm">
              Henüz veritabanı bağlı olmadığı için kayıt kalıcı olarak
              saklanmadı. Bir sonraki aşamada bu formu Supabase veritabanına
              bağlayacağız.
            </p>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white p-6 shadow-sm md:p-8"
        >
          <section>
            <h2 className="text-xl font-bold">Öğrenci Bilgileri</h2>
            <p className="mt-1 text-sm text-slate-500">
              Öğrenciye ait temel kayıt bilgileri.
            </p>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="studentFirstName"
                  className="mb-2 block text-sm font-semibold"
                >
                  Ad *
                </label>
                <input
                  id="studentFirstName"
                  name="studentFirstName"
                  type="text"
                  required
                  placeholder="Örn. Ali Sami"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="studentLastName"
                  className="mb-2 block text-sm font-semibold"
                >
                  Soyad *
                </label>
                <input
                  id="studentLastName"
                  name="studentLastName"
                  type="text"
                  required
                  placeholder="Örn. Yılmaz"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="birthDate"
                  className="mb-2 block text-sm font-semibold"
                >
                  Doğum Tarihi
                </label>
                <input
                  id="birthDate"
                  name="birthDate"
                  type="date"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="course"
                  className="mb-2 block text-sm font-semibold"
                >
                  Kurs *
                </label>
                <select
                  id="course"
                  name="course"
                  required
                  defaultValue=""
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                >
                  <option value="" disabled>
                    Kurs seçiniz
                  </option>
                  <option value="6-7">Kur’an Kursu 6–7 Yaş</option>
                  <option value="8-9">Kur’an Kursu 8–9 Yaş</option>
                  <option value="10-11">Kur’an Kursu 10–11 Yaş</option>
                  <option value="temel-dini-bilgiler">
                    Temel Dini Bilgiler
                  </option>
                </select>
              </div>
            </div>
          </section>

          <div className="my-8 border-t border-slate-200" />

          <section>
            <h2 className="text-xl font-bold">Veli Bilgileri</h2>
            <p className="mt-1 text-sm text-slate-500">
              Aidat ve bilgilendirme için kullanılacak iletişim bilgileri.
            </p>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="parentName"
                  className="mb-2 block text-sm font-semibold"
                >
                  Veli Adı Soyadı *
                </label>
                <input
                  id="parentName"
                  name="parentName"
                  type="text"
                  required
                  placeholder="Örn. Mehmet Yılmaz"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="phone"
                  className="mb-2 block text-sm font-semibold"
                >
                  Telefon Numarası *
                </label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  required
                  placeholder="Örn. 0151 12345678"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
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
                  placeholder="ornek@email.de"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="monthlyFee"
                  className="mb-2 block text-sm font-semibold"
                >
                  Aylık Aidat (€) *
                </label>
                <input
                  id="monthlyFee"
                  name="monthlyFee"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  placeholder="Örn. 40"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>
            </div>
          </section>

          <div className="my-8 border-t border-slate-200" />

          <section>
            <label
              htmlFor="notes"
              className="mb-2 block text-sm font-semibold"
            >
              Notlar
            </label>

            <textarea
              id="notes"
              name="notes"
              rows={4}
              placeholder="Ödeme durumu, özel notlar veya kayıtla ilgili açıklamalar..."
              className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
            />
          </section>

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link
              href="/ogrenciler"
              className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 hover:bg-slate-50"
            >
              İptal
            </Link>

            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700"
            >
              Kaydı Kontrol Et
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}