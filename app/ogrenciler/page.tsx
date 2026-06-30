import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase/admin";

type StudentRow = {
  id: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
};

type EnrollmentRow = {
  student_id: string;
  monthly_fee: number;
  is_active: boolean;
  courses: {
    name: string;
  } | null;
};

type GuardianLinkRow = {
  student_id: string;
  is_primary: boolean;
  guardians: {
    first_name: string;
    last_name: string;
  } | null;
};

type StudentsPageProps = {
  searchParams: Promise<{
    success?: string;
  }>;
};

function formatEuro(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

export default async function StudentsPage({
  searchParams,
}: StudentsPageProps) {
  const { success } = await searchParams;

  const [studentsResponse, enrollmentsResponse, guardiansResponse] =
    await Promise.all([
      supabaseAdmin
        .from("students")
        .select("id, first_name, last_name, is_active")
        .eq("is_active", true)
        .order("last_name"),

      supabaseAdmin
        .from("enrollments")
        .select("student_id, monthly_fee, is_active, courses(name)")
        .eq("is_active", true),

      supabaseAdmin
        .from("student_guardians")
        .select(
          "student_id, is_primary, guardians(first_name, last_name)"
        )
        .eq("is_primary", true),
    ]);

  const databaseError =
    studentsResponse.error ||
    enrollmentsResponse.error ||
    guardiansResponse.error;
    if (databaseError) {
  console.log(
    "[Supabase hata detayı]",
    JSON.stringify(
      {
        studentsError: studentsResponse.error
          ? {
              code: studentsResponse.error.code,
              message: studentsResponse.error.message,
              details: studentsResponse.error.details,
              hint: studentsResponse.error.hint,
            }
          : null,

        enrollmentsError: enrollmentsResponse.error
          ? {
              code: enrollmentsResponse.error.code,
              message: enrollmentsResponse.error.message,
              details: enrollmentsResponse.error.details,
              hint: enrollmentsResponse.error.hint,
            }
          : null,

        guardiansError: guardiansResponse.error
          ? {
              code: guardiansResponse.error.code,
              message: guardiansResponse.error.message,
              details: guardiansResponse.error.details,
              hint: guardiansResponse.error.hint,
            }
          : null,
      },
      null,
      2
    )
  );
}

  const studentRows = (studentsResponse.data ?? []) as StudentRow[];

  const enrollmentRows = (enrollmentsResponse.data ?? []) as unknown as EnrollmentRow[];

const guardianRows = (guardiansResponse.data ?? []) as unknown as GuardianLinkRow[];
  const enrollmentByStudentId = new Map(
    enrollmentRows.map((enrollment) => [
      enrollment.student_id,
      enrollment,
    ])
  );

  const guardianByStudentId = new Map(
    guardianRows.map((guardian) => [guardian.student_id, guardian])
  );

  const students = studentRows.map((student) => {
    const enrollment = enrollmentByStudentId.get(student.id);
    const guardian = guardianByStudentId.get(student.id);

    return {
      ...student,
      courseName: enrollment?.courses?.name ?? "Kurs bilgisi yok",
monthlyFee: enrollment?.monthly_fee ?? 0,
guardianName: guardian?.guardians
  ? `${guardian.guardians.first_name} ${guardian.guardians.last_name}`
  : "Veli bilgisi yok",
    };
  });

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col gap-5 rounded-2xl bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <Link
              href="/"
              className="text-sm font-semibold text-blue-600 hover:underline"
            >
              ← Dashboard’a dön
            </Link>

            <p className="mt-5 text-sm font-bold tracking-widest text-blue-600">
              ÖĞRENCİ YÖNETİMİ
            </p>

            <h1 className="mt-2 text-3xl font-bold">Öğrenciler</h1>

            <p className="mt-2 text-slate-500">
              Kayıtlı öğrencileri, velileri, kursları ve aidat bilgilerini
              buradan takip edeceğiz.
            </p>
          </div>

          <Link
            href="/ogrenciler/yeni"
            className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700"
          >
            + Yeni Öğrenci Ekle
          </Link>
        </header>

        {success === "1" && (
          <div className="mb-6 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800">
            <p className="font-bold">Öğrenci kaydı başarıyla oluşturuldu.</p>
            <p className="mt-1 text-sm">
              Öğrenci, veli ve kurs kaydı veritabanına eklendi.
            </p>
          </div>
        )}

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">
              Öğrenci kayıtları veritabanından alınamadı.
            </p>
            <p className="mt-1 text-sm">
              Terminaldeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="mb-6">
            <h2 className="text-2xl font-bold">Kayıtlı Öğrenciler</h2>

            <p className="mt-1 text-sm text-slate-500">
              Toplam {students.length} aktif öğrenci gösteriliyor.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 text-sm text-slate-500">
                  <th className="pb-3 font-semibold">Öğrenci</th>
                  <th className="pb-3 font-semibold">Veli</th>
                  <th className="pb-3 font-semibold">Kurs</th>
                  <th className="pb-3 font-semibold">Aylık Aidat</th>
                  <th className="pb-3 font-semibold">Kayıt Durumu</th>
                  <th className="pb-3 font-semibold">İşlem</th>
                </tr>
              </thead>

              <tbody>
                {students.length > 0 ? (
                  students.map((student) => (
                    <tr
                      key={student.id}
                      className="border-b border-slate-100 last:border-0"
                    >
                      <td className="py-4 font-semibold">
                        {student.first_name} {student.last_name}
                      </td>

                      <td className="py-4 text-slate-600">
                        {student.guardianName}
                      </td>

                      <td className="py-4 text-slate-600">
                        {student.courseName}
                      </td>

                      <td className="py-4 font-bold">
                        {formatEuro(student.monthlyFee)}
                      </td>

                      <td className="py-4">
                        <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-700">
                          Aktif
                        </span>
                      </td>
                      <td className="py-4">
  <Link
    href={`/ogrenciler/${student.id}`}
    className="font-semibold text-blue-600 hover:underline"
  >
    Detay
  </Link>
</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-10 text-center text-slate-500"
                    >
                      Henüz kayıtlı öğrenci yok. İlk kaydı oluşturmak için
                      “Yeni Öğrenci Ekle” butonunu kullan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}