import Link from "next/link";
import { getLocale } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import { createTeacher } from "./actions";
import FormDraftKeeper from "@/components/forms/FormDraftKeeper";

type NewTeacherPageProps = {
  searchParams: Promise<{
    error?: string;
  }>;
};

export default async function NewTeacherPage({
  searchParams,
}: NewTeacherPageProps) {
  await requireAnyRole("admin");

  const locale = await getLocale();
  const isGerman = locale === "de";

  const { error } = await searchParams;

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-3xl">
        <PageHeader
          eyebrow={isGerman ? "LEHRKRÄFTEVERWALTUNG" : "ÖĞRETMEN YÖNETİMİ"}
          title={isGerman ? "Neue Lehrkraft hinzufügen" : "Yeni Öğretmen Ekle"}
          description={isGerman ? "Kontaktdaten und Dienstbeginn der Lehrkraft erfassen. Die Klassenzuweisung kann später in der Klassendetailansicht vorgenommen werden." : "Öğretmenin iletişim ve görev başlangıç bilgilerini kaydet. Sınıf görevi daha sonra sınıf detayından tanımlanabilir."}
          actions={
            <Link
              href="/ogretmenler"
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
            >
              {isGerman ? "Zurück zu Lehrkräften" : "Öğretmenlere Dön"}
            </Link>
          }
        />

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">{isGerman ? "Lehrkraft konnte nicht gespeichert werden." : "Öğretmen kaydedilemedi."}</p>
            <p className="mt-1 text-sm">{error}</p>
          </div>
        )}

        <SectionCard
          eyebrow={isGerman ? "NEUER EINTRAG" : "YENİ KAYIT"}
          title={isGerman ? "Lehrkraftdaten" : "Öğretmen Bilgileri"}
          description={isGerman ? "Vor- und Nachname sind Pflichtfelder. Kontakt, Startdatum und Notizen sind optional." : "Ad soyad zorunludur. İletişim, başlangıç tarihi ve not alanları isteğe bağlıdır."}
        >
          <form action={createTeacher} className="space-y-6">
            <FormDraftKeeper hasError={Boolean(error)} />
            <div>
              <label
                htmlFor="displayName"
                className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
              >
                {isGerman ? "Name der Lehrkraft *" : "Öğretmen adı soyadı *"}
              </label>

              <input
                id="displayName"
                name="displayName"
                type="text"
                required
                minLength={2}
                maxLength={120}
                autoComplete="name"
                placeholder={isGerman ? "z. B. Ahmet Yılmaz" : "Örn. Ahmet Yılmaz"}
                className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="phone"
                  className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                >
                  {isGerman ? "Telefon" : "Telefon"}
                </label>

                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  maxLength={50}
                  autoComplete="tel"
                  placeholder={isGerman ? "z. B. +49 151 12345678" : "Örn. +49 151 12345678"}
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                >
                  {isGerman ? "E-Mail" : "E-posta"}
                </label>

                <input
                  id="email"
                  name="email"
                  type="email"
                  maxLength={254}
                  autoComplete="email"
                  placeholder={isGerman ? "z. B. ahmet@example.com" : "Örn. ahmet@example.com"}
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="startDate"
                className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
              >
                {isGerman ? "Dienstbeginn" : "Göreve başlama tarihi"}
              </label>

              <input
                id="startDate"
                name="startDate"
                type="date"
                className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <p className="mt-2 text-xs leading-5 text-slate-500">
                {isGerman ? "Dieses Feld zeigt den tatsächlichen Dienstbeginn der Lehrkraft und ist vom technischen Erstellungsdatum im System unabhängig." : "Bu alan öğretmenin gerçek görev başlangıcını gösterir ve sistemdeki teknik oluşturulma tarihinden bağımsızdır."}
              </p>
            </div>

            <div>
              <label
                htmlFor="notes"
                className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
              >
                {isGerman ? "Notizen" : "Notlar"}
              </label>

              <textarea
                id="notes"
                name="notes"
                rows={5}
                maxLength={2000}
                placeholder={isGerman ? "Aufgaben der Lehrkraft oder wichtige Hinweise..." : "Öğretmenin görevleri veya dikkate alınması gereken bilgiler..."}
                className="w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <p className="mt-2 text-xs text-slate-500">
                {isGerman ? "Maximal 2000 Zeichen." : "En fazla 2000 karakter."}
              </p>
            </div>

            <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4 text-sm leading-6 text-blue-900">
              <p className="font-bold">{isGerman ? "Hinweis" : "Bilgi"}</p>
              <p className="mt-1">
                {isGerman ? "Dieser Vorgang erstellt das Lehrkraftprofil. Um die Lehrkraft einer Klasse zuzuweisen, verwende die Funktion „Lehrkraft zuweisen“ in den Klassendetails." : "Bu işlem öğretmen profilini oluşturur. Öğretmeni bir sınıfa bağlamak için sınıf detayındaki “Öğretmen Ata” işlemini kullan."}
              </p>
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
              <Link
                href="/ogretmenler"
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
              >
                {isGerman ? "Abbrechen" : "Vazgeç"}
              </Link>

              <button
                type="submit"
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
              >
                {isGerman ? "Lehrkraft speichern" : "Öğretmeni Kaydet"}
              </button>
            </div>
          </form>
        </SectionCard>
      </div>
    </main>
  );
}