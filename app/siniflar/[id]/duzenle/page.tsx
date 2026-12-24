import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import TimeField24h from "@/components/ui/TimeField24h";
import { updateClassRoom } from "./actions";
import FormDraftKeeper from "@/components/forms/FormDraftKeeper";

type ClassRoom = {
  id: string;
  name: string;
  academic_year: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
  room: string | null;
  notes: string | null;
  is_active: boolean;
};

type EditClassPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

export default async function EditClassPage({
  params,
  searchParams,
}: EditClassPageProps) {
  const tAudit4 = await getTranslations("FinalI18nAudit4");
  await requireAnyRole("admin");

  const locale = await getLocale();
  const isGerman = locale === "de";
  const weekdaysValue = "Hafta içi";

  const { id } = await params;
  const { error } = await searchParams;

  const { data, error: classError } = await supabaseAdmin
    .from("classes")
    .select(
      "id, name, academic_year, meeting_day, start_time, end_time, room, notes, is_active"
    )
    .eq("id", id)
    .maybeSingle();

  if (classError || !data || !data.is_active) {
    notFound();
  }

  const classRoom = data as ClassRoom;

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-4xl">
        <PageHeader
          eyebrow={isGerman ? "KLASSENVERWALTUNG" : "SINIF YÖNETİMİ"}
          title={isGerman ? "Klasse bearbeiten" : "Sınıfı Düzenle"}
          description={isGerman ? `Programm und Grunddaten der Klasse ${classRoom.name} aktualisieren.` : `${classRoom.name} sınıfının program ve temel bilgilerini güncelle.`}
          actions={
            <Link
              href={`/siniflar/${classRoom.id}`}
              className="inline-flex h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
            >
              {isGerman ? "Zurück zu Klassendetails" : "Sınıf Detayına Dön"}
            </Link>
          }
        />

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">{isGerman ? "Klasse konnte nicht aktualisiert werden." : "Sınıf güncellenemedi."}</p>
            <p className="mt-1 text-sm">{error}</p>
          </div>
        )}

        <SectionCard
          eyebrow={isGerman ? "EINTRAG BEARBEITEN" : "KAYIT DÜZENLEME"}
          title={isGerman ? "Klassendaten" : "Sınıf Bilgileri"}
          description={isGerman ? "Klassenname, Schuljahr, Unterrichtszeit, Raum und Notizen bearbeiten." : "Sınıf adı, akademik yıl, ders zamanı, derslik ve not bilgilerini değiştirebilirsin."}
        >
          <form action={updateClassRoom} className="space-y-6">
            <FormDraftKeeper hasError={Boolean(error)} />
            <input
              type="hidden"
              name="classId"
              value={classRoom.id}
            />

            <div className="grid gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label
                  htmlFor="name"
                  className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                >
                  {isGerman ? "Klassenname" : "Sınıf adı"}
                </label>

                <input
                  id="name"
                  name="name"
                  type="text"
                  required
                  defaultValue={classRoom.name}
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                />
              </div>

              <div>
                <label
                  htmlFor="academicYear"
                  className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                >
                  {isGerman ? "Schuljahr" : "Akademik yıl"}
                </label>

                <input
                  id="academicYear"
                  name="academicYear"
                  type="text"
                  required
                  defaultValue={classRoom.academic_year}
                  placeholder={isGerman ? "z. B. 2026/2027" : "Örn. 2026/2027"}
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                />
              </div>

              <div>
                <label
                  htmlFor="meetingDay"
                  className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                >
                  {isGerman ? "Unterrichtstag" : "Ders günü"}
                </label>

                <select
                  id="meetingDay"
                  name="meetingDay"
                  defaultValue={classRoom.meeting_day}
                  required
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                >
                  <option value="Cumartesi">{isGerman ? "Samstag" : "Cumartesi"}</option>
                  <option value="Pazar">{isGerman ? "Sonntag" : "Pazar"}</option>
                  <option value="Cuma">{isGerman ? "Freitag" : "Cuma"}</option>
                  <option value={weekdaysValue}>{tAudit4("classEdit.weekdays")}</option>
                </select>
              </div>

              <TimeField24h
                id="startTime"
                name="startTime"
                label={isGerman ? "Startzeit" : "Başlangıç saati"}
                defaultValue={classRoom.start_time}
                required
                labelClassName="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                controlClassName="flex h-12 w-full items-center rounded-xl border border-slate-200 bg-white px-4 transition focus-within:border-violet-500 focus-within:ring-2 focus-within:ring-violet-100"
              />

              <TimeField24h
                id="endTime"
                name="endTime"
                label={isGerman ? "Endzeit" : "Bitiş saati"}
                defaultValue={classRoom.end_time}
                required
                labelClassName="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                controlClassName="flex h-12 w-full items-center rounded-xl border border-slate-200 bg-white px-4 transition focus-within:border-violet-500 focus-within:ring-2 focus-within:ring-violet-100"
              />

              <div className="md:col-span-2">
                <label
                  htmlFor="room"
                  className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                >
                  {isGerman ? "Unterrichtsraum" : "Derslik"}
                </label>

                <input
                  id="room"
                  name="room"
                  type="text"
                  defaultValue={classRoom.room ?? ""}
                  placeholder={isGerman ? "z. B. Raum 1" : "Örn. Derslik 1"}
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="notes"
                  className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                >
                  {isGerman ? "Notiz" : "Not"}
                </label>

                <textarea
                  id="notes"
                  name="notes"
                  rows={4}
                  defaultValue={classRoom.notes ?? ""}
                  placeholder={isGerman ? "Optionale zusätzliche Informationen zu dieser Klasse." : "Bu sınıfla ilgili ek bilgi varsa yazabilirsin."}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4 text-sm leading-6 text-blue-900">
              <p className="font-bold">{isGerman ? "Hinweis" : "Bilgi"}</p>

              <p className="mt-1">
                {isGerman ? "Dieses Formular ändert weder Lehrkraftzuweisungen noch zugeordnete Schüler. Es werden nur die Grunddaten der Klasse aktualisiert." : "Bu form öğretmen atamalarını ve sınıfa kayıtlı öğrencileri değiştirmez. Yalnızca sınıfın temel bilgileri güncellenir."}
              </p>
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
              <Link
                href={`/siniflar/${classRoom.id}`}
                className="inline-flex h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
              >
                {isGerman ? "Abbrechen" : "Vazgeç"}
              </Link>

              <button
                type="submit"
                className="inline-flex h-12 items-center justify-center rounded-xl bg-blue-600 px-6 text-sm font-bold text-white transition hover:bg-blue-700"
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