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

type EducationProgram = {
  id: string;
  name: string;
  default_monthly_fee: number | string | null;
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
  monthly_fee: number | string;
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

function formatEuro(amount: number | string) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(Number(amount));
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
    programResponse,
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

    supabaseAdmin
      .from("courses")
      .select("id, name, default_monthly_fee")
      .eq("is_active", true)
      .limit(2),

    supabaseAdmin
      .from("classes")
      .select(
        "id, name, academic_year, meeting_day, start_time, end_time"
      )
      .eq("is_active", true)
      .order("name"),
  ]);

  if (studentResponse.error || !studentResponse.data) {
    notFound();
  }

  const student = studentResponse.data as Student;

  const enrollment =
    enrollmentResponse.data as unknown as ActiveEnrollment | null;

  const activePrograms =
    (programResponse.data ?? []) as EducationProgram[];

  const activeProgram =
    activePrograms.length === 1 ? activePrograms[0] : null;

  const classes = (classesResponse.data ?? []) as ClassRoom[];

  const databaseError =
    enrollmentResponse.error ||
    programResponse.error ||
    classesResponse.error;

  if (databaseError) {
    console.error("[Öğrenci eğitim kaydı sayfası hatası]", {
      enrollmentError: enrollmentResponse.error,
      programError: programResponse.error,
      classesError: classesResponse.error,
    });
  }

  const studentFullName =
    `${student.first_name} ${student.last_name}`.trim();

  const displayedMonthlyFee = enrollment
    ? Number(enrollment.monthly_fee)
    : Number(activeProgram?.default_monthly_fee ?? 30);

  const programConfigurationError =
    !programResponse.error && activePrograms.length !== 1;

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          eyebrow="ÖĞRENCİ KAYDI"
          title="Sınıf / Eğitim Kaydı Yönetimi"
          description={`${studentFullName} için aktif Kubifo sınıfını ve eğitim kaydı başlangıç tarihini yönet.`}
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
            <p className="font-bold">
              Sınıf / eğitim kaydı güncellenemedi.
            </p>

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

        {programConfigurationError && (
          <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
            <p className="font-bold">
              Eğitim programı yapılandırması uygun değil.
            </p>

            <p className="mt-1 text-sm">
              Sistemde tam olarak bir aktif eğitim programı bulunmalıdır.
              Mevcut aktif program sayısı: {activePrograms.length}.
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 md:grid-cols-3">
          <StatCard
            title="ÖĞRENCİ"
            value={studentFullName}
            description={
              student.is_active
                ? "Aktif öğrenci"
                : "Pasif öğrenci"
            }
            tone={student.is_active ? "brand" : "slate"}
          />

          <StatCard
            title="MEVCUT SINIF"
            value={enrollment?.classes?.name ?? "Yok"}
            description={
              enrollment
                ? `Başlangıç: ${formatDate(enrollment.start_date)}`
                : "Aktif sınıf kaydı bulunmuyor"
            }
            tone={enrollment ? "blue" : "amber"}
          />

          <StatCard
            title="AYLIK AİDAT"
            value={formatEuro(displayedMonthlyFee)}
            description="Kubifo hafta sonu eğitim programı aidatı"
            tone="emerald"
          />
        </section>

        {!student.is_active ? (
          <SectionCard
            eyebrow="PASİF ÖĞRENCİ"
            title="Sınıf kaydı değiştirilemez"
            description="Pasif öğrencilerin sınıf ve eğitim kaydı güncellenemez. Önce öğrenci detayından yeniden aktifleştirme yapmalısın."
          >
            <EmptyState
              title="Öğrenci pasif durumda"
              description="Yeniden aktifleştirildikten sonra sınıf yönetimi yapılabilir."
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
              eyebrow="MEVCUT EĞİTİM KAYDI"
              title="Aktif Program ve Sınıf Bilgisi"
              description="Öğrenci, Kur’an ve Temel Dini Bilgiler derslerini birlikte içeren tek eğitim programına kayıtlıdır."
            >
              {enrollment ? (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs font-black tracking-widest text-slate-500">
                      EĞİTİM PROGRAMI
                    </p>

                    <p className="mt-2 font-bold">
                      {enrollment.courses?.name ??
                        activeProgram?.name ??
                        "Program bilgisi yok"}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs font-black tracking-widest text-slate-500">
                      KUBIFO SINIFI
                    </p>

                    <p className="mt-2 font-bold">
                      {enrollment.classes?.name ??
                        "Sınıf bilgisi yok"}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs font-black tracking-widest text-slate-500">
                      DERS PROGRAMI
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
                      KAYIT BAŞLANGICI
                    </p>

                    <p className="mt-2 font-bold">
                      {formatDate(enrollment.start_date)}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-slate-50 p-4 md:col-span-2">
                    <p className="text-xs font-black tracking-widest text-slate-500">
                      AYLIK AİDAT
                    </p>

                    <p className="mt-2 font-bold text-emerald-700">
                      {formatEuro(enrollment.monthly_fee)}
                    </p>
                  </div>
                </div>
              ) : (
                <EmptyState
                  title="Aktif eğitim kaydı yok"
                  description="Aşağıdaki formdan bu öğrenci için yeni bir Kubifo sınıf kaydı oluşturabilirsin."
                />
              )}
            </SectionCard>

            <SectionCard
              eyebrow="SINIF YÖNETİMİ"
              title="Kubifo Sınıfını Güncelle"
              description="Kaydettiğinde mevcut aktif kayıt kapatılır ve seçilen sınıf için yeni aktif eğitim kaydı oluşturulur."
            >
              {activeProgram && classes.length > 0 ? (
                <form
                  action={updateStudentClassCourse}
                  className="space-y-6"
                >
                  <input
                    type="hidden"
                    name="studentId"
                    value={student.id}
                  />

                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                    <p className="text-xs font-black tracking-widest text-emerald-700">
                      EĞİTİM PROGRAMI
                    </p>

                    <p className="mt-2 text-lg font-black text-emerald-950">
                      {activeProgram.name}
                    </p>

                    <p className="mt-2 text-sm leading-6 text-emerald-800">
                      Kur’an ve Temel Dini Bilgiler dersleri bu programın
                      birlikte yürütülen iki bölümüdür. Ayrı kurs seçimi
                      yapılmaz.
                    </p>
                  </div>

                  <div className="grid gap-5 md:grid-cols-2">
                    <div>
                      <label
                        htmlFor="classId"
                        className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                      >
                        Kubifo sınıfı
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
                          <option
                            key={classRoom.id}
                            value={classRoom.id}
                          >
                            {classRoom.name} ·{" "}
                            {classRoom.meeting_day}{" "}
                            {classRoom.start_time.slice(0, 5)}–
                            {classRoom.end_time.slice(0, 5)}
                          </option>
                        ))}
                      </select>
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

                  <div className="grid gap-4 md:grid-cols-3">
                    <div className="rounded-2xl bg-slate-50 p-4">
                      <p className="text-xs font-black tracking-widest text-slate-500">
                        AYLIK AİDAT
                      </p>

                      <p className="mt-2 text-xl font-black">
                        {formatEuro(
                          activeProgram.default_monthly_fee ?? 30
                        )}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-slate-50 p-4">
                      <p className="text-xs font-black tracking-widest text-slate-500">
                        KUR’AN DERSİ
                      </p>

                      <p className="mt-2 font-bold">Programa dâhil</p>
                    </div>

                    <div className="rounded-2xl bg-slate-50 p-4">
                      <p className="text-xs font-black tracking-widest text-slate-500">
                        TEMEL DİNİ BİLGİLER
                      </p>

                      <p className="mt-2 font-bold">Programa dâhil</p>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4 text-sm leading-6 text-blue-900">
                    <p className="font-bold">Bilgi</p>

                    <p className="mt-1">
                      Bu işlem öğrencinin kişisel veya veli bilgilerini
                      değiştirmez. Mevcut aktif eğitim kaydı kapatılır ve
                      seçilen sınıf için yeni bir kayıt oluşturulur.
                      Öğrencinin eski sınıf kaydı geçmişte korunur.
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
                      Sınıf Kaydını Güncelle
                    </button>
                  </div>
                </form>
              ) : (
                <EmptyState
                  title="Eğitim programı veya sınıf bulunamadı"
                  description={
                    activeProgram
                      ? "Bu işlemi yapabilmek için sistemde en az bir aktif sınıf bulunmalıdır."
                      : "Sistemde tam olarak bir aktif eğitim programı bulunmalıdır."
                  }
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