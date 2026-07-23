import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import { createTeacher } from "./actions";

type NewTeacherPageProps = {
  searchParams: Promise<{
    error?: string;
  }>;
};

export default async function NewTeacherPage({
  searchParams,
}: NewTeacherPageProps) {
  await requireAnyRole("admin");

  const { error } = await searchParams;

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-3xl">
        <PageHeader
          eyebrow="ÖĞRETMEN YÖNETİMİ"
          title="Yeni Öğretmen Ekle"
          description="Öğretmenin iletişim ve görev başlangıç bilgilerini kaydet. Sınıf görevi daha sonra sınıf detayından tanımlanabilir."
          actions={
            <Link
              href="/ogretmenler"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
            >
              Öğretmenlere Dön
            </Link>
          }
        />

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">Öğretmen kaydedilemedi.</p>
            <p className="mt-1 text-sm">{error}</p>
          </div>
        )}

        <SectionCard
          eyebrow="YENİ KAYIT"
          title="Öğretmen Bilgileri"
          description="Ad soyad zorunludur. İletişim, başlangıç tarihi ve not alanları isteğe bağlıdır."
        >
          <form action={createTeacher} className="space-y-6">
            <div>
              <label
                htmlFor="displayName"
                className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
              >
                Öğretmen adı soyadı *
              </label>

              <input
                id="displayName"
                name="displayName"
                type="text"
                required
                minLength={2}
                maxLength={120}
                autoComplete="name"
                placeholder="Örn. Ahmet Yılmaz"
                className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="phone"
                  className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                >
                  Telefon
                </label>

                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  maxLength={50}
                  autoComplete="tel"
                  placeholder="Örn. +49 151 12345678"
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                >
                  E-posta
                </label>

                <input
                  id="email"
                  name="email"
                  type="email"
                  maxLength={254}
                  autoComplete="email"
                  placeholder="Örn. ahmet@example.com"
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="startDate"
                className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
              >
                Göreve başlama tarihi
              </label>

              <input
                id="startDate"
                name="startDate"
                type="date"
                className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <p className="mt-2 text-xs leading-5 text-slate-500">
                Bu alan öğretmenin gerçek görev başlangıcını gösterir ve
                sistemdeki teknik oluşturulma tarihinden bağımsızdır.
              </p>
            </div>

            <div>
              <label
                htmlFor="notes"
                className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
              >
                Notlar
              </label>

              <textarea
                id="notes"
                name="notes"
                rows={5}
                maxLength={2000}
                placeholder="Öğretmenin görevleri veya dikkate alınması gereken bilgiler..."
                className="w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <p className="mt-2 text-xs text-slate-500">
                En fazla 2000 karakter.
              </p>
            </div>

            <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4 text-sm leading-6 text-blue-900">
              <p className="font-bold">Bilgi</p>
              <p className="mt-1">
                Bu işlem öğretmen profilini oluşturur. Öğretmeni bir sınıfa
                bağlamak için sınıf detayındaki “Öğretmen Ata” işlemini kullan.
              </p>
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
              <Link
                href="/ogretmenler"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
              >
                Vazgeç
              </Link>

              <button
                type="submit"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
              >
                Öğretmeni Kaydet
              </button>
            </div>
          </form>
        </SectionCard>
      </div>
    </main>
  );
}