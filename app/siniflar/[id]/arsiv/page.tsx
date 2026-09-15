import Link from "next/link";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import { archiveClassRoom } from "./actions";

type ClassRoom = {
  id: string;
  name: string;
  academic_year: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
  is_active: boolean;
};

type OtherClass = {
  id: string;
  name: string;
  academic_year: string;
};

type ArchiveClassPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

export default async function ArchiveClassPage({
  params,
  searchParams,
}: ArchiveClassPageProps) {
  await requireAnyRole("admin");

  const locale = await getLocale();
  const isGerman = locale === "de";

  const { id } = await params;
  const { error } = await searchParams;

  const [
    classResponse,
    enrollmentsResponse,
    assignmentsResponse,
    otherClassesResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("classes")
      .select(
        "id, name, academic_year, meeting_day, start_time, end_time, is_active"
      )
      .eq("id", id)
      .maybeSingle(),

    supabaseAdmin
      .from("enrollments")
      .select("id")
      .eq("class_id", id)
      .eq("is_active", true),

    supabaseAdmin
      .from("class_teacher_assignments")
      .select("id")
      .eq("class_id", id)
      .eq("is_active", true),

    supabaseAdmin
      .from("classes")
      .select("id, name, academic_year")
      .eq("is_active", true)
      .neq("id", id)
      .order("name"),
  ]);

  if (
    classResponse.error ||
    !classResponse.data ||
    !classResponse.data.is_active
  ) {
    notFound();
  }

  const classRoom = classResponse.data as ClassRoom;

  const databaseError =
    enrollmentsResponse.error ||
    assignmentsResponse.error ||
    otherClassesResponse.error;

  if (databaseError) {
    console.error("[Sınıf arşivleme sayfası veri hatası]", {
      enrollmentsError: enrollmentsResponse.error,
      assignmentsError: assignmentsResponse.error,
      otherClassesError: otherClassesResponse.error,
    });
  }

  const studentCount = enrollmentsResponse.data?.length ?? 0;
  const teacherAssignmentCount =
    assignmentsResponse.data?.length ?? 0;

  const otherClasses =
    (otherClassesResponse.data ?? []) as OtherClass[];

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-4xl">
        <PageHeader
          eyebrow={isGerman ? "KLASSENVERWALTUNG" : "SINIF YÖNETİMİ"}
          title={isGerman ? "Klasse archivieren" : "Sınıfı Arşive Al"}
          description={isGerman ? `Klasse ${classRoom.name} aus dem aktiven Programm entfernen.` : `${classRoom.name} sınıfını aktif programdan kaldır.`}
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
            <p className="font-bold">
              {isGerman ? "Klasse konnte nicht archiviert werden." : "Sınıf arşive alınamadı."}
            </p>

            <p className="mt-1 text-sm">{error}</p>
          </div>
        )}

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            {isGerman ? "Verknüpfte Schüler- oder Lehrkrafteinträge konnten nicht geladen werden." : "Bağlı öğrenci veya öğretmen kayıtları alınamadı."}
          </div>
        )}

        <SectionCard
          eyebrow={isGerman ? "ARCHIVIERUNGSPRÜFUNG" : "ARŞİVLEME KONTROLÜ"}
          title={classRoom.name}
          description={`${classRoom.academic_year} · ${
            classRoom.meeting_day
          } ${classRoom.start_time.slice(0, 5)}–${classRoom.end_time.slice(
            0,
            5
          )}`}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl bg-blue-50 p-5">
              <p className="text-sm font-bold text-blue-700">
                {isGerman ? "Aktive Schüler" : "Aktif öğrenci"}
              </p>

              <p className="mt-2 text-3xl font-black text-blue-950">
                {studentCount}
              </p>
            </div>

            <div className="rounded-2xl bg-emerald-50 p-5">
              <p className="text-sm font-bold text-emerald-700">
                {isGerman ? "Aktive Lehrkraftzuweisungen" : "Aktif öğretmen ataması"}
              </p>

              <p className="mt-2 text-3xl font-black text-emerald-950">
                {teacherAssignmentCount}
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
            <p className="font-black">
              {isGerman ? "Was passiert bei diesem Vorgang?" : "Bu işlem ne yapacak?"}
            </p>

            <p className="mt-2 text-sm leading-6">
              {isGerman ? "Die Klasse wird aus der aktiven Klassenliste entfernt. Aktive Lehrkraftzuweisungen werden beendet. Schüler werden entsprechend der Auswahl unten in eine andere Klasse übertragen oder keiner Klasse zugeordnet." : "Sınıf aktif sınıflar listesinden kaldırılacak. Aktif öğretmen atamaları kapatılacak. Öğrenciler aşağıdaki seçimine göre başka bir sınıfa aktarılacak veya sınıfsız bırakılacak."}
            </p>
          </div>

          <form action={archiveClassRoom} className="mt-7 space-y-6">
            <input
              type="hidden"
              name="classId"
              value={classRoom.id}
            />

            <div>
              <label
                htmlFor="transferMode"
                className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
              >
                {isGerman ? "Was soll mit den Schülern geschehen?" : "Öğrenciler ne olacak?"}
              </label>

              <select
                id="transferMode"
                name="transferMode"
                required
                defaultValue="unassign"
                className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
              >
                <option value="unassign">
                  {isGerman ? "Schüler keiner Klasse zuordnen" : "Öğrencileri sınıfsız bırak"}
                </option>

                <option
                  value="transfer"
                  disabled={otherClasses.length === 0}
                >
                  {isGerman ? "Schüler in eine andere Klasse übertragen" : "Öğrencileri başka sınıfa aktar"}
                </option>
              </select>
            </div>

            <div>
              <label
                htmlFor="targetClassId"
                className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
              >
                {isGerman ? "Zielklasse" : "Hedef sınıf"}
              </label>

              <select
                id="targetClassId"
                name="targetClassId"
                defaultValue=""
                disabled={otherClasses.length === 0}
                className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition disabled:bg-slate-100 disabled:text-slate-400 focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
              >
                <option value="">
                  {isGerman ? "Keine Zielklasse ausgewählt" : "Hedef sınıf seçilmedi"}
                </option>

                {otherClasses.map((otherClass) => (
                  <option
                    key={otherClass.id}
                    value={otherClass.id}
                  >
                    {otherClass.name} · {otherClass.academic_year}
                  </option>
                ))}
              </select>

              <p className="mt-2 text-sm text-slate-500">
                {isGerman ? "Bei Auswahl „In eine andere Klasse übertragen“ muss eine Zielklasse gewählt werden." : "“Başka sınıfa aktar” seçeneğini kullanırsan hedef sınıf seçmek zorunludur."}
              </p>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  name="confirmArchive"
                  className="mt-1 h-4 w-4 accent-amber-600"
                />

                <span>
                  <span className="font-black text-amber-950">
                    {isGerman ? "Ich bestätige, dass ich diese Klasse archivieren möchte." : "Bu sınıfı arşive almak istediğimi onaylıyorum."}
                  </span>

                  <span className="mt-1 block text-sm leading-6 text-amber-800">
                    {isGerman ? "Die Klasse wird aus den aktiven Listen entfernt und Lehrkraftzuweisungen werden deaktiviert." : "Sınıf aktif listelerden kaldırılacak ve öğretmen atamaları pasife alınacak."}
                  </span>
                </span>
              </label>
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
                className="inline-flex h-12 items-center justify-center rounded-xl bg-amber-600 px-6 text-sm font-bold text-white transition hover:bg-amber-700"
              >
                {isGerman ? "Klasse archivieren" : "Sınıfı Arşive Al"}
              </button>
            </div>
          </form>
        </SectionCard>
      </div>
    </main>
  );
}