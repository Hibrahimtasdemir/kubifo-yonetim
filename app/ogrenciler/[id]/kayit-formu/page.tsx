import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { kubifo } from "@/lib/kubifo";
import PrintStudentRegistrationButton from "@/components/PrintStudentRegistrationButton";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  birth_date: string | null;
  created_at: string;
};

type Enrollment = {
  monthly_fee: number;
  start_date: string;
  courses: {
    name: string;
  } | null;
  classes: {
    name: string;
    meeting_day: string;
    start_time: string;
    end_time: string;
  } | null;
};

type GuardianLink = {
  relationship: string;
  guardians: {
    first_name: string;
    last_name: string;
    phone: string;
    email: string | null;
    street_address: string | null;
    postal_code: string | null;
    city: string | null;
  } | null;
};

type RegistrationDetails = {
  school_name: string | null;
  school_grade: string | null;
  registration_fee: number;
  annual_material_fee: number;
  gdpr_consent: boolean;
  gdpr_consent_date: string | null;
  registration_date: string;
};

type CourseSelection = {
  position: number;
  courses: {
    name: string;
  } | null;
};

type StudentRegistrationFormPageProps = {
  params: Promise<{
    id: string;
  }>;
};

function formatDate(dateValue: string | null | undefined) {
  if (!dateValue) {
    return "Belirtilmemiş";
  }

  const normalizedDateValue = /^\d{4}-\d{2}-\d{2}$/.test(dateValue)
    ? `${dateValue}T12:00:00`
    : dateValue;

  const date = new Date(normalizedDateValue);

  if (Number.isNaN(date.getTime())) {
    return "Belirtilmemiş";
  }

  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatEuro(amount: number | null | undefined) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(Number(amount ?? 0));
}

function formatClassTime(classRoom: Enrollment["classes"]) {
  if (!classRoom) {
    return "Belirtilmemiş";
  }

  return `${classRoom.meeting_day} ${classRoom.start_time.slice(
    0,
    5
  )}–${classRoom.end_time.slice(0, 5)}`;
}

function valueOrDash(value: string | null | undefined) {
  return value?.trim() || "—";
}

export default async function StudentRegistrationFormPage({
  params,
}: StudentRegistrationFormPageProps) {
  await requireAnyRole("admin", "finance");

  const { id } = await params;

  const [
    studentResponse,
    enrollmentResponse,
    guardianResponse,
    registrationDetailsResponse,
    courseSelectionsResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name, birth_date, created_at")
      .eq("id", id)
      .maybeSingle(),

    supabaseAdmin
      .from("enrollments")
      .select(
        "monthly_fee, start_date, courses(name), classes(name, meeting_day, start_time, end_time)"
      )
      .eq("student_id", id)
      .eq("is_active", true)
      .order("start_date", { ascending: false })
      .limit(1)
      .maybeSingle(),

    supabaseAdmin
      .from("student_guardians")
      .select(
        "relationship, guardians(first_name, last_name, phone, email, street_address, postal_code, city)"
      )
      .eq("student_id", id)
      .eq("is_primary", true)
      .maybeSingle(),

    supabaseAdmin
      .from("student_registration_details")
      .select(
        "school_name, school_grade, registration_fee, annual_material_fee, gdpr_consent, gdpr_consent_date, registration_date"
      )
      .eq("student_id", id)
      .maybeSingle(),

    supabaseAdmin
      .from("student_course_selections")
      .select("position, courses(name)")
      .eq("student_id", id)
      .order("position"),
  ]);

  if (studentResponse.error || !studentResponse.data) {
    notFound();
  }

  if (
    enrollmentResponse.error ||
    guardianResponse.error ||
    registrationDetailsResponse.error ||
    courseSelectionsResponse.error
  ) {
    console.error("[Kayıt formu verileri alınamadı]", {
      enrollmentError: enrollmentResponse.error,
      guardianError: guardianResponse.error,
      registrationDetailsError: registrationDetailsResponse.error,
      courseSelectionsError: courseSelectionsResponse.error,
    });
  }

  const student = studentResponse.data as Student;

  const enrollment =
    enrollmentResponse.data as unknown as Enrollment | null;

  const guardianLink =
    guardianResponse.data as unknown as GuardianLink | null;

  const registrationDetails =
    registrationDetailsResponse.data as RegistrationDetails | null;

  const courseSelections =
    (courseSelectionsResponse.data ?? []) as unknown as CourseSelection[];

  const guardian = guardianLink?.guardians;

  const courseNameByPosition = new Map(
    courseSelections.map((selection) => [
      selection.position,
      selection.courses?.name ?? null,
    ])
  );

  const courseRows = [1, 2, 3, 4].map((position) => ({
    position,
    name:
      courseNameByPosition.get(position) ??
      (position === 1 ? enrollment?.courses?.name ?? null : null),
  }));

  const registrationDate =
    registrationDetails?.registration_date ?? enrollment?.start_date ?? student.created_at;

  return (
    <main className="print-page min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-4xl">
        <header className="no-print mb-8 flex flex-col gap-5 rounded-2xl bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <Link
              href={`/ogrenciler/${student.id}`}
              className="text-sm font-semibold text-blue-600 hover:underline"
            >
              ← Öğrenci profiline dön
            </Link>

            <p className="mt-5 text-sm font-bold tracking-widest text-blue-600">
              KAYIT FORMU
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              {student.first_name} {student.last_name}
            </h1>

            <p className="mt-2 text-slate-500">
              Veli kontrolü, SEPA formu ve imza için yazdırılabilir kayıt
              belgesi.
            </p>
          </div>

          <PrintStudentRegistrationButton />
        </header>

        <section className="print-document student-registration-document overflow-hidden rounded-3xl bg-white shadow-sm">
          <div className="registration-top border-b border-slate-200 bg-slate-50 p-6 md:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-center gap-4">
                <Image
                  src="/kubifo-logo.jpg"
                  alt="Kubifo Logo"
                  width={72}
                  height={72}
                  priority
                  className="h-16 w-16 shrink-0 rounded-2xl object-contain"
                />

                <div>
                  <p className="text-xs font-bold tracking-[0.18em] text-slate-500">
                    {kubifo.shortName.toUpperCase()}
                  </p>

                  <h2 className="mt-1 text-xl font-black tracking-tight text-slate-900">
                    {kubifo.legalName}
                  </h2>

                  <p className="mt-2 text-sm text-slate-500">
                    {kubifo.addressLine1} · {kubifo.addressLine2}
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    {kubifo.email} · {kubifo.website}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:text-right">
                <p className="text-xs font-bold tracking-widest text-slate-500">
                  KAYIT TARİHİ
                </p>

                <p className="mt-1 text-lg font-bold text-slate-900">
                  {formatDate(registrationDate)}
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 md:p-8">
            <section className="registration-section border-b border-slate-200 pb-5">
              <p className="text-sm font-bold tracking-widest text-blue-600">
                ÖĞRENCİ KAYIT FORMU
              </p>

              <h1 className="mt-2 text-3xl font-bold">
                {student.first_name} {student.last_name}
              </h1>

              <p className="mt-2 text-sm text-slate-500">
                Bu belge, Kubifo kurs kaydı için öğrenci ve veli bilgilerinin
                kontrolü ile imzalanması amacıyla hazırlanmıştır.
              </p>
            </section>

            <section className="registration-section mt-5 grid gap-5 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 p-5">
                <p className="text-sm font-bold tracking-widest text-slate-500">
                  ÖĞRENCİ BİLGİLERİ
                </p>

                <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <dt className="text-sm text-slate-500">Ad Soyad</dt>
                    <dd className="mt-1 font-bold">
                      {student.first_name} {student.last_name}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-sm text-slate-500">Doğum Tarihi</dt>
                    <dd className="mt-1 font-bold">
                      {formatDate(student.birth_date)}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-sm text-slate-500">Okul</dt>
                    <dd className="mt-1 font-bold">
                      {valueOrDash(registrationDetails?.school_name)}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-sm text-slate-500">
                      Okuldaki Sınıfı
                    </dt>
                    <dd className="mt-1 font-bold">
                      {valueOrDash(registrationDetails?.school_grade)}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-2xl border border-slate-200 p-5">
                <p className="text-sm font-bold tracking-widest text-slate-500">
                  VELİ BİLGİLERİ
                </p>

                {guardian ? (
                  <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div>
                      <dt className="text-sm text-slate-500">
                        Veli Adı Soyadı
                      </dt>
                      <dd className="mt-1 font-bold">
                        {guardian.first_name} {guardian.last_name}
                      </dd>
                    </div>

                    <div>
                      <dt className="text-sm text-slate-500">Telefon</dt>
                      <dd className="mt-1 font-bold">
                        {valueOrDash(guardian.phone)}
                      </dd>
                    </div>

                    <div className="sm:col-span-2">
                      <dt className="text-sm text-slate-500">Adres</dt>
                      <dd className="mt-1 font-bold">
                        {valueOrDash(guardian.street_address)}
                        <br />
                        {valueOrDash(guardian.postal_code)}{" "}
                        {valueOrDash(guardian.city)}
                      </dd>
                    </div>

                    <div className="sm:col-span-2">
                      <dt className="text-sm text-slate-500">E-posta</dt>
                      <dd className="mt-1 font-bold">
                        {valueOrDash(guardian.email)}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <p className="mt-4 text-sm text-slate-500">
                    Veli bilgisi bulunamadı.
                  </p>
                )}
              </div>
            </section>

            <section className="registration-section mt-5 rounded-2xl border border-slate-200 p-5">
              <p className="text-sm font-bold tracking-widest text-slate-500">
                KURS VE SINIF BİLGİLERİ
              </p>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-sm text-slate-500">Kubifo Sınıfı</p>
                  <p className="mt-1 font-bold">
                    {enrollment?.classes?.name ?? "Belirtilmemiş"}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-slate-500">Ders Zamanı</p>
                  <p className="mt-1 font-bold">
                    {formatClassTime(enrollment?.classes ?? null)}
                  </p>
                </div>

                {courseRows.map((course) => (
                  <div key={course.position}>
                    <p className="text-sm text-slate-500">
                      {course.position}. Kurs
                    </p>

                    <p className="mt-1 font-bold">
                      {valueOrDash(course.name)}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className="registration-section mt-5 rounded-2xl border border-slate-200 p-5">
              <p className="text-sm font-bold tracking-widest text-slate-500">
                ÜCRET BİLGİLERİ
              </p>

              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <div>
                  <p className="text-sm text-slate-500">Aylık Aidat</p>
                  <p className="mt-1 text-lg font-black text-slate-900">
                    {formatEuro(enrollment?.monthly_fee)}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-slate-500">Kayıt Ücreti</p>
                  <p className="mt-1 text-lg font-black text-slate-900">
                    {formatEuro(registrationDetails?.registration_fee)}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-slate-500">
                    Yıllık Materyal Ücreti
                  </p>
                  <p className="mt-1 text-lg font-black text-slate-900">
                    {formatEuro(registrationDetails?.annual_material_fee)}
                  </p>
                </div>
              </div>
            </section>

            <section className="registration-section mt-5 rounded-2xl bg-blue-50 p-5 text-sm leading-6 text-blue-950">
              <p className="font-bold">Veri Koruma Bilgilendirmesi</p>

              <p className="mt-2">
                Öğrenci ve veli bilgileri yalnızca Kubifo’nun eğitim, kurs
                organizasyonu, iletişim ve dernek faaliyetleri kapsamında
                işlenir. Bilgiler, gerekli olduğu süre boyunca güvenli biçimde
                saklanır.
              </p>

              <p className="mt-3 font-semibold">
                Onay durumu:{" "}
                {registrationDetails?.gdpr_consent
                  ? `Onaylandı · ${formatDate(
                      registrationDetails.gdpr_consent_date
                    )}`
                  : "Eski kayıtta onay bilgisi bulunmuyor"}
              </p>
            </section>

            <section className="registration-section mt-5 rounded-2xl border border-slate-200 p-5">
              <p className="text-sm font-bold tracking-widest text-slate-500">
                SEPA-LASTSCHRIFTMANDAT
              </p>

              <p className="mt-2 text-sm leading-6 text-slate-600">
                Bu alanlar uygulamada saklanmaz. Veli, yazdırılan belge
                üzerinde gerekli banka bilgilerini elle doldurabilir.
              </p>

              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <div>
                  <p className="text-sm text-slate-500">Banka Adı</p>
                  <div className="mt-6 border-b border-slate-500" />
                </div>

                <div>
                  <p className="text-sm text-slate-500">Hesap Sahibi</p>
                  <div className="mt-6 border-b border-slate-500" />
                </div>

                <div>
                  <p className="text-sm text-slate-500">IBAN</p>
                  <div className="mt-6 border-b border-slate-500" />
                </div>

                <div>
                  <p className="text-sm text-slate-500">BIC</p>
                  <div className="mt-6 border-b border-slate-500" />
                </div>
              </div>
            </section>

            <section className="registration-signature-section mt-8 border-t border-slate-300 pt-8">
              <div className="grid gap-10 sm:grid-cols-2">
                <div>
                  <div className="registration-signature-line" />

                  <p className="mt-3 text-sm font-semibold text-slate-700">
                    Yer, Tarih / Veli Adı Soyadı ve İmzası
                  </p>
                </div>

                <div>
                  <div className="registration-signature-line" />

                  <p className="mt-3 text-sm font-semibold text-slate-700">
                    KUBIFO Yetkilisi / İmzası
                  </p>
                </div>
              </div>
            </section>

            <footer className="registration-footer mt-8 border-t border-slate-300 pt-4 text-center text-xs text-slate-500">
              <p className="font-semibold">{kubifo.registerInfo}</p>

              <p className="mt-2">
                Bu belge KUBIFO Yönetim Sistemi üzerinden oluşturulmuştur.
              </p>
            </footer>
          </div>
        </section>
      </div>
    </main>
  );
}