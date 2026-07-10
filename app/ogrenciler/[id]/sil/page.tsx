import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import {
  archiveStudentInstead,
  deleteStudentPermanently,
} from "./actions";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
};

type DeleteStudentPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

export default async function DeleteStudentPage({
  params,
  searchParams,
}: DeleteStudentPageProps) {
  await requireAnyRole("admin");

  const { id } = await params;
  const { error } = await searchParams;

  const [
    studentResponse,
    paymentsResponse,
    attendanceResponse,
    enrollmentsResponse,
    guardianLinksResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name, is_active")
      .eq("id", id)
      .maybeSingle(),

    supabaseAdmin
      .from("payments")
      .select("id", { count: "exact", head: true })
      .eq("student_id", id),

    supabaseAdmin
      .from("attendance_records")
      .select("id", { count: "exact", head: true })
      .eq("student_id", id),

    supabaseAdmin
      .from("enrollments")
      .select("id", { count: "exact", head: true })
      .eq("student_id", id),

    supabaseAdmin
      .from("student_guardians")
      .select("id", { count: "exact", head: true })
      .eq("student_id", id),
  ]);

  if (studentResponse.error || !studentResponse.data) {
    notFound();
  }

  const student = studentResponse.data as Student;

  const databaseError =
    paymentsResponse.error ||
    attendanceResponse.error ||
    enrollmentsResponse.error ||
    guardianLinksResponse.error;

  if (databaseError) {
    console.error("[Öğrenci silme sayfası hatası]", {
      paymentsError: paymentsResponse.error,
      attendanceError: attendanceResponse.error,
      enrollmentsError: enrollmentsResponse.error,
      guardianLinksError: guardianLinksResponse.error,
    });
  }

  const paymentCount = paymentsResponse.count ?? 0;
  const attendanceCount = attendanceResponse.count ?? 0;
  const enrollmentCount = enrollmentsResponse.count ?? 0;
  const guardianLinkCount = guardianLinksResponse.count ?? 0;

  const canDeletePermanently =
    !databaseError && paymentCount === 0 && attendanceCount === 0;

  const studentName = `${student.first_name} ${student.last_name}`.trim();

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          eyebrow="GÜVENLİ SİLME KONTROLÜ"
          title={studentName}
          description="Öğrenciyi tamamen silmeden önce ödeme, yoklama, sınıf/kurs ve veli bağlantıları kontrol edilir."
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
            <p className="font-bold">İşlem tamamlanamadı.</p>
            <p className="mt-1 text-sm">{error}</p>
          </div>
        )}

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Bağlı kayıtlar kontrol edilemedi.</p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="ÖDEME KAYDI"
            value={paymentCount.toString()}
            description="Ödeme veya makbuz geçmişi"
            tone={paymentCount > 0 ? "red" : "emerald"}
          />

          <StatCard
            title="YOKLAMA KAYDI"
            value={attendanceCount.toString()}
            description="Sınıf yoklama geçmişi"
            tone={attendanceCount > 0 ? "red" : "emerald"}
          />

          <StatCard
            title="SINIF/KURS KAYDI"
            value={enrollmentCount.toString()}
            description="Enrollment bağlantıları"
            tone={enrollmentCount > 0 ? "amber" : "slate"}
          />

          <StatCard
            title="VELİ BAĞLANTISI"
            value={guardianLinkCount.toString()}
            description="Öğrenci-veli ilişkileri"
            tone={guardianLinkCount > 0 ? "amber" : "slate"}
          />
        </section>

        {canDeletePermanently ? (
          <SectionCard
            eyebrow="TAM SİLME MÜMKÜN"
            title="Bu öğrenci tamamen silinebilir"
            description="Bu öğrencinin ödeme veya yoklama geçmişi bulunmadığı için sistemden tamamen kaldırılabilir. Veli bağlantıları ve sınıf/kurs bağlantıları da temizlenir."
          >
            <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900">
              <p className="font-black">Dikkat</p>
              <p className="mt-2 text-sm leading-6">
                Bu işlem geri alınamaz. Öğrenci kaydı, öğrenci-veli bağlantısı
                ve sınıf/kurs bağlantıları silinir.
              </p>
            </div>

            <form action={deleteStudentPermanently} className="mt-6 space-y-5">
              <input type="hidden" name="studentId" value={student.id} />

              <label className="flex gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-700">
                <input
                  type="checkbox"
                  name="confirmDelete"
                  className="mt-1 h-4 w-4 rounded border-slate-300"
                />
                <span>
                  {studentName} adlı öğrenciyi tamamen silmek istediğimi
                  onaylıyorum.
                </span>
              </label>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
                <Link
                  href={`/ogrenciler/${student.id}`}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
                >
                  Vazgeç
                </Link>

                <button
                  type="submit"
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-red-700 px-6 text-sm font-black text-white transition hover:bg-red-800"
                >
                  Öğrenciyi Tamamen Sil
                </button>
              </div>
            </form>
          </SectionCard>
        ) : (
          <SectionCard
            eyebrow="TAM SİLME ENGELLENDİ"
            title="Bu öğrenci tamamen silinemez"
            description="Ödeme veya yoklama geçmişi bulunan öğrenciler sistemden tamamen kaldırılmamalıdır. Bunun yerine öğrenci pasife alınır ve geçmiş kayıtları korunur."
          >
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
              <p className="font-black">Neden tam silinemez?</p>
              <p className="mt-2 text-sm leading-6">
                Bu öğrencinin geçmiş ödeme veya yoklama ilişkisi bulunuyor.
                Bu bilgiler finansal ve dönemsel takip için korunmalıdır.
              </p>
            </div>

            <form action={archiveStudentInstead} className="mt-6 space-y-5">
              <input type="hidden" name="studentId" value={student.id} />

              <div>
                <label
                  htmlFor="inactiveReason"
                  className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                >
                  Pasife alma nedeni
                </label>

                <textarea
                  id="inactiveReason"
                  name="inactiveReason"
                  rows={4}
                  defaultValue="Dönem sonu / dernek ilişiği sona erdi."
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
                />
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
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-amber-600 px-6 text-sm font-black text-white transition hover:bg-amber-700"
                >
                  Öğrenciyi Pasife Al
                </button>
              </div>
            </form>
          </SectionCard>
        )}
      </div>
    </main>
  );
}