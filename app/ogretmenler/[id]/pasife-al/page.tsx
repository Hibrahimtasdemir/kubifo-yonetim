import Link from "next/link";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { deactivateTeacher } from "../../actions";

type DeactivateTeacherPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

function getToday() {
  return new Date().toISOString().slice(0, 10);
}

export default async function DeactivateTeacherPage({
  params,
  searchParams,
}: DeactivateTeacherPageProps) {
  await requireAnyRole("admin");

  const locale = await getLocale();
  const isGerman = locale === "de";

  const { id } = await params;
  const { error: formError } = await searchParams;

  const { data: teacher, error } = await supabaseAdmin
    .from("teachers")
    .select("id, display_name, is_active")
    .eq("id", id)
    .maybeSingle();

  if (error || !teacher) {
    notFound();
  }

  if (!teacher.is_active) {
    return (
      <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
        <div className="mx-auto max-w-2xl rounded-3xl bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-bold">
            {isGerman ? "Die Lehrkraft ist bereits inaktiv." : "Öğretmen zaten pasif durumda."}
          </h1>

          <Link
            href="/ogretmenler"
            className="mt-6 inline-block rounded-xl bg-slate-800 px-5 py-3 font-bold text-white"
          >
            {isGerman ? "Zurück zur Lehrkräfteliste" : "Öğretmen listesine dön"}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-2xl">
        <header className="rounded-3xl bg-white p-6 shadow-sm">
          <Link
            href="/ogretmenler"
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            {isGerman ? "← Zurück zur Lehrkräfteliste" : "← Öğretmen listesine dön"}
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-red-600">
            {isGerman ? "LEHRKRAFT ARCHIVIEREN" : "ÖĞRETMEN ARŞİVLEME"}
          </p>

          <h1 className="mt-2 text-3xl font-bold">
            {isGerman ? "Lehrkraft deaktivieren" : "Öğretmeni Pasife Al"}
          </h1>

          <p className="mt-2 text-slate-500">
            <span className="font-bold">{teacher.display_name}</span>{" "}{isGerman ? "wird aus der aktiven Lehrkräfteliste entfernt. Frühere Aufgaben und Einträge werden nicht gelöscht." : "aktif öğretmen listesinden çıkarılır. Geçmiş görevleri ve kayıtları silinmez."}
          </p>
        </header>

        {formError && (
          <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">{isGerman ? "Vorgang konnte nicht abgeschlossen werden." : "İşlem tamamlanamadı."}</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        <form
          action={deactivateTeacher}
          className="mt-6 rounded-3xl bg-white p-6 shadow-sm"
        >
          <input type="hidden" name="teacherId" value={teacher.id} />

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-900">
            {isGerman ? "Aktive Klassenzuweisungen werden beendet. Falls ein Benutzerkonto mit der Lehrkraft verknüpft ist, wird auch dessen Systemzugang deaktiviert." : "Aktif sınıf görevleri kapatılır. Öğretmene bağlı kullanıcı hesabı varsa sisteme erişimi de devre dışı bırakılır."}
          </div>

          <div className="mt-6">
            <label
              htmlFor="inactiveDate"
              className="mb-2 block text-sm font-bold"
            >
              {isGerman ? "Austrittsdatum *" : "Ayrılma Tarihi *"}
            </label>

            <input
              id="inactiveDate"
              name="inactiveDate"
              type="date"
              required
              defaultValue={getToday()}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
            />
          </div>

          <div className="mt-5">
            <label htmlFor="reason" className="mb-2 block text-sm font-bold">
              {isGerman ? "Grund der Deaktivierung *" : "Pasife Alma Nedeni *"}
            </label>

            <textarea
              id="reason"
              name="reason"
              required
              rows={4}
              placeholder={isGerman ? "z. B. Aufgabe beendet, Umzug oder vorübergehende Pause." : "Örn. Görevden ayrıldı, şehir değiştirdi, geçici ara verdi."}
              className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
            />
          </div>

          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
            <Link
              href="/ogretmenler"
              className="rounded-xl border border-slate-200 px-5 py-3 text-center font-bold text-slate-700 hover:bg-slate-50"
            >
              {isGerman ? "Abbrechen" : "Vazgeç"}
            </Link>

            <button
              type="submit"
              className="rounded-xl bg-red-600 px-5 py-3 font-bold text-white hover:bg-red-700"
            >
              {isGerman ? "Lehrkraft deaktivieren" : "Öğretmeni Pasife Al"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}