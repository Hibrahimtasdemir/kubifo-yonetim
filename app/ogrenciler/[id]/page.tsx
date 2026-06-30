import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  birth_date: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
};

type Enrollment = {
  monthly_fee: number;
  start_date: string;
  end_date: string | null;
  is_active: boolean;
  courses: {
    name: string;
  } | null;
};

type GuardianLink = {
  relationship: string;
  is_primary: boolean;
  guardians: {
    first_name: string;
    last_name: string;
    phone: string;
    email: string | null;
  } | null;
};

type StudentDetailPageProps = {
  params: Promise<{
    id: string;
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
  }).format(new Date(date));
}

export default async function StudentDetailPage({
  params,
}: StudentDetailPageProps) {
  const { id } = await params;

  const [studentResponse, enrollmentResponse, guardianResponse] =
    await Promise.all([
      supabaseAdmin
        .from("students")
        .select(
          "id, first_name, last_name, birth_date, notes, is_active, created_at"
        )
        .eq("id", id)
        .maybeSingle(),

      supabaseAdmin
        .from("enrollments")
        .select(
          "monthly_fee, start_date, end_date, is_active, courses(name)"
        )
        .eq("student_id", id)
        .eq("is_active", true)
        .order("start_date", { ascending: false })
        .limit(1)
        .maybeSingle(),

      supabaseAdmin
        .from("student_guardians")
        .select(
          "relationship, is_primary, guardians(first_name, last_name, phone, email)"
        )
        .eq("student_id", id)
        .eq("is_primary", true)
        .maybeSingle(),
    ]);

  if (studentResponse.error || !studentResponse.data) {
    notFound();
  }

  const student = studentResponse.data as Student;

  const enrollment = enrollmentResponse.data as unknown as Enrollment | null;

  const guardianLink =
    guardianResponse.data as unknown as GuardianLink | null;

  const guardian = guardianLink?.guardians;

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 rounded-2xl bg-white p-6 shadow-sm">
          <Link
            href="/ogrenciler"
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            ← Öğrenci listesine dön
          </Link>

          <div className="mt-6 flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-sm font-bold tracking-widest text-blue-600">
                ÖĞRENCİ PROFİLİ
              </p>

              <h1 className="mt-2 text-3xl font-bold">
                {student.first_name} {student.last_name}
              </h1>

              <p className="mt-2 text-slate-500">
                Öğrenci, veli, kurs ve aidat bilgileri.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
  <Link
    href={`/ogrenciler/${student.id}/odemeler/yeni`}
    className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-emerald-700"
  >
    + Ödeme Kaydet
  </Link>

  <Link
    href={`/ogrenciler/${student.id}/duzenle`}
    className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-blue-700"
  >
    Düzenle
  </Link>

  <span
    className={`w-fit rounded-full px-4 py-2 text-sm font-bold ${
      student.is_active
        ? "bg-green-100 text-green-700"
        : "bg-slate-200 text-slate-700"
    }`}
  >
    {student.is_active ? "Aktif öğrenci" : "Pasif öğrenci"}
  </span>
</div>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-blue-600">
              ÖĞRENCİ BİLGİLERİ
            </p>

            <dl className="mt-5 space-y-4">
              <div className="border-b border-slate-100 pb-4">
                <dt className="text-sm text-slate-500">Ad Soyad</dt>
                <dd className="mt-1 font-semibold">
                  {student.first_name} {student.last_name}
                </dd>
              </div>

              <div className="border-b border-slate-100 pb-4">
                <dt className="text-sm text-slate-500">Doğum Tarihi</dt>
                <dd className="mt-1 font-semibold">
                  {formatDate(student.birth_date)}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-slate-500">Kayıt Tarihi</dt>
                <dd className="mt-1 font-semibold">
                  {formatDate(student.created_at)}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-blue-600">
              VELİ BİLGİLERİ
            </p>

            {guardian ? (
              <dl className="mt-5 space-y-4">
                <div className="border-b border-slate-100 pb-4">
                  <dt className="text-sm text-slate-500">Veli Adı Soyadı</dt>
                  <dd className="mt-1 font-semibold">
                    {guardian.first_name} {guardian.last_name}
                  </dd>
                </div>

                <div className="border-b border-slate-100 pb-4">
                  <dt className="text-sm text-slate-500">Telefon</dt>
                  <dd className="mt-1 font-semibold">{guardian.phone}</dd>
                </div>

                <div>
                  <dt className="text-sm text-slate-500">E-posta</dt>
                  <dd className="mt-1 font-semibold">
                    {guardian.email ?? "Belirtilmemiş"}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="mt-5 text-slate-500">Veli bilgisi bulunamadı.</p>
            )}
          </section>

          <section className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-blue-600">
              KURS VE AİDAT
            </p>

            {enrollment ? (
              <dl className="mt-5 space-y-4">
                <div className="border-b border-slate-100 pb-4">
                  <dt className="text-sm text-slate-500">Kurs</dt>
                  <dd className="mt-1 font-semibold">
                    {enrollment.courses?.name ?? "Kurs bilgisi yok"}
                  </dd>
                </div>

                <div className="border-b border-slate-100 pb-4">
                  <dt className="text-sm text-slate-500">Aylık Aidat</dt>
                  <dd className="mt-1 font-semibold">
                    {formatEuro(enrollment.monthly_fee)}
                  </dd>
                </div>

                <div>
                  <dt className="text-sm text-slate-500">
                    Kurs Başlangıç Tarihi
                  </dt>
                  <dd className="mt-1 font-semibold">
                    {formatDate(enrollment.start_date)}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="mt-5 text-slate-500">
                Aktif kurs kaydı bulunamadı.
              </p>
            )}
          </section>

          <section className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-blue-600">
              NOTLAR
            </p>

            <p className="mt-5 whitespace-pre-wrap leading-7 text-slate-700">
              {student.notes || "Bu öğrenci için ek not bulunmuyor."}
            </p>
          </section>
        </div>

        <div className="mt-8 flex justify-end">
          <Link
            href="/ogrenciler"
            className="rounded-xl bg-slate-800 px-5 py-3 font-semibold text-white transition hover:bg-slate-900"
          >
            Öğrenci Listesine Dön
          </Link>
        </div>
      </div>
    </main>
  );
}