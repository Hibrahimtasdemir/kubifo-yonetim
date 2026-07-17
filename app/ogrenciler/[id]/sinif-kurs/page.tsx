import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";
import UpdateStudentClassCourseButton from "@/components/UpdateStudentClassCourseButton";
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
  default_monthly_fee:
    | number
    | string
    | null;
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

function toNumber(
  value:
    | number
    | string
    | null
    | undefined
) {
  const numberValue = Number(value ?? 0);

  return Number.isFinite(numberValue)
    ? numberValue
    : 0;
}

function formatEuro(
  amount: number | string
) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(toNumber(amount));
}

function formatDate(
  dateValue: string | null
) {
  if (!dateValue) {
    return "Belirtilmemiş";
  }

  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(
    new Date(
      `${dateValue.slice(0, 10)}T12:00:00`
    )
  );
}

function getTodayInBerlin() {
  const parts = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "Europe/Berlin",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).formatToParts(new Date());

  const year = parts.find(
    (part) => part.type === "year"
  )?.value;
  const month = parts.find(
    (part) => part.type === "month"
  )?.value;
  const day = parts.find(
    (part) => part.type === "day"
  )?.value;

  return `${year}-${month}-${day}`;
}

function classScheduleLabel(
  classRoom:
    | ClassRoom
    | ActiveEnrollment["classes"]
    | null
) {
  if (!classRoom) {
    return "Belirtilmemiş";
  }

  return `${classRoom.meeting_day} ${classRoom.start_time.slice(
    0,
    5
  )}–${classRoom.end_time.slice(0, 5)}`;
}

export default async function StudentClassCoursePage({
  params,
  searchParams,
}: StudentClassCoursePageProps) {
  await requireAnyRole("admin");

  const { id } = await params;
  const { error: formError } =
    await searchParams;

  const [
    studentResponse,
    enrollmentResponse,
    programResponse,
    classesResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select(
        "id, first_name, last_name, is_active"
      )
      .eq("id", id)
      .maybeSingle(),

    supabaseAdmin
      .from("enrollments")
      .select(
        "id, course_id, class_id, monthly_fee, start_date, end_date, is_active, courses(name), classes(name, academic_year, meeting_day, start_time, end_time)"
      )
      .eq("student_id", id)
      .eq("is_active", true)
      .order("start_date", {
        ascending: false,
      })
      .limit(2),

    supabaseAdmin
      .from("courses")
      .select(
        "id, name, default_monthly_fee"
      )
      .eq("is_active", true)
      .order("name")
      .limit(2),

    supabaseAdmin
      .from("classes")
      .select(
        "id, name, academic_year, meeting_day, start_time, end_time"
      )
      .eq("is_active", true)
      .order("name"),
  ]);

  if (studentResponse.error) {
    console.error(
      "[Öğrenci sınıf yönetimi öğrencisi alınamadı]",
      studentResponse.error
    );
  }

  if (
    studentResponse.error ||
    !studentResponse.data
  ) {
    notFound();
  }

  const student =
    studentResponse.data as Student;

  const activeEnrollments =
    (enrollmentResponse.data ??
      []) as unknown as ActiveEnrollment[];

  const enrollment =
    activeEnrollments.length === 1
      ? activeEnrollments[0]
      : null;

  const activePrograms =
    (programResponse.data ??
      []) as EducationProgram[];

  const activeProgram =
    activePrograms.length === 1
      ? activePrograms[0]
      : null;

  const classes =
    (classesResponse.data ??
      []) as ClassRoom[];

  const databaseError =
    enrollmentResponse.error ||
    programResponse.error ||
    classesResponse.error;

  if (databaseError) {
    console.error(
      "[Öğrenci eğitim kaydı sayfası hatası]",
      {
        enrollmentError:
          enrollmentResponse.error,
        programError:
          programResponse.error,
        classesError:
          classesResponse.error,
      }
    );
  }

  const enrollmentConfigurationError =
    !enrollmentResponse.error &&
    activeEnrollments.length > 1;

  const programConfigurationError =
    !programResponse.error &&
    activePrograms.length !== 1;

  const studentFullName =
    `${student.first_name} ${student.last_name}`.trim();

  const displayedMonthlyFee =
    enrollment
      ? toNumber(enrollment.monthly_fee)
      : toNumber(
          activeProgram?.default_monthly_fee ??
            30
        );

  const canSubmit =
    student.is_active &&
    !databaseError &&
    !enrollmentConfigurationError &&
    Boolean(activeProgram) &&
    classes.length > 0;

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          eyebrow="ÖĞRENCİ KAYDI"
          title="Sınıf ve Eğitim Kaydı"
          description={`${studentFullName} için aktif KUBIFO sınıfını ve eğitim kaydı başlangıç tarihini yönet.`}
          actions={
            <Link
              href={`/ogrenciler/${student.id}`}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              Öğrenci Profiline Dön
            </Link>
          }
        />

        {formError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              Sınıf ve eğitim kaydı
              güncellenemedi.
            </p>

            <p className="mt-1 text-sm">
              {formError}
            </p>
          </div>
        )}

        {databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              Gerekli veriler alınamadı.
            </p>

            <p className="mt-1 text-sm">
              Program, sınıf veya mevcut kayıt
              sorgularından biri başarısız oldu.
              Terminal mesajını kontrol et.
            </p>
          </div>
        )}

        {enrollmentConfigurationError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900"
          >
            <p className="font-black">
              Birden fazla aktif eğitim kaydı
              bulundu.
            </p>

            <p className="mt-2 text-sm leading-6">
              Öğrenci başına yalnızca bir aktif
              eğitim kaydı olmalıdır. Veritabanı
              kayıtları düzeltilmeden yeni sınıf
              değişikliği yapılamaz.
            </p>
          </div>
        )}

        {programConfigurationError && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900">
            <p className="font-black">
              Eğitim programı yapılandırması
              uygun değil.
            </p>

            <p className="mt-2 text-sm leading-6">
              Sistemde tam olarak bir aktif
              eğitim programı bulunmalıdır.
              Mevcut aktif program sayısı:{" "}
              {activePrograms.length}.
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
            tone={
              student.is_active
                ? "brand"
                : "slate"
            }
          />

          <StatCard
            title="MEVCUT SINIF"
            value={
              enrollment?.classes?.name ??
              "Yok"
            }
            description={
              enrollment
                ? `Başlangıç: ${formatDate(
                    enrollment.start_date
                  )}`
                : "Aktif sınıf kaydı bulunmuyor"
            }
            tone={
              enrollment
                ? "blue"
                : "amber"
            }
          />

          <StatCard
            title="AYLIK EĞİTİM AİDATI"
            value={formatEuro(
              displayedMonthlyFee
            )}
            description="KUBIFO hafta sonu eğitim programı"
            tone="emerald"
          />
        </section>

        {!student.is_active ? (
          <SectionCard
            eyebrow="PASİF ÖĞRENCİ"
            title="Sınıf kaydı değiştirilemez"
            description="Pasif öğrencilerin sınıf ve eğitim kaydı güncellenemez."
            actions={
              <StatusPill tone="warning">
                Yeniden aktifleştirme gerekli
              </StatusPill>
            }
          >
            <EmptyState
              title="Öğrenci pasif durumda"
              description="Öğrenci profilinden yeniden aktifleştirme yapıldıktan sonra sınıf yönetimi kullanılabilir."
              action={
                <Link
                  href={`/ogrenciler/${student.id}`}
                  className="inline-flex rounded-xl bg-slate-800 px-5 py-3 font-bold text-white transition hover:bg-slate-900"
                >
                  Öğrenci Profiline Git
                </Link>
              }
            />
          </SectionCard>
        ) : (
          <>
            <SectionCard
              className="mb-8"
              eyebrow="MEVCUT EĞİTİM KAYDI"
              title="Aktif Program ve Sınıf"
              description="Kur’an ve Temel Dini Bilgiler, KUBIFO hafta sonu eğitim programı içinde birlikte yürütülür."
              actions={
                <StatusPill
                  tone={
                    enrollment
                      ? "success"
                      : "warning"
                  }
                >
                  {enrollment
                    ? "Aktif kayıt"
                    : "Aktif kayıt yok"}
                </StatusPill>
              }
            >
              {enrollment ? (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-black tracking-widest text-slate-500">
                      EĞİTİM PROGRAMI
                    </p>

                    <p className="mt-2 font-bold">
                      {enrollment.courses
                        ?.name ??
                        activeProgram?.name ??
                        "Program bilgisi yok"}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-black tracking-widest text-slate-500">
                      KUBIFO SINIFI
                    </p>

                    <p className="mt-2 font-bold">
                      {enrollment.classes
                        ?.name ??
                        "Sınıf bilgisi yok"}
                    </p>

                    {enrollment.classes
                      ?.academic_year && (
                      <p className="mt-1 text-sm text-slate-500">
                        {
                          enrollment.classes
                            .academic_year
                        }
                      </p>
                    )}
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-black tracking-widest text-slate-500">
                      DERS PROGRAMI
                    </p>

                    <p className="mt-2 font-bold">
                      {classScheduleLabel(
                        enrollment.classes
                      )}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-black tracking-widest text-slate-500">
                      KAYIT BAŞLANGICI
                    </p>

                    <p className="mt-2 font-bold">
                      {formatDate(
                        enrollment.start_date
                      )}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 md:col-span-2">
                    <p className="text-xs font-black tracking-widest text-emerald-700">
                      AYLIK EĞİTİM AİDATI
                    </p>

                    <p className="mt-2 text-xl font-black text-emerald-700">
                      {formatEuro(
                        enrollment.monthly_fee
                      )}
                    </p>
                  </div>
                </div>
              ) : (
                <EmptyState
                  title="Aktif eğitim kaydı yok"
                  description="Aşağıdaki formdan öğrenci için yeni bir KUBIFO sınıf kaydı oluşturabilirsin."
                />
              )}
            </SectionCard>

            <SectionCard
              eyebrow="SINIF YÖNETİMİ"
              title={
                enrollment
                  ? "Kubifo Sınıfını Değiştir"
                  : "Yeni Sınıf Kaydı Oluştur"
              }
              description={
                enrollment
                  ? "Mevcut aktif kayıt kapanır ve seçilen sınıf için yeni aktif eğitim kaydı oluşturulur."
                  : "Seçilen sınıf ve başlangıç tarihiyle ilk aktif eğitim kaydı oluşturulur."
              }
            >
              {activeProgram &&
              classes.length > 0 &&
              !enrollmentConfigurationError ? (
                <form
                  action={
                    updateStudentClassCourse
                  }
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
                      Kur’an ve Temel Dini
                      Bilgiler bu programın
                      birlikte yürütülen
                      bölümleridir. Ayrı program
                      seçimi yapılmaz.
                    </p>
                  </div>

                  <div className="grid gap-5 md:grid-cols-2">
                    <div>
                      <label
                        htmlFor="classId"
                        className="mb-2 block text-sm font-black text-slate-700"
                      >
                        KUBIFO Sınıfı *
                      </label>

                      <select
                        id="classId"
                        name="classId"
                        required
                        defaultValue={
                          enrollment?.class_id ??
                          ""
                        }
                        className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      >
                        <option
                          value=""
                          disabled
                        >
                          Sınıf seç
                        </option>

                        {classes.map(
                          (classRoom) => (
                            <option
                              key={
                                classRoom.id
                              }
                              value={
                                classRoom.id
                              }
                            >
                              {classRoom.name} ·{" "}
                              {classScheduleLabel(
                                classRoom
                              )}
                            </option>
                          )
                        )}
                      </select>

                      {enrollment && (
                        <p className="mt-2 text-xs leading-5 text-slate-500">
                          Mevcut sınıf yeniden
                          seçilirse yeni kayıt
                          oluşturulmaz.
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="enrollmentStartDate"
                        className="mb-2 block text-sm font-black text-slate-700"
                      >
                        Yeni Kayıt Başlangıç
                        Tarihi *
                      </label>

                      <input
                        id="enrollmentStartDate"
                        name="enrollmentStartDate"
                        type="date"
                        required
                        min={
                          enrollment?.start_date
                        }
                        max={getTodayInBerlin()}
                        defaultValue={
                          getTodayInBerlin()
                        }
                        className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      />

                      <p className="mt-2 text-xs leading-5 text-slate-500">
                        Gelecek tarihli sınıf
                        değişikliği bu ekrandan
                        yapılamaz.
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-3">
                    <div className="rounded-2xl bg-slate-50 p-4">
                      <p className="text-xs font-black tracking-widest text-slate-500">
                        AYLIK AİDAT
                      </p>

                      <p className="mt-2 text-xl font-black">
                        {formatEuro(
                          activeProgram.default_monthly_fee ??
                            30
                        )}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-slate-50 p-4">
                      <p className="text-xs font-black tracking-widest text-slate-500">
                        KUR’AN DERSİ
                      </p>

                      <p className="mt-2 font-bold">
                        Programa dâhil
                      </p>
                    </div>

                    <div className="rounded-2xl bg-slate-50 p-4">
                      <p className="text-xs font-black tracking-widest text-slate-500">
                        TEMEL DİNİ BİLGİLER
                      </p>

                      <p className="mt-2 font-bold">
                        Programa dâhil
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4 text-sm leading-6 text-blue-900">
                    <p className="font-bold">
                      Kayıt geçmişi korunur
                    </p>

                    <p className="mt-1">
                      Bu işlem öğrenci veya veli
                      bilgilerini değiştirmez.
                      Mevcut sınıf kaydı seçilen
                      başlangıç tarihinden bir
                      gün önce kapatılır ve yeni
                      kayıt açılır.
                    </p>
                  </div>

                  <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
                    <Link
                      href={`/ogrenciler/${student.id}`}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                    >
                      Vazgeç
                    </Link>

                    <UpdateStudentClassCourseButton
                      hasExistingEnrollment={
                        Boolean(enrollment)
                      }
                      disabled={!canSubmit}
                    />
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