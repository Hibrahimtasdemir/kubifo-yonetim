import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import EmptyState from "@/components/ui/EmptyState";
import { updateStudentClassCourse } from "./actions";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
};

type Course = {
  id: string;
  name: string;
};

type ClassRoom = {
  id: string;
  name: string;
  academic_year: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
};

type ActiveEnrollment = {
  id: string;
  course_id: string;
  class_id: string;
  monthly_fee: number;
  start_date: string;
  end_date: string | null;
  is_active: boolean;
  courses: {
    name: string;
  } | null;
  classes: {
    name: string;
    academic_year: string;
    meeting_day: string;
    start_time: string;
    end_time: string;
  } | null;
};

type StudentClassCoursePageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

function formatEuro(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

function formatDate(date: string | null) {
  if (!date) {
    return "Belirtilmemiş";
  }

  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00`));
}

function getTodayDate() {
  return new Date().toISOString().slice(0, 10);
}

export default async function StudentClassCoursePage({
  params,
  searchParams,
}: StudentClassCoursePageProps) {
  await requireAnyRole("admin");

  const { id } = await params;
  const { error } = await searchParams;

  const [
    studentResponse,
    enrollmentResponse,
    coursesResponse,
    classesResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name, is_active")
      .eq("id", id)
      .maybeSingle(),

    supabaseAdmin
      .from("enrollments")
      .select(
        "id, course_id, class_id, monthly_fee, start_date, end_date, is_active, courses(name), classes(name, academic_year, meeting_day, start_time, end_time)"
      )
      .eq("student_id", id)
      .eq("is_active", true)
      .order("start_date", { ascending: false })
      .limit(1)
      .maybeSingle(),

    supabaseAdmin.from("courses").select("id, name").order("name"),

    supabaseAdmin
      .from("classes")
      .select("id, name, academic_year, meeting_day, start_time, end_time")
      .eq("is_active", true)
      .order("name"),
  ]);

  if (studentResponse.error || !studentResponse.data) {
    notFound();
  }

  const student = studentResponse.data as Student;
  const enrollment =
    enrollmentResponse.data as unknown as ActiveEnrollment | null;
  const courses = (coursesResponse.data ?? []) as Course[];
  const classes = (classesResponse.data ?? []) as ClassRoom[];

  const databaseError =
    enrollmentResponse.error || coursesResponse.error || classesResponse.error;

  if (databaseError) {
    console.error("[Öğrenci sınıf/kurs sayfası hatası]", {
      enrollmentError: enrollmentResponse.error,
      coursesError: coursesResponse.error,
      classesError: classesResponse.error,
    });
  }

  const studentFullName = `${student.first_name} ${student.last_name}`.trim();

  const defaultMonthlyFee = enrollment
    ? String(Number(enrollment.monthly_fee))
    : "";

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          eyebrow="ÖĞRENCİ KAYDI"
          title="Sınıf / Kurs Yönetimi"
          description={`${studentFullName} için aktif sınıf, kurs ve aylık aidat bilgisini yönet.`}
          actions={
            <Link
              href={`/ogrenciler/${student.id}`}
              className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
            >
              Öğrenci Detayına Dön
            </Link>
          }
        />

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Sınıf / kurs kaydı güncellenemedi.</p>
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

        <section className="mb-8 grid gap-5 md:grid-cols-3">
          <StatCard
            title="ÖĞRENCİ"
            value={studentFullName}
            description={student.is_active ? "Aktif öğrenci" : "Pasif öğrenci"}
            tone={student.is_active ? "brand" : "slate"}
          />

          <StatCard
            title="MEVCUT KURS"
            value={enrollment?.courses?.name ?? "Yok"}
            description={
              enrollment
                ? `Başlangıç: ${formatDate(enrollment.start_date)}`
                : "Aktif kurs kaydı bulunmuyor"
            }
            tone={enrollment ? "blue" : "amber"}
          />

          <StatCard
            title="AYLIK AİDAT"
            value={enrollment ? formatEuro(Number(enrollment.monthly_fee)) : "—"}
            description="Aktif sınıf/kurs kaydındaki aidat"
            tone={enrollment ? "emerald" : "slate"}
          />
        </section>

        {!student.is_active ? (
          <SectionCard
            eyebrow="PASİF ÖĞRENCİ"
            title="Sınıf / kurs kaydı değiştirilemez"
            description="Pasif öğrencilerin sınıf ve kurs kaydı güncellenemez. Önce öğrenci detayından yeniden aktifleştirme yapmalısın."
          >
            <EmptyState
              title="Öğrenci pasif durumda"
              description="Yeniden aktifleştirildikten sonra sınıf/kurs yönetimi yapılabilir."
              action={
                <Link
                  href={`/ogrenciler/${student.id}`}
                  className="inline-flex rounded-xl bg-slate-800 px-5 py-3 font-bold text-white transition hover:bg-slate-900"
                >
                  Öğrenci Detayına Git
                </Link>
              }
            />
          </SectionCard>
        ) : (
          <>
            <SectionCard
              className="mb-8"
              eyebrow="MEVCUT KAYIT"
              title="Aktif Sınıf / Kurs Bilgisi"
              description="Yeni kayıt oluşturulduğunda mevcut aktif kayıt kapatılır ve geçmişte korunur."
            >
              {enrollment ? (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs font-black tracking-widest text-slate-500">
                      KURS
                    </p>
                    <p className="mt-2 font-bold">
                      {enrollment.courses?.name ?? "Kurs bilgisi yok"}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs font-black tracking-widest text-slate-500">
                      SINIF
                    </p>
                    <p className="mt-2 font-bold">
                      {enrollment.classes?.name ?? "Sınıf bilgisi yok"}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs font-black tracking-widest text-slate-500">
                      PROGRAM
                    </p>
                    <p className="mt-2 font-bold">
                      {enrollment.classes
                        ? `${enrollment.classes.meeting_day} ${enrollment.classes.start_time.slice(
                            0,
                            5
                          )}–${enrollment.classes.end_time.slice(0, 5)}`
                        : "Belirtilmemiş"}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs font-black tracking-widest text-slate-500">
                      BAŞLANGIÇ
                    </p>
                    <p className="mt-2 font-bold">
                      {formatDate(enrollment.start_date)}
                    </p>
                  </div>
                </div>
              ) : (
                <EmptyState
                  title="Aktif sınıf/kurs kaydı yok"
                  description="Aşağıdaki formdan bu öğrenci için yeni bir sınıf/kurs kaydı oluşturabilirsin."
                />
              )}
            </SectionCard>

            <SectionCard
              eyebrow="YENİ KAYIT"
              title="Sınıf / Kurs Kaydını Güncelle"
              description="Kaydettiğinde mevcut aktif kayıt kapatılır ve yeni aktif kayıt oluşturulur."
            >
              {courses.length > 0 && classes.length > 0 ? (
                <form action={updateStudentClassCourse} className="space-y-6">
                  <input type="hidden" name="studentId" value={student.id} />

                  <div className="grid gap-5 md:grid-cols-2">
                    <div>
                      <label
                        htmlFor="courseId"
                        className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                      >
                        Kurs
                      </label>

                      <select
                        id="courseId"
                        name="courseId"
                        required
                        defaultValue={enrollment?.course_id ?? ""}
                        className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      >
                        <option value="" disabled>
                          Kurs seç
                        </option>

                        {courses.map((course) => (
                          <option key={course.id} value={course.id}>
                            {course.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="classId"
                        className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                      >
                        Sınıf
                      </label>

                      <select
                        id="classId"
                        name="classId"
                        required
                        defaultValue={enrollment?.class_id ?? ""}
                        className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      >
                        <option value="" disabled>
                          Sınıf seç
                        </option>

                        {classes.map((classRoom) => (
                          <option key={classRoom.id} value={classRoom.id}>
                            {classRoom.name} · {classRoom.meeting_day}{" "}
                            {classRoom.start_time.slice(0, 5)}–
                            {classRoom.end_time.slice(0, 5)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="monthlyFee"
                        className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                      >
                        Aylık aidat
                      </label>

                      <input
                        id="monthlyFee"
                        name="monthlyFee"
                        type="number"
                        min="0"
                        step="0.01"
                        required
                        defaultValue={defaultMonthlyFee}
                        placeholder="Örn. 30"
                        className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="enrollmentStartDate"
                        className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                      >
                        Yeni kayıt başlangıç tarihi
                      </label>

                      <input
                        id="enrollmentStartDate"
                        name="enrollmentStartDate"
                        type="date"
                        required
                        defaultValue={getTodayDate()}
                        className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      />
                    </div>
                  </div>

                  <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4 text-sm leading-6 text-blue-900">
                    <p className="font-bold">Bilgi</p>
                    <p className="mt-1">
                      Bu işlem öğrencinin ad, soyad veya veli bilgilerini
                      değiştirmez. Sadece aktif sınıf/kurs ve aidat kaydını
                      yeniler.
                    </p>
                  </div>

                  <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
                    <Link
                      href={`/ogrenciler/${student.id}`}
                      className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
                    >
                      Vazgeç
                    </Link>

                    <button
                      type="submit"
                      className="inline-flex h-11 items-center justify-center rounded-xl bg-blue-600 px-6 text-sm font-black text-white transition hover:bg-blue-700"
                    >
                      Sınıf / Kurs Kaydını Güncelle
                    </button>
                  </div>
                </form>
              ) : (
                <EmptyState
                  title="Kurs veya sınıf bulunamadı"
                  description="Bu işlemi yapabilmek için sistemde en az bir kurs ve bir aktif sınıf bulunmalıdır."
                  action={
                    <Link
                      href="/siniflar/yeni"
                      className="inline-flex rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
                    >
                      + Yeni Sınıf Ekle
                    </Link>
                  }
                />
              )}
            </SectionCard>
          </>
        )}
      </div>
    </main>
  );
}