import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import { assignTeacherToClass } from "./actions";

type ClassRoom = {
  id: string;
  name: string;
  academic_year: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
};

type Teacher = {
  id: string;
  display_name: string;
};

type Assignment = {
  id: string;
  teacher_id: string;
  assignment_role: "responsible_tdb" | "quran_teacher";
  teachers: {
    display_name: string;
  } | null;
};

type AssignTeacherPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

function roleLabel(role: Assignment["assignment_role"]) {
  if (role === "responsible_tdb") {
    return "Sorumlu / Temel Dini Bilgiler";
  }

  return "Kur’an Öğretmeni";
}

export default async function AssignTeacherPage({
  params,
  searchParams,
}: AssignTeacherPageProps) {
  await requireAnyRole("admin");

  const { id } = await params;
  const { error } = await searchParams;

  const [classResponse, teachersResponse, assignmentsResponse] =
    await Promise.all([
      supabaseAdmin
        .from("classes")
        .select("id, name, academic_year, meeting_day, start_time, end_time")
        .eq("id", id)
        .eq("is_active", true)
        .maybeSingle(),

      supabaseAdmin
        .from("teachers")
        .select("id, display_name")
        .eq("is_active", true)
        .order("display_name"),

      supabaseAdmin
        .from("class_teacher_assignments")
        .select("id, teacher_id, assignment_role, teachers(display_name)")
        .eq("class_id", id)
        .eq("is_active", true),
    ]);

  if (classResponse.error || !classResponse.data) {
    notFound();
  }

  const classRoom = classResponse.data as ClassRoom;
  const teachers = (teachersResponse.data ?? []) as Teacher[];
  const assignments =
    (assignmentsResponse.data ?? []) as unknown as Assignment[];

  const databaseError =
    teachersResponse.error || assignmentsResponse.error;

  if (databaseError) {
    console.error("[Öğretmen atama sayfası hatası]", {
      teachersError: teachersResponse.error,
      assignmentsError: assignmentsResponse.error,
    });
  }

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-4xl">
        <PageHeader
          eyebrow="SINIF YÖNETİMİ"
          title="Öğretmen Ata"
          description={`${classRoom.name} sınıfına öğretmen görevi tanımla.`}
          actions={
            <Link
              href={`/siniflar/${classRoom.id}`}
              className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
            >
              Sınıf Detayına Dön
            </Link>
          }
        />

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Öğretmen atanamadı.</p>
            <p className="mt-1 text-sm">{error}</p>
          </div>
        )}

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Veriler alınamadı.</p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-6 lg:grid-cols-2">
          <SectionCard eyebrow="SINIF" title={classRoom.name}>
            <div className="space-y-4">
              <div>
                <p className="text-sm text-slate-500">Akademik yıl</p>
                <p className="mt-1 font-bold">{classRoom.academic_year}</p>
              </div>

              <div>
                <p className="text-sm text-slate-500">Ders zamanı</p>
                <p className="mt-1 font-bold">
                  {classRoom.meeting_day} {classRoom.start_time.slice(0, 5)}–
                  {classRoom.end_time.slice(0, 5)}
                </p>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            eyebrow="MEVCUT GÖREVLER"
            title="Atanmış Öğretmenler"
          >
            {assignments.length > 0 ? (
              <div className="space-y-3">
                {assignments.map((assignment) => (
                  <div
                    key={assignment.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-4"
                  >
                    <p className="font-bold text-slate-900">
                      {assignment.teachers?.display_name ??
                        "Öğretmen bilgisi yok"}
                    </p>

                    <p className="mt-1 text-sm font-semibold text-violet-700">
                      {roleLabel(assignment.assignment_role)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="Henüz görev yok"
                description="Bu sınıfa henüz aktif öğretmen görevi tanımlanmamış."
              />
            )}
          </SectionCard>
        </section>

        <SectionCard
          eyebrow="YENİ GÖREV"
          title="Öğretmen Görevi Tanımla"
          description="Bir öğretmeni bu sınıfa Temel Dini Bilgiler sorumlusu veya Kur’an öğretmeni olarak ata."
        >
          {teachers.length > 0 ? (
            <form action={assignTeacherToClass} className="space-y-6">
              <input type="hidden" name="classId" value={classRoom.id} />

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="teacherId"
                    className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                  >
                    Öğretmen
                  </label>

                  <select
                    id="teacherId"
                    name="teacherId"
                    required
                    defaultValue=""
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                  >
                    <option value="" disabled>
                      Öğretmen seç
                    </option>

                    {teachers.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.display_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="assignmentRole"
                    className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                  >
                    Görev
                  </label>

                  <select
                    id="assignmentRole"
                    name="assignmentRole"
                    required
                    defaultValue="responsible_tdb"
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                  >
                    <option value="responsible_tdb">
                      Sorumlu / Temel Dini Bilgiler
                    </option>
                    <option value="quran_teacher">Kur’an Öğretmeni</option>
                  </select>
                </div>
              </div>

              <div className="rounded-2xl border border-violet-100 bg-violet-50 p-4 text-sm leading-6 text-violet-900">
                <p className="font-bold">Bilgi</p>
                <p className="mt-1">
                  Aynı öğretmen aynı sınıfa aynı görevle ikinci kez atanamaz.
                  Ancak bir öğretmene aynı sınıfta farklı görev tanımlanabilir.
                </p>
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
                <Link
                  href={`/siniflar/${classRoom.id}`}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
                >
                  Vazgeç
                </Link>

                <button
                  type="submit"
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-violet-600 px-6 text-sm font-bold text-white transition hover:bg-violet-700"
                >
                  Öğretmeni Ata
                </button>
              </div>
            </form>
          ) : (
            <EmptyState
              title="Aktif öğretmen yok"
              description="Önce öğretmenler sayfasından aktif bir öğretmen oluşturmalısın."
              action={
                <Link
                  href="/ogretmenler/yeni"
                  className="inline-flex rounded-xl bg-emerald-600 px-5 py-3 font-bold text-white transition hover:bg-emerald-700"
                >
                  + Yeni Öğretmen Ekle
                </Link>
              }
            />
          )}
        </SectionCard>
      </div>
    </main>
  );
}