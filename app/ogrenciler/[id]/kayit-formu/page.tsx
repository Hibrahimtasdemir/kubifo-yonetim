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
  } | null;
};

type StudentRegistrationFormPageProps = {
  params: Promise<{
    id: string;
  }>;
};

function formatDate(dateValue: string | null) {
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

function formatEuro(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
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

export default async function StudentRegistrationFormPage({
  params,
}: StudentRegistrationFormPageProps) {
  await requireAnyRole("admin", "finance");

  const { id } = await params;

  const [
    studentResponse,
    enrollmentResponse,
    guardianResponse,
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
        "relationship, guardians(first_name, last_name, phone, email)"
      )
      .eq("student_id", id)
      .eq("is_primary", true)
      .maybeSingle(),
  ]);

  if (studentResponse.error || !studentResponse.data) {
    notFound();
  }

  const student = studentResponse.data as Student;

  const enrollment =
    enrollmentResponse.data as unknown as Enrollment | null;

  const guardianLink =
    guardianResponse.data as unknown as GuardianLink | null;

  const guardian = guardianLink?.guardians;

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
              Veli kontrolü ve imza için yazdırılabilir öğrenci kayıt formu.
            </p>
          </div>

          <PrintStudentRegistrationButton />
        </header>

        <section className="print-document student-registration-document overflow-hidden rounded-3xl bg-white shadow-sm">
          <div className="registration-top border-b border-slate-200 bg-slate-50 p-6 md:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-2xl font-black text-white">
                  K
                </div>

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
                  {formatDate(student.created_at)}
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 md:p-8">
            <div className="registration-section border-b border-slate-200 pb-6">
              <p className="text-sm font-bold tracking-widest text-blue-600">
                ÖĞRENCİ KAYIT FORMU
              </p>

              <h1 className="mt-2 text-3xl font-bold">
                {student.first_name} {student.last_name}
              </h1>

              <p className="mt-2 text-slate-500">
                Bu form, sistemde kayıtlı öğrenci ve veli bilgilerini kontrol
                etmek amacıyla hazırlanmıştır.
              </p>
            </div>

            <div className="registration-section mt-6 grid gap-5 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 p-5">
                <p className="text-sm font-bold tracking-widest text-slate-500">
                  ÖĞRENCİ BİLGİLERİ
                </p>

                <dl className="mt-4 space-y-3">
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
                </dl>
              </div>

              <div className="rounded-2xl border border-slate-200 p-5">
                <p className="text-sm font-bold tracking-widest text-slate-500">
                  VELİ BİLGİLERİ
                </p>

                {guardian ? (
                  <dl className="mt-4 space-y-3">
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
                      <dd className="mt-1 font-bold">{guardian.phone}</dd>
                    </div>

                    <div>
                      <dt className="text-sm text-slate-500">E-posta</dt>
                      <dd className="mt-1 font-bold">
                        {guardian.email ?? "Belirtilmemiş"}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <p className="mt-4 text-sm text-slate-500">
                    Veli bilgisi bulunamadı.
                  </p>
                )}
              </div>
            </div>

            <div className="registration-section mt-5 rounded-2xl border border-slate-200 p-5">
              <p className="text-sm font-bold tracking-widest text-slate-500">
                KURS VE SINIF BİLGİLERİ
              </p>

              {enrollment ? (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-sm text-slate-500">Kurs</p>
                    <p className="mt-1 font-bold">
                      {enrollment.courses?.name ?? "Belirtilmemiş"}
                    </p>
                  </div>

                  <div>
                    <p className="text-sm text-slate-500">Sınıf</p>
                    <p className="mt-1 font-bold">
                      {enrollment.classes?.name ?? "Belirtilmemiş"}
                    </p>
                  </div>

                  <div>
                    <p className="text-sm text-slate-500">Ders Zamanı</p>
                    <p className="mt-1 font-bold">
                      {formatClassTime(enrollment.classes)}
                    </p>
                  </div>

                  <div>
                    <p className="text-sm text-slate-500">Aylık Aidat</p>
                    <p className="mt-1 font-bold">
                      {formatEuro(Number(enrollment.monthly_fee))}
                    </p>
                  </div>

                  <div>
                    <p className="text-sm text-slate-500">
                      Kurs Başlangıç Tarihi
                    </p>
                    <p className="mt-1 font-bold">
                      {formatDate(enrollment.start_date)}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-sm text-slate-500">
                  Aktif kurs ve sınıf kaydı bulunamadı.
                </p>
              )}
            </div>

            <div className="registration-section mt-5 rounded-2xl bg-blue-50 p-5 text-sm leading-6 text-blue-900">
              <p className="font-bold">Bilgi Kontrolü</p>

              <p className="mt-2">
                Yukarıdaki öğrenci, veli, kurs ve sınıf bilgilerinin kontrol
                edilmesi rica olunur. Bilgilerde değişiklik olması hâlinde
                Kubifo yetkilisine bildirilmelidir.
              </p>
            </div>

            <div className="registration-signature-section mt-10 border-t border-slate-300 pt-8">
              <div className="grid gap-10 sm:grid-cols-2">
                <div>
                  <div className="registration-signature-line" />

                  <p className="mt-3 text-sm font-semibold text-slate-700">
                    Veli Adı Soyadı / İmzası
                  </p>
                </div>

                <div>
                  <div className="registration-signature-line" />

                  <p className="mt-3 text-sm font-semibold text-slate-700">
                    KUBIFO Yetkilisi / İmzası
                  </p>
                </div>
              </div>
            </div>

            <div className="registration-footer mt-8 border-t border-slate-300 pt-4 text-center text-xs text-slate-500">
              <p className="font-semibold">{kubifo.registerInfo}</p>

              <p className="mt-2">
                Bu belge KUBIFO Yönetim Sistemi üzerinden oluşturulmuştur.
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}