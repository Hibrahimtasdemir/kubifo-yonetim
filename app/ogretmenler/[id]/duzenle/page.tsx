import Link from "next/link";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";
import { updateTeacher } from "./actions";
import FormDraftKeeper from "@/components/forms/FormDraftKeeper";

type EditTeacherPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

type Teacher = {
  id: string;
  display_name: string;
  phone: string | null;
  email: string | null;
  start_date: string | null;
  notes: string | null;
  is_active: boolean;
};

export default async function EditTeacherPage({
  params,
  searchParams,
}: EditTeacherPageProps) {
  await requireAnyRole("admin");

  const locale = await getLocale();
  const isGerman = locale === "de";

  const { id } = await params;
  const { error: formError } = await searchParams;

  const { data, error } = await supabaseAdmin
    .from("teachers")
    .select(
      "id, display_name, phone, email, start_date, notes, is_active"
    )
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("[Düzenlenecek öğretmen alınamadı]", error);
  }

  if (error || !data) {
    notFound();
  }

  const teacher = data as Teacher;

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-3xl">
        <PageHeader
          eyebrow={isGerman ? "LEHRKRÄFTEVERWALTUNG" : "ÖĞRETMEN YÖNETİMİ"}
          title={isGerman ? "Lehrkraftdaten bearbeiten" : "Öğretmen Bilgilerini Düzenle"}
          description={isGerman ? `Kontaktdaten, Startdatum und Notizen für ${teacher.display_name} aktualisieren.` : `${teacher.display_name} için iletişim, başlangıç tarihi ve not bilgilerini güncelle.`}
          actions={
            <Link
              href="/ogretmenler"
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
            >
              {isGerman ? "Zurück zu Lehrkräften" : "Öğretmenlere Dön"}
            </Link>
          }
        />

        {formError && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">{isGerman ? "Änderungen konnten nicht gespeichert werden." : "Değişiklikler kaydedilemedi."}</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        <SectionCard
          className="mb-6"
          eyebrow={isGerman ? "AKTUELLER STATUS" : "MEVCUT DURUM"}
          title={teacher.display_name}
          description={isGerman ? "Der Aktivstatus wird hier nicht geändert. Deaktivierung und Reaktivierung erfolgen über separate Aktionen in der Lehrkräfteliste." : "Aktiflik durumu bu ekrandan değiştirilmez. Pasife alma ve yeniden aktifleştirme işlemleri öğretmen listesindeki ayrı kontrollerden yapılır."}
          actions={
            <StatusPill tone={teacher.is_active ? "success" : "warning"}>
              {teacher.is_active ? (isGerman ? "Aktiv" : "Aktif") : (isGerman ? "Inaktiv" : "Pasif")}
            </StatusPill>
          }
        >
          <p className="text-sm leading-6 text-slate-600">
            {isGerman ? "Eine Änderung des Namens aktualisiert auch den angezeigten Namen in Klassenzuweisungen, Lehrkräftelisten und gegebenenfalls im verknüpften Benutzerkonto." : "Öğretmenin adını değiştirmek sınıf görevlerinde, öğretmen listelerinde ve varsa bağlı kullanıcı hesabında görünen adı da günceller."}
          </p>
        </SectionCard>

        <SectionCard
          eyebrow={isGerman ? "PROFILDATEN" : "PROFİL BİLGİLERİ"}
          title={isGerman ? "Lehrkraft bearbeiten" : "Öğretmeni Düzenle"}
          description={isGerman ? "Name ist erforderlich. Die übrigen Felder sind optional." : "Ad soyad zorunludur. Diğer alanlar isteğe bağlıdır."}
        >
          <form action={updateTeacher} className="space-y-6">
            <FormDraftKeeper hasError={Boolean(formError)} />
            <input type="hidden" name="teacherId" value={teacher.id} />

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
                defaultValue={teacher.display_name}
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
                  defaultValue={teacher.phone ?? ""}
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
                  defaultValue={teacher.email ?? ""}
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
                defaultValue={teacher.start_date ?? ""}
                className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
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
                rows={6}
                maxLength={2000}
                defaultValue={teacher.notes ?? ""}
                placeholder={isGerman ? "Aufgaben der Lehrkraft oder wichtige Hinweise..." : "Öğretmenin görevleri veya dikkate alınması gereken bilgiler..."}
                className="w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <p className="mt-2 text-xs text-slate-500">
                {isGerman ? "Maximal 2000 Zeichen." : "En fazla 2000 karakter."}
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
                {isGerman ? "Änderungen speichern" : "Değişiklikleri Kaydet"}
              </button>
            </div>
          </form>
        </SectionCard>
      </div>
    </main>
  );
}