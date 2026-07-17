import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { kubifo } from "@/lib/kubifo";
import PrintStudentRegistrationButton from "@/components/PrintStudentRegistrationButton";
import PageHeader from "@/components/ui/PageHeader";
import StatusPill from "@/components/ui/StatusPill";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  birth_date: string | null;
  created_at: string;
};

type Enrollment = {
  monthly_fee: number | string;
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
  registration_fee: number | string;
  annual_material_fee: number | string;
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

function toNumber(
  value: number | string | null | undefined
) {
  const numberValue = Number(value ?? 0);

  return Number.isFinite(numberValue)
    ? numberValue
    : 0;
}

function formatDate(
  dateValue: string | null | undefined
) {
  if (!dateValue) {
    return "Belirtilmemiş";
  }

  const datePart = dateValue.slice(0, 10);
  const date = new Date(
    `${datePart}T12:00:00`
  );

  if (Number.isNaN(date.getTime())) {
    return "Belirtilmemiş";
  }

  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatEuro(
  amount:
    | number
    | string
    | null
    | undefined
) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(toNumber(amount));
}

function formatClassTime(
  classRoom: Enrollment["classes"]
) {
  if (!classRoom) {
    return "Belirtilmemiş";
  }

  return `${classRoom.meeting_day} ${classRoom.start_time.slice(
    0,
    5
  )}–${classRoom.end_time.slice(0, 5)}`;
}

function valueOrDash(
  value: string | null | undefined
) {
  return value?.trim() || "—";
}

function relationshipLabel(
  relationship: string
) {
  const labels: Record<string, string> = {
    mother: "Anne",
    father: "Baba",
    parent: "Veli",
    guardian: "Yasal Vasi",
    other: "Diğer",
  };

  return (
    labels[relationship] ??
    relationship
  );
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
      .select(
        "id, first_name, last_name, birth_date, created_at"
      )
      .eq("id", id)
      .maybeSingle(),

    supabaseAdmin
      .from("enrollments")
      .select(
        "monthly_fee, start_date, courses(name), classes(name, meeting_day, start_time, end_time)"
      )
      .eq("student_id", id)
      .eq("is_active", true)
      .order("start_date", {
        ascending: false,
      })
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
      .from(
        "student_registration_details"
      )
      .select(
        "school_name, school_grade, registration_fee, annual_material_fee, gdpr_consent, gdpr_consent_date, registration_date"
      )
      .eq("student_id", id)
      .maybeSingle(),

    supabaseAdmin
      .from(
        "student_course_selections"
      )
      .select(
        "position, courses(name)"
      )
      .eq("student_id", id)
      .order("position"),
  ]);

  if (studentResponse.error) {
    console.error(
      "[Kayıt formu öğrenci bilgisi alınamadı]",
      studentResponse.error
    );
  }

  if (
    studentResponse.error ||
    !studentResponse.data
  ) {
    notFound();
  }

  const relatedDataError =
    enrollmentResponse.error ||
    guardianResponse.error ||
    registrationDetailsResponse.error ||
    courseSelectionsResponse.error;

  if (relatedDataError) {
    console.error(
      "[Kayıt formu verileri alınamadı]",
      {
        enrollmentError:
          enrollmentResponse.error,
        guardianError:
          guardianResponse.error,
        registrationDetailsError:
          registrationDetailsResponse.error,
        courseSelectionsError:
          courseSelectionsResponse.error,
      }
    );
  }

  const student =
    studentResponse.data as Student;

  const enrollment =
    enrollmentResponse.data as unknown as
      | Enrollment
      | null;

  const guardianLink =
    guardianResponse.data as unknown as
      | GuardianLink
      | null;

  const registrationDetails =
    registrationDetailsResponse.data as
      | RegistrationDetails
      | null;

  const courseSelections =
    (courseSelectionsResponse.data ??
      []) as unknown as CourseSelection[];

  const guardian =
    guardianLink?.guardians;

  const studentFullName =
    `${student.first_name} ${student.last_name}`.trim();

  const registrationDate =
    registrationDetails?.registration_date ??
    enrollment?.start_date ??
    student.created_at;

  const selectedCourseNames =
    courseSelections
      .map(
        (selection) =>
          selection.courses?.name?.trim() ??
          ""
      )
      .filter(Boolean);

  const uniqueCourseNames = Array.from(
    new Set(selectedCourseNames)
  );

  const monthlyFee = toNumber(
    enrollment?.monthly_fee
  );

  const registrationFee = toNumber(
    registrationDetails?.registration_fee
  );

  const materialFee = toNumber(
    registrationDetails?.annual_material_fee
  );

  const initialTotal =
    monthlyFee +
    registrationFee +
    materialFee;

  const missingInformation = [
    !student.birth_date
      ? "Öğrencinin doğum tarihi"
      : null,
    !guardian
      ? "Birincil veli bilgisi"
      : null,
    !enrollment
      ? "Aktif sınıf ve eğitim kaydı"
      : null,
    !registrationDetails
      ? "Kayıt detayları"
      : null,
    guardian &&
    (!guardian.street_address ||
      !guardian.postal_code ||
      !guardian.city)
      ? "Veli adresi"
      : null,
  ].filter(
    (item): item is string =>
      Boolean(item)
  );

  return (
    <main className="print-page min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-5xl">
        <div className="no-print">
          <PageHeader
            eyebrow="ÖĞRENCİ KAYIT BELGESİ"
            title={studentFullName}
            description="Öğrenci ve veli bilgilerinin kontrolü, banka bilgileri ve imza işlemleri için yazdırılabilir kayıt belgesi."
            actions={
              <>
                <Link
                  href={`/ogrenciler/${student.id}`}
                  className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-center font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  Öğrenci Profiline Dön
                </Link>

                <PrintStudentRegistrationButton />
              </>
            }
          />
        </div>

        {relatedDataError && (
          <div
            role="alert"
            className="no-print mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900"
          >
            <p className="font-bold">
              Bazı kayıt bilgileri
              görüntülenemedi.
            </p>
            <p className="mt-1 text-sm">
              Eksik alanları kontrol etmeden
              belgeyi yazdırma. Terminal
              mesajında ayrıntılar bulunabilir.
            </p>
          </div>
        )}

        {missingInformation.length > 0 && (
          <div className="no-print mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-black">
                  Belge yazdırılabilir, ancak
                  bazı bilgiler eksik.
                </p>

                <p className="mt-1 text-sm">
                  Yazdırmadan önce öğrenci
                  profilinden tamamlanması
                  önerilen alanlar:
                </p>
              </div>

              <StatusPill tone="warning">
                {missingInformation.length} eksik
              </StatusPill>
            </div>

            <p className="mt-3 text-sm leading-6">
              {missingInformation.join(" · ")}
            </p>
          </div>
        )}

        <section className="print-document student-registration-document overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="registration-top border-b border-slate-200 bg-slate-50 p-5 sm:p-6 md:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-4">
                <Image
                  src="/kubifo-logo.jpg"
                  alt="KUBIFO logosu"
                  width={72}
                  height={72}
                  priority
                  className="h-16 w-16 shrink-0 rounded-2xl object-contain"
                />

                <div>
                  <p className="text-xs font-black tracking-[0.18em] text-slate-500">
                    {kubifo.shortName.toUpperCase()}
                  </p>

                  <h2 className="mt-1 text-xl font-black tracking-tight text-slate-900">
                    {kubifo.legalName}
                  </h2>

                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    {kubifo.addressLine1}
                    <br />
                    {kubifo.addressLine2}
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    {kubifo.email} ·{" "}
                    {kubifo.website}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:min-w-56 sm:text-right">
                <p className="text-xs font-black tracking-widest text-slate-500">
                  KAYIT TARİHİ
                </p>

                <p className="mt-2 text-lg font-black text-slate-900">
                  {formatDate(
                    registrationDate
                  )}
                </p>

                <p className="mt-3 text-xs font-semibold text-slate-500">
                  Öğrenci No
                </p>
                <p className="mt-1 break-all font-mono text-xs text-slate-700">
                  {student.id}
                </p>
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-6 md:p-8">
            <section className="registration-section border-b border-slate-200 pb-5">
              <p className="text-sm font-black tracking-widest text-blue-600">
                ÖĞRENCİ KAYIT FORMU
              </p>

              <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950">
                {studentFullName}
              </h1>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                Bu belge, KUBIFO hafta sonu
                eğitim programı için öğrenci ve
                veli bilgilerinin kontrolü ile
                imzalanması amacıyla
                hazırlanmıştır.
              </p>
            </section>

            <section className="registration-section mt-5 grid gap-5 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 p-5">
                <p className="text-sm font-black tracking-widest text-slate-500">
                  ÖĞRENCİ BİLGİLERİ
                </p>

                <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-sm text-slate-500">
                      Ad Soyad
                    </dt>
                    <dd className="mt-1 font-bold">
                      {studentFullName}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-sm text-slate-500">
                      Doğum Tarihi
                    </dt>
                    <dd className="mt-1 font-bold">
                      {formatDate(
                        student.birth_date
                      )}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-sm text-slate-500">
                      Okul
                    </dt>
                    <dd className="mt-1 font-bold">
                      {valueOrDash(
                        registrationDetails?.school_name
                      )}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-sm text-slate-500">
                      Okuldaki Sınıfı
                    </dt>
                    <dd className="mt-1 font-bold">
                      {valueOrDash(
                        registrationDetails?.school_grade
                      )}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-2xl border border-slate-200 p-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-black tracking-widest text-slate-500">
                    VELİ BİLGİLERİ
                  </p>

                  {guardianLink && (
                    <StatusPill tone="neutral">
                      {relationshipLabel(
                        guardianLink.relationship
                      )}
                    </StatusPill>
                  )}
                </div>

                {guardian ? (
                  <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div>
                      <dt className="text-sm text-slate-500">
                        Veli Adı Soyadı
                      </dt>
                      <dd className="mt-1 font-bold">
                        {guardian.first_name}{" "}
                        {guardian.last_name}
                      </dd>
                    </div>

                    <div>
                      <dt className="text-sm text-slate-500">
                        Telefon
                      </dt>
                      <dd className="mt-1 font-bold">
                        {valueOrDash(
                          guardian.phone
                        )}
                      </dd>
                    </div>

                    <div className="sm:col-span-2">
                      <dt className="text-sm text-slate-500">
                        Adres
                      </dt>
                      <dd className="mt-1 font-bold">
                        {valueOrDash(
                          guardian.street_address
                        )}
                        <br />
                        {valueOrDash(
                          guardian.postal_code
                        )}{" "}
                        {valueOrDash(
                          guardian.city
                        )}
                      </dd>
                    </div>

                    <div className="sm:col-span-2">
                      <dt className="text-sm text-slate-500">
                        E-posta
                      </dt>
                      <dd className="mt-1 break-all font-bold">
                        {valueOrDash(
                          guardian.email
                        )}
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
              <p className="text-sm font-black tracking-widest text-slate-500">
                EĞİTİM VE SINIF BİLGİLERİ
              </p>

              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <div>
                  <p className="text-sm text-slate-500">
                    Program
                  </p>
                  <p className="mt-1 font-bold">
                    {enrollment?.courses?.name ??
                      "KUBIFO Hafta Sonu Eğitim Programı"}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-slate-500">
                    KUBIFO Sınıfı
                  </p>
                  <p className="mt-1 font-bold">
                    {enrollment?.classes?.name ??
                      "Belirtilmemiş"}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-slate-500">
                    Ders Zamanı
                  </p>
                  <p className="mt-1 font-bold">
                    {formatClassTime(
                      enrollment?.classes ??
                        null
                    )}
                  </p>
                </div>
              </div>

              {uniqueCourseNames.length > 0 && (
                <div className="mt-5 border-t border-slate-200 pt-4">
                  <p className="text-sm text-slate-500">
                    Kayıtlı eğitim alanları
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {uniqueCourseNames.map(
                      (courseName) => (
                        <span
                          key={courseName}
                          className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-sm font-semibold text-slate-700"
                        >
                          {courseName}
                        </span>
                      )
                    )}
                  </div>
                </div>
              )}
            </section>

            <section className="registration-section mt-5 rounded-2xl border border-slate-200 p-5">
              <p className="text-sm font-black tracking-widest text-slate-500">
                ÜCRET BİLGİLERİ
              </p>

              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-sm text-slate-500">
                    Aylık Eğitim Aidatı
                  </p>
                  <p className="mt-1 text-lg font-black text-slate-900">
                    {formatEuro(monthlyFee)}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-sm text-slate-500">
                    İlk Kayıt Ücreti
                  </p>
                  <p className="mt-1 text-lg font-black text-slate-900">
                    {formatEuro(
                      registrationFee
                    )}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-sm text-slate-500">
                    Materyal Ücreti
                  </p>
                  <p className="mt-1 text-lg font-black text-slate-900">
                    {formatEuro(materialFee)}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <p className="text-sm font-bold text-emerald-700">
                    İlk Kayıt Toplamı
                  </p>
                  <p className="mt-1 text-xl font-black text-emerald-700">
                    {formatEuro(initialTotal)}
                  </p>
                </div>
              </div>

              <p className="mt-3 text-xs leading-5 text-slate-500">
                İlk kayıt toplamı; aylık eğitim
                aidatı, kayıt ücreti ve materyal
                ücretinin toplamıdır.
              </p>
            </section>

            <section className="registration-section mt-5 rounded-2xl border border-blue-200 bg-blue-50 p-5 text-sm leading-6 text-blue-950">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-black">
                  Veri Koruma Kaydı
                </p>

                <StatusPill
                  tone={
                    registrationDetails?.gdpr_consent
                      ? "success"
                      : "warning"
                  }
                >
                  {registrationDetails?.gdpr_consent
                    ? "Onay kayıtlı"
                    : "Onay bilgisi eksik"}
                </StatusPill>
              </div>

              <p className="mt-3">
                Öğrenci ve veli bilgileri,
                eğitim organizasyonu, iletişim ve
                dernek faaliyetlerinin
                yürütülmesi amacıyla işlenir.
                Ayrıntılı veri koruma
                bilgilendirmesi veliye ayrıca
                sunulur.
              </p>

              <p className="mt-3 font-semibold">
                Onay tarihi:{" "}
                {registrationDetails?.gdpr_consent
                  ? formatDate(
                      registrationDetails.gdpr_consent_date
                    )
                  : "Belirtilmemiş"}
              </p>
            </section>

            <section className="registration-section mt-5 rounded-2xl border border-slate-200 p-5">
              <p className="text-sm font-black tracking-widest text-slate-500">
                SEPA BANKA BİLGİLERİ
              </p>

              <p className="mt-2 text-sm leading-6 text-slate-600">
                Bu banka bilgileri uygulamada
                saklanmaz. Veli, yazdırılan belge
                üzerinde gerekli alanları elle
                doldurur.
              </p>

              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <div>
                  <p className="text-sm text-slate-500">
                    Banka Adı
                  </p>
                  <div className="mt-7 border-b border-slate-500" />
                </div>

                <div>
                  <p className="text-sm text-slate-500">
                    Hesap Sahibi
                  </p>
                  <div className="mt-7 border-b border-slate-500" />
                </div>

                <div>
                  <p className="text-sm text-slate-500">
                    IBAN
                  </p>
                  <div className="mt-7 border-b border-slate-500" />
                </div>

                <div>
                  <p className="text-sm text-slate-500">
                    BIC
                  </p>
                  <div className="mt-7 border-b border-slate-500" />
                </div>

                <div>
                  <p className="text-sm text-slate-500">
                    Mandat Referansı
                  </p>
                  <div className="mt-7 border-b border-slate-500" />
                </div>

                <div>
                  <p className="text-sm text-slate-500">
                    Alacaklı Kimlik Numarası
                  </p>
                  <div className="mt-7 border-b border-slate-500" />
                </div>
              </div>

              <p className="mt-5 text-xs leading-5 text-slate-500">
                Nihai SEPA yetkilendirme metni,
                derneğin onaylı matbu belgesine
                göre tamamlanmalıdır.
              </p>
            </section>

            <section className="registration-signature-section mt-8 border-t border-slate-300 pt-8">
              <div className="grid gap-10 sm:grid-cols-2">
                <div>
                  <div className="registration-signature-line" />

                  <p className="mt-3 text-sm font-semibold text-slate-700">
                    Yer, Tarih / Veli Adı Soyadı
                    ve İmzası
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
              <p className="font-semibold">
                {kubifo.registerInfo}
              </p>

              <p className="mt-2">
                Bu belge KUBIFO Yönetim Sistemi
                üzerinden oluşturulmuştur.
              </p>
            </footer>
          </div>
        </section>
      </div>
    </main>
  );
}