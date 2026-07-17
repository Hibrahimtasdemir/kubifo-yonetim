import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";
import DeleteStudentActionButton from "@/components/DeleteStudentActionButton";
import { archiveStudentInstead, deleteStudentPermanently,} from "./actions";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
  inactive_at: string | null;
  inactive_reason: string | null;
};

type DeleteStudentPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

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

export default async function DeleteStudentPage({
  params,
  searchParams,
}: DeleteStudentPageProps) {
  await requireAnyRole("admin");

  const { id } = await params;
  const { error: formError } =
    await searchParams;

  const [
    studentResponse,
    paymentsResponse,
    attendanceResponse,
    enrollmentsResponse,
    guardianLinksResponse,
    registrationDetailsResponse,
    courseSelectionsResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select(
        "id, first_name, last_name, is_active, inactive_at, inactive_reason"
      )
      .eq("id", id)
      .maybeSingle(),

    supabaseAdmin
      .from("payments")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", id),

    supabaseAdmin
      .from("attendance_records")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", id),

    supabaseAdmin
      .from("enrollments")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", id),

    supabaseAdmin
      .from("student_guardians")
      .select("student_id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", id),

    supabaseAdmin
      .from(
        "student_registration_details"
      )
      .select("student_id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", id),

    supabaseAdmin
      .from(
        "student_course_selections"
      )
      .select("student_id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", id),
  ]);

  if (studentResponse.error) {
    console.error(
      "[Öğrenci silme sayfası öğrenci hatası]",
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

  const databaseError =
    paymentsResponse.error ||
    attendanceResponse.error ||
    enrollmentsResponse.error ||
    guardianLinksResponse.error ||
    registrationDetailsResponse.error ||
    courseSelectionsResponse.error;

  if (databaseError) {
    console.error(
      "[Öğrenci silme sayfası bağlı kayıt hatası]",
      {
        paymentsError:
          paymentsResponse.error,
        attendanceError:
          attendanceResponse.error,
        enrollmentsError:
          enrollmentsResponse.error,
        guardianLinksError:
          guardianLinksResponse.error,
        registrationDetailsError:
          registrationDetailsResponse.error,
        courseSelectionsError:
          courseSelectionsResponse.error,
      }
    );
  }

  const paymentCount =
    paymentsResponse.count ?? 0;

  const attendanceCount =
    attendanceResponse.count ?? 0;

  const enrollmentCount =
    enrollmentsResponse.count ?? 0;

  const guardianLinkCount =
    guardianLinksResponse.count ?? 0;

  const registrationDetailCount =
    registrationDetailsResponse.count ?? 0;

  const courseSelectionCount =
    courseSelectionsResponse.count ?? 0;

  const removableRelationCount =
    enrollmentCount +
    guardianLinkCount +
    registrationDetailCount +
    courseSelectionCount;

  const hasProtectedHistory =
    paymentCount > 0 ||
    attendanceCount > 0;

  const canDeletePermanently =
    !databaseError &&
    !hasProtectedHistory;

  const studentName =
    `${student.first_name} ${student.last_name}`.trim();

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          eyebrow="GÜVENLİ SİLME KONTROLÜ"
          title={studentName}
          description="Kalıcı silmeden önce finansal geçmiş, yoklama ve öğrenciye bağlı diğer kayıtlar kontrol edilir."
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
              İşlem tamamlanamadı.
            </p>
            <p className="mt-1 text-sm">
              {formError}
            </p>
          </div>
        )}

        {databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900"
          >
            <p className="font-black">
              Bağlı kayıtlar güvenli biçimde
              kontrol edilemedi.
            </p>
            <p className="mt-2 text-sm leading-6">
              Kontrol tamamlanamadığı için
              kalıcı silme ve arşivleme işlemleri
              engellendi. Terminal mesajını
              kontrol et.
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="ÖDEME KAYDI"
            value={paymentCount.toString()}
            description="Finans ve makbuz geçmişi"
            tone={
              paymentCount > 0
                ? "red"
                : "emerald"
            }
          />

          <StatCard
            title="YOKLAMA KAYDI"
            value={attendanceCount.toString()}
            description="Sınıf yoklama geçmişi"
            tone={
              attendanceCount > 0
                ? "red"
                : "emerald"
            }
          />

          <StatCard
            title="EĞİTİM KAYDI"
            value={enrollmentCount.toString()}
            description="Geçmiş ve aktif sınıf bağlantıları"
            tone={
              enrollmentCount > 0
                ? "amber"
                : "slate"
            }
          />

          <StatCard
            title="DİĞER BAĞLANTILAR"
            value={(
              guardianLinkCount +
              registrationDetailCount +
              courseSelectionCount
            ).toString()}
            description="Veli, kayıt formu ve eğitim seçimleri"
            tone={
              removableRelationCount > 0
                ? "amber"
                : "slate"
            }
          />
        </section>

        {databaseError ? (
          <SectionCard
            eyebrow="İŞLEM ENGELLENDİ"
            title="Kayıt kontrolü tamamlanamadı"
            description="Silme veya arşivleme yapmadan önce tüm bağlı kayıtların doğrulanması gerekir."
          >
            <EmptyState
              title="Veritabanı kontrolü gerekli"
              description="Terminaldeki sorgu hatası düzeltildikten sonra bu sayfayı yeniden aç."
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
        ) : canDeletePermanently ? (
          <SectionCard
            eyebrow="KALICI SİLME MÜMKÜN"
            title="Bu öğrenci tamamen silinebilir"
            description="Ödeme ve yoklama geçmişi bulunmadığı için öğrenci kaydı sistemden kalıcı olarak kaldırılabilir."
            actions={
              <StatusPill tone="danger">
                Geri alınamaz
              </StatusPill>
            }
          >
            <div className="rounded-2xl border-2 border-red-200 bg-red-50 p-5 text-red-900">
              <p className="font-black">
                Dikkat: Bu işlem geri alınamaz.
              </p>
              <p className="mt-2 text-sm leading-6">
                Öğrenci kaydıyla birlikte{" "}
                {removableRelationCount} adet
                silinebilir veli, eğitim veya
                kayıt formu bağlantısı da
                temizlenir.
              </p>
            </div>

            <form
              action={
                deleteStudentPermanently
              }
              className="mt-6 space-y-5"
            >
              <input
                type="hidden"
                name="studentId"
                value={student.id}
              />

              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <input
                  type="checkbox"
                  name="confirmDelete"
                  value="yes"
                  required
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500"
                />

                <span>
                  <span className="block font-bold text-slate-900">
                    Doğru öğrenciyi seçtiğimi
                    onaylıyorum.
                  </span>
                  <span className="mt-1 block text-sm leading-6 text-slate-600">
                    {studentName} adlı öğrencinin
                    ve silinebilir tüm bağlı
                    kayıtlarının kalıcı olarak
                    kaldırılacağını biliyorum.
                  </span>
                </span>
              </label>

              <div>
                <label
                  htmlFor="deleteConfirmationText"
                  className="mb-2 block text-sm font-bold text-slate-800"
                >
                  Onaylamak için SİL yaz *
                </label>

                <input
                  id="deleteConfirmationText"
                  name="deleteConfirmationText"
                  required
                  autoComplete="off"
                  placeholder="SİL"
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 uppercase outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-100"
                />
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
                <Link
                  href={`/ogrenciler/${student.id}`}
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  Vazgeç
                </Link>

                <DeleteStudentActionButton mode="delete" />
              </div>
            </form>
          </SectionCard>
        ) : student.is_active ? (
          <SectionCard
            eyebrow="KALICI SİLME ENGELLENDİ"
            title="Geçmiş kayıtlar korunmalıdır"
            description="Ödeme veya yoklama geçmişi bulunan öğrenciler kalıcı olarak silinemez. Bunun yerine öğrenci pasife alınır."
            actions={
              <StatusPill tone="warning">
                Arşivleme gerekli
              </StatusPill>
            }
          >
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
              <p className="font-black">
                Neden kalıcı silinemez?
              </p>
              <p className="mt-2 text-sm leading-6">
                Bu öğrenciye ait{" "}
                {paymentCount} ödeme ve{" "}
                {attendanceCount} yoklama kaydı
                bulunuyor. Finansal ve dönemsel
                geçmişin bütünlüğü için bu
                kayıtlar korunmalıdır.
              </p>
            </div>

            <form
              action={archiveStudentInstead}
              className="mt-6 space-y-5"
            >
              <input
                type="hidden"
                name="studentId"
                value={student.id}
              />

              <div>
                <label
                  htmlFor="inactiveReason"
                  className="mb-2 block text-sm font-bold text-slate-800"
                >
                  Pasife Alma Nedeni *
                </label>

                <textarea
                  id="inactiveReason"
                  name="inactiveReason"
                  rows={5}
                  required
                  minLength={10}
                  maxLength={500}
                  defaultValue="Dönem sonu / dernek ilişiği sona erdi."
                  className="w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
                />

                <p className="mt-2 text-xs text-slate-500">
                  En az 10, en fazla 500
                  karakter.
                </p>
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <input
                  type="checkbox"
                  name="confirmArchive"
                  value="yes"
                  required
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                />

                <span>
                  <span className="block font-bold text-slate-900">
                    Öğrencinin pasife alınmasını
                    onaylıyorum.
                  </span>
                  <span className="mt-1 block text-sm leading-6 text-slate-600">
                    Geçmiş kayıtlar korunacak ve
                    aktif eğitim kaydı
                    sonlandırılacaktır.
                  </span>
                </span>
              </label>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
                <Link
                  href={`/ogrenciler/${student.id}`}
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  Vazgeç
                </Link>

                <DeleteStudentActionButton mode="archive" />
              </div>
            </form>
          </SectionCard>
        ) : (
          <SectionCard
            eyebrow="ÖĞRENCİ ARŞİVİ"
            title="Öğrenci zaten pasif durumda"
            description="Kalıcı silme, öğrencinin korunan ödeme veya yoklama geçmişi nedeniyle kullanılamaz."
            actions={
              <StatusPill tone="warning">
                Pasif öğrenci
              </StatusPill>
            }
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-black tracking-wider text-slate-500">
                  AYRILMA TARİHİ
                </p>
                <p className="mt-2 font-bold">
                  {formatDate(
                    student.inactive_at
                  )}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-black tracking-wider text-slate-500">
                  PASİFE ALMA NEDENİ
                </p>
                <p className="mt-2 font-bold">
                  {student.inactive_reason ||
                    "Belirtilmemiş"}
                </p>
              </div>
            </div>
          </SectionCard>
        )}
      </div>
    </main>
  );
}