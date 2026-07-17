import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { updateStudentRegistration } from "./actions";
import UpdateStudentRegistrationButton from "@/components/UpdateStudentRegistrationButton";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  birth_date: string | null;
  notes: string | null;
  is_active: boolean;
};

type Enrollment = {
  id: string;
  course_id: string;
  class_id: string | null;
  monthly_fee: number | string;
  start_date: string;
};

type GuardianLink = {
  guardian_id: string;
  guardians: {
    first_name: string;
    last_name: string;
    phone: string;
    email: string | null;
  } | null;
};

type Course = {
  id: string;
  name: string;
  default_monthly_fee: number | string;
};

type ClassRoom = {
  id: string;
  name: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
};

type EditStudentPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

function toNumber(
  value: number | string | null | undefined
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

function getTodayInBerlin() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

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

function classTimeLabel(
  classRoom: ClassRoom
) {
  return `${classRoom.meeting_day} ${classRoom.start_time.slice(
    0,
    5
  )}–${classRoom.end_time.slice(0, 5)}`;
}

export default async function EditStudentPage({
  params,
  searchParams,
}: EditStudentPageProps) {
  await requireAnyRole("admin");

  const { id } = await params;
  const { error: formError } =
    await searchParams;

  const [
    studentResponse,
    activeEnrollmentResponse,
    latestEnrollmentResponse,
    guardianResponse,
    coursesResponse,
    classesResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select(
        "id, first_name, last_name, birth_date, notes, is_active"
      )
      .eq("id", id)
      .maybeSingle(),

    supabaseAdmin
      .from("enrollments")
      .select(
        "id, course_id, class_id, monthly_fee, start_date"
      )
      .eq("student_id", id)
      .eq("is_active", true)
      .order("start_date", {
        ascending: false,
      })
      .limit(1)
      .maybeSingle(),

    supabaseAdmin
      .from("enrollments")
      .select(
        "id, course_id, class_id, monthly_fee, start_date"
      )
      .eq("student_id", id)
      .order("start_date", {
        ascending: false,
      })
      .limit(1)
      .maybeSingle(),

    supabaseAdmin
      .from("student_guardians")
      .select(
        "guardian_id, guardians(first_name, last_name, phone, email)"
      )
      .eq("student_id", id)
      .eq("is_primary", true)
      .maybeSingle(),

    supabaseAdmin
      .from("courses")
      .select(
        "id, name, default_monthly_fee"
      )
      .eq("is_active", true)
      .order("name"),

    supabaseAdmin
      .from("classes")
      .select(
        "id, name, meeting_day, start_time, end_time"
      )
      .eq("is_active", true)
      .order("name"),
  ]);

  if (studentResponse.error) {
    console.error(
      "[Öğrenci düzenleme verisi alınamadı]",
      studentResponse.error
    );
  }

  if (!studentResponse.data) {
    notFound();
  }

  const relatedDataError =
    activeEnrollmentResponse.error ||
    latestEnrollmentResponse.error ||
    guardianResponse.error ||
    coursesResponse.error ||
    classesResponse.error;

  if (relatedDataError) {
    console.error(
      "[Öğrenci düzenleme ilişkili verileri alınamadı]",
      {
        activeEnrollmentError:
          activeEnrollmentResponse.error,
        latestEnrollmentError:
          latestEnrollmentResponse.error,
        guardianError:
          guardianResponse.error,
        coursesError:
          coursesResponse.error,
        classesError:
          classesResponse.error,
      }
    );
  }

  const student =
    studentResponse.data as Student;

  const activeEnrollment =
    activeEnrollmentResponse.data as unknown as
      | Enrollment
      | null;

  const latestEnrollment =
    latestEnrollmentResponse.data as unknown as
      | Enrollment
      | null;

  const enrollmentForForm =
    activeEnrollment ?? latestEnrollment;

  const guardianLink =
    guardianResponse.data as unknown as
      | GuardianLink
      | null;

  const guardian =
    guardianLink?.guardians;

  const courses =
    (coursesResponse.data ?? []) as Course[];

  const classes =
    (classesResponse.data ??
      []) as ClassRoom[];

  const hasActiveEnrollment =
    Boolean(activeEnrollment);

  const missingReferenceData =
    courses.length === 0 ||
    classes.length === 0;

  const studentFullName =
    `${student.first_name} ${student.last_name}`.trim();

  if (!guardianLink || !guardian) {
    return (
      <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
        <div className="mx-auto max-w-4xl">
          <PageHeader
            eyebrow="KAYIT DÜZENLEME"
            title={studentFullName}
            description="Öğrenci kaydını düzenlemek için birincil veli bağlantısı gereklidir."
            actions={
              <Link
                href={`/ogrenciler/${student.id}`}
                className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-center font-bold text-slate-700 transition hover:bg-slate-50"
              >
                Öğrenci Profiline Dön
              </Link>
            }
          />

          <SectionCard
            eyebrow="EKSİK KAYIT"
            title="Birincil veli bulunamadı"
            description="Bu öğrenciye bağlı birincil veli kaydı olmadığı için düzenleme formu güvenli biçimde açılamıyor."
          >
            <EmptyState
              title="Veli bağlantısı gerekli"
              description="Önce öğrenci kaydındaki veli bağlantısının düzeltilmesi gerekiyor."
              action={
                <Link
                  href={`/ogrenciler/${student.id}`}
                  className="inline-flex rounded-xl bg-slate-800 px-5 py-3 font-bold text-white transition hover:bg-slate-900"
                >
                  Öğrenci Profiline Dön
                </Link>
              }
            />
          </SectionCard>
        </div>
      </main>
    );
  }

  if (!student.is_active) {
    return (
      <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
        <div className="mx-auto max-w-4xl">
          <PageHeader
            eyebrow="KAYIT DÜZENLEME"
            title={studentFullName}
            description="Pasif öğrencinin bilgileri değiştirilmeden önce öğrenci yeniden aktifleştirilmelidir."
            actions={
              <Link
                href={`/ogrenciler/${student.id}`}
                className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-center font-bold text-slate-700 transition hover:bg-slate-50"
              >
                Öğrenci Profiline Dön
              </Link>
            }
          />

          <SectionCard
            eyebrow="PASİF ÖĞRENCİ"
            title="Bu öğrenci şu anda pasif"
            description="Geçmiş ödeme, yoklama ve eğitim kayıtlarının bütünlüğünü korumak için pasif öğrenci doğrudan düzenlenemez."
            actions={
              <StatusPill tone="warning">
                Yeniden aktifleştirme gerekli
              </StatusPill>
            }
          >
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900">
              <p className="font-bold">
                Öğrenci profilinden yeniden
                aktifleştirme işlemini tamamla.
              </p>
              <p className="mt-2 text-sm leading-6">
                Ardından bu düzenleme ekranından
                öğrenci, veli, sınıf ve eğitim
                aidatı bilgilerini
                güncelleyebilirsin.
              </p>
            </div>
          </SectionCard>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          eyebrow="KAYIT DÜZENLEME"
          title={studentFullName}
          description="Öğrenci, birincil veli, eğitim programı, sınıf ve aylık aidat bilgilerini güncelle."
          actions={
            <>
              <Link
                href={`/ogrenciler/${student.id}`}
                className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-center font-bold text-slate-700 transition hover:bg-slate-50"
              >
                Öğrenci Profiline Dön
              </Link>

              <Link
                href={`/ogrenciler/${student.id}/kayit-formu`}
                className="rounded-xl border border-violet-200 bg-violet-50 px-5 py-3 text-center font-bold text-violet-700 transition hover:bg-violet-100"
              >
                Kayıt Formu
              </Link>
            </>
          }
        />

        {formError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              Güncelleme yapılamadı.
            </p>
            <p className="mt-1 text-sm">
              {formError}
            </p>
          </div>
        )}

        {relatedDataError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900"
          >
            <p className="font-bold">
              Bazı form verileri alınamadı.
            </p>
            <p className="mt-1 text-sm">
              Program, sınıf veya veli
              bilgilerinden biri eksik olabilir.
              Kaydetmeden önce alanları kontrol
              et.
            </p>
          </div>
        )}

        {!hasActiveEnrollment && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-black">
                  Aktif eğitim kaydı bulunmuyor.
                </p>
                <p className="mt-2 text-sm leading-6">
                  Form kaydedildiğinde seçilen
                  program, sınıf, aidat ve
                  başlangıç tarihiyle yeni aktif
                  eğitim kaydı oluşturulur.
                </p>
              </div>

              <StatusPill tone="warning">
                Yeni kayıt oluşturulacak
              </StatusPill>
            </div>
          </div>
        )}

        {missingReferenceData && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900"
          >
            <p className="font-black">
              Form şu anda kaydedilemez.
            </p>
            <p className="mt-2 text-sm leading-6">
              En az bir aktif eğitim programı ve
              bir aktif sınıf bulunmalıdır.
            </p>
          </div>
        )}

        <form action={updateStudentRegistration}>
          <input
            type="hidden"
            name="studentId"
            value={student.id}
          />

          <input
            type="hidden"
            name="guardianId"
            value={guardianLink.guardian_id}
          />

          {hasActiveEnrollment && (
            <input
              type="hidden"
              name="enrollmentStartDate"
              value={
                activeEnrollment?.start_date ??
                ""
              }
            />
          )}

          <div className="space-y-6">
            <SectionCard
              eyebrow="1. ADIM"
              title="Öğrenci Bilgileri"
              description="Öğrencinin temel kimlik ve profil bilgilerini güncelle."
            >
              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="studentFirstName"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    Ad *
                  </label>

                  <input
                    id="studentFirstName"
                    name="studentFirstName"
                    required
                    maxLength={100}
                    autoComplete="given-name"
                    defaultValue={
                      student.first_name
                    }
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="studentLastName"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    Soyad *
                  </label>

                  <input
                    id="studentLastName"
                    name="studentLastName"
                    required
                    maxLength={100}
                    autoComplete="family-name"
                    defaultValue={
                      student.last_name
                    }
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="birthDate"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    Doğum Tarihi
                  </label>

                  <input
                    id="birthDate"
                    name="birthDate"
                    type="date"
                    max={getTodayInBerlin()}
                    defaultValue={
                      student.birth_date ?? ""
                    }
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>
            </SectionCard>

            <SectionCard
              eyebrow="2. ADIM"
              title="Eğitim ve Aidat Bilgileri"
              description="Öğrencinin aktif program, sınıf ve aylık eğitim aidatı kaydını yönet."
              actions={
                <StatusPill
                  tone={
                    hasActiveEnrollment
                      ? "success"
                      : "warning"
                  }
                >
                  {hasActiveEnrollment
                    ? "Aktif kayıt güncellenecek"
                    : "Yeni aktif kayıt açılacak"}
                </StatusPill>
              }
            >
              {!hasActiveEnrollment && (
                <div className="mb-5 max-w-sm">
                  <label
                    htmlFor="enrollmentStartDate"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    Eğitim Başlangıç Tarihi *
                  </label>

                  <input
                    id="enrollmentStartDate"
                    name="enrollmentStartDate"
                    type="date"
                    required
                    defaultValue={getTodayInBerlin()}
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              )}

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="courseId"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    Eğitim Programı *
                  </label>

                  <select
                    id="courseId"
                    name="courseId"
                    required
                    disabled={courses.length === 0}
                    defaultValue={
                      enrollmentForForm?.course_id ??
                      ""
                    }
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100"
                  >
                    <option value="" disabled>
                      {courses.length > 0
                        ? "Program seçiniz"
                        : "Aktif program bulunamadı"}
                    </option>

                    {courses.map((course) => (
                      <option
                        key={course.id}
                        value={course.id}
                      >
                        {course.name} — Standart
                        aidat:{" "}
                        {formatEuro(
                          course.default_monthly_fee
                        )}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="classId"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    Sınıf *
                  </label>

                  <select
                    id="classId"
                    name="classId"
                    required
                    disabled={classes.length === 0}
                    defaultValue={
                      enrollmentForForm?.class_id ??
                      ""
                    }
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100"
                  >
                    <option value="" disabled>
                      {classes.length > 0
                        ? "Sınıf seçiniz"
                        : "Aktif sınıf bulunamadı"}
                    </option>

                    {classes.map(
                      (classRoom) => (
                        <option
                          key={classRoom.id}
                          value={classRoom.id}
                        >
                          {classRoom.name} —{" "}
                          {classTimeLabel(
                            classRoom
                          )}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="monthlyFee"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    Aylık Eğitim Aidatı (€) *
                  </label>

                  <input
                    id="monthlyFee"
                    name="monthlyFee"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    required
                    defaultValue={
                      enrollmentForForm?.monthly_fee ??
                      ""
                    }
                    placeholder="Örn. 30,00"
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />

                  <p className="mt-2 text-xs leading-5 text-slate-500">
                    Öğrenciye özel indirim veya
                    muafiyet varsa standart
                    aidattan farklı bir tutar
                    girilebilir.
                  </p>
                </div>
              </div>
            </SectionCard>

            <SectionCard
              eyebrow="3. ADIM"
              title="Birincil Veli Bilgileri"
              description="Öğrenciyle iletişim için kullanılan temel veli bilgilerini güncelle."
            >
              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="guardianFirstName"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    Veli Adı *
                  </label>

                  <input
                    id="guardianFirstName"
                    name="guardianFirstName"
                    required
                    maxLength={100}
                    autoComplete="given-name"
                    defaultValue={
                      guardian.first_name
                    }
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="guardianLastName"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    Veli Soyadı *
                  </label>

                  <input
                    id="guardianLastName"
                    name="guardianLastName"
                    required
                    maxLength={100}
                    autoComplete="family-name"
                    defaultValue={
                      guardian.last_name
                    }
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="guardianPhone"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    Telefon *
                  </label>

                  <input
                    id="guardianPhone"
                    name="guardianPhone"
                    type="tel"
                    required
                    maxLength={40}
                    autoComplete="tel"
                    defaultValue={
                      guardian.phone
                    }
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="guardianEmail"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    E-posta
                  </label>

                  <input
                    id="guardianEmail"
                    name="guardianEmail"
                    type="email"
                    maxLength={254}
                    autoComplete="email"
                    defaultValue={
                      guardian.email ?? ""
                    }
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>
            </SectionCard>

            <SectionCard
              eyebrow="4. ADIM"
              title="Ek Notlar"
              description="Öğrenci profiline özel, yönetim ekibinin bilmesi gereken kısa notları güncelle."
            >
              <textarea
                id="studentNotes"
                name="studentNotes"
                rows={5}
                maxLength={2000}
                defaultValue={
                  student.notes ?? ""
                }
                placeholder="Öğrenciyle ilgili ek bilgi veya dikkat edilmesi gereken notlar"
                className="w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <p className="mt-2 text-xs text-slate-500">
                En fazla 2000 karakter.
              </p>
            </SectionCard>
          </div>

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link
              href={`/ogrenciler/${student.id}`}
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-center font-bold text-slate-700 transition hover:bg-slate-50"
            >
              İptal
            </Link>

            <UpdateStudentRegistrationButton
              disabled={missingReferenceData}
            />
          </div>
        </form>
      </div>
    </main>
  );
}