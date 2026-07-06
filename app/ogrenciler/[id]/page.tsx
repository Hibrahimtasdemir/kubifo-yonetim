import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { restoreStudent } from "./pasife-al/actions";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  birth_date: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  inactive_at: string | null;
inactive_reason: string | null;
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

type Payment = {
  id: string;
  payment_type: string;
  payment_method: string;
  amount: number;
  payment_date: string;
  for_month: string | null;
  note: string | null;
  receipt_number: string;
  status: string;
  cancelled_at: string | null;
cancellation_reason: string | null;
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

function formatPaymentDate(date: string) {
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00`));
}

function formatPaymentMonth(date: string | null) {
  if (!date) {
    return "—";
  }

  const [year, month] = date.split("-");

  return new Intl.DateTimeFormat("tr-TR", {
    month: "long",
    year: "numeric",
  }).format(new Date(Number(year), Number(month) - 1, 1));
}

function paymentTypeLabel(paymentType: string) {
  const labels: Record<string, string> = {
    course_fee: "Kurs Aidatı",
    membership_fee: "Mitgliedschaft",
    donation: "Spende / Bağış",
    other: "Diğer",
  };

  return labels[paymentType] ?? paymentType;
}

function paymentMethodLabel(paymentMethod: string) {
  const labels: Record<string, string> = {
    cash: "Elden",
    manual_bank: "Manuel Banka",
  };

  return labels[paymentMethod] ?? paymentMethod;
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
function getCurrentMonthStart() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");

  return `${year}-${month}-01`;
}

function formatMonthLabel(dateValue: string) {
  const [year, month] = dateValue.split("-");

  return new Intl.DateTimeFormat("tr-TR", {
    month: "long",
    year: "numeric",
  }).format(new Date(Number(year), Number(month) - 1, 1));
}

export default async function StudentDetailPage({
  params,
}: StudentDetailPageProps) {
  const currentUser = await requireAnyRole("admin", "finance");

  const isAdmin = currentUser.role === "admin";

  const { id } = await params;

  const [
  studentResponse,
  enrollmentResponse,
  guardianResponse,
  paymentsResponse,
] = await Promise.all([
      supabaseAdmin
        .from("students")
        .select(
          "id, first_name, last_name, birth_date, notes, is_active, inactive_at, inactive_reason, created_at"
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

            supabaseAdmin
      .from("payments")
      .select(
        "id, payment_type, payment_method, amount, payment_date, for_month, note, receipt_number, status, cancelled_at, cancellation_reason"
      )
      .eq("student_id", id)
      .order("payment_date", { ascending: false })
      .order("created_at", { ascending: false }),
    ]);

  if (studentResponse.error || !studentResponse.data) {
    notFound();
  }

  const student = studentResponse.data as Student;

  const enrollment = enrollmentResponse.data as unknown as Enrollment | null;

  const guardianLink =
    guardianResponse.data as unknown as GuardianLink | null;

  const guardian = guardianLink?.guardians;
  const payments = (paymentsResponse.data ?? []) as Payment[];
  const currentMonth = getCurrentMonthStart();

const monthlyFee = enrollment ? Number(enrollment.monthly_fee) : 0;

const paidAmountForCurrentMonth = payments
  .filter(
    (payment) =>
      payment.payment_type === "course_fee" &&
      payment.status === "posted" &&
      payment.for_month === currentMonth
  )
  .reduce((total, payment) => total + Number(payment.amount), 0);

const outstandingAmount = Math.max(
  monthlyFee - paidAmountForCurrentMonth,
  0
);

const feeStatus = !enrollment
  ? "Kurs kaydı yok"
  : paidAmountForCurrentMonth >= monthlyFee
    ? "Ödendi"
    : paidAmountForCurrentMonth > 0
      ? "Kısmi ödeme"
      : "Açık";

const feeStatusClass =
  feeStatus === "Ödendi"
    ? "bg-green-100 text-green-700"
    : feeStatus === "Kısmi ödeme"
      ? "bg-amber-100 text-amber-700"
      : feeStatus === "Açık"
        ? "bg-red-100 text-red-700"
        : "bg-slate-100 text-slate-700";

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
  href={`/ogrenciler/${student.id}/kayit-formu`}
  className="rounded-xl border border-violet-200 bg-violet-50 px-4 py-2 text-sm font-bold text-violet-700 transition hover:bg-violet-100"
>
  🖨️ Kayıt Formu
</Link>
  {isAdmin && student.is_active && (
  <Link
    href={`/ogrenciler/${student.id}/odemeler/yeni`}
    className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-emerald-700"
  >
    + Ödeme Kaydet
  </Link>
)}

  {isAdmin && (
  <Link
    href={`/ogrenciler/${student.id}/duzenle`}
    className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-blue-700"
  >
    Düzenle
  </Link>
)}
{isAdmin && student.is_active && (
  <Link
    href={`/ogrenciler/${student.id}/pasife-al`}
    className="rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-700"
  >
    Öğrenciyi Pasife Al
  </Link>
)}

{isAdmin && !student.is_active && (
  <form action={restoreStudent}>
    <input type="hidden" name="studentId" value={student.id} />

    <button
      type="submit"
      className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-emerald-700"
    >
      Yeniden Aktifleştir
    </button>
  </form>
)}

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
        {!student.is_active && (
  <section className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
    <p className="text-sm font-bold tracking-widest text-amber-700">
      PASİF ÖĞRENCİ
    </p>

    <p className="mt-2 text-lg font-bold">
      Bu öğrenci aktif kayıt listesinden arşivlenmiştir.
    </p>

    <p className="mt-2 text-sm leading-6">
      Ayrılma tarihi:{" "}
      <span className="font-bold">{formatDate(student.inactive_at)}</span>
    </p>

    <p className="mt-1 text-sm leading-6">
      Neden:{" "}
      <span className="font-bold">
        {student.inactive_reason || "Belirtilmemiş"}
      </span>
    </p>
  </section>
)}
        <section className="mb-6 rounded-2xl border border-blue-100 bg-white p-6 shadow-sm">
  <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
    <div>
      <p className="text-sm font-bold tracking-widest text-blue-600">
        BU AYKİ AİDAT DURUMU
      </p>

      <h2 className="mt-1 text-2xl font-bold">
        {formatMonthLabel(currentMonth)} Aidatı
      </h2>

      <p className="mt-2 text-sm text-slate-500">
        Öğrencinin güncel kurs aidatı ve bu ay için kaydedilmiş ödeme durumu.
      </p>
    </div>

    <span
      className={`w-fit rounded-full px-4 py-2 text-sm font-bold ${feeStatusClass}`}
    >
      {feeStatus}
    </span>
  </div>

  {enrollment ? (
    <div className="mt-6 grid gap-4 sm:grid-cols-3">
      <div className="rounded-xl bg-slate-50 p-4">
        <p className="text-sm text-slate-500">Aylık Aidat</p>
        <p className="mt-2 text-2xl font-bold">
          {formatEuro(monthlyFee)}
        </p>
      </div>

      <div className="rounded-xl bg-green-50 p-4">
        <p className="text-sm text-green-700">Bu Ay Ödenen</p>
        <p className="mt-2 text-2xl font-bold text-green-700">
          {formatEuro(paidAmountForCurrentMonth)}
        </p>
      </div>

      <div className="rounded-xl bg-red-50 p-4">
        <p className="text-sm text-red-700">Açık Tutar</p>
        <p className="mt-2 text-2xl font-bold text-red-700">
          {formatEuro(outstandingAmount)}
        </p>
      </div>
    </div>
  ) : (
    <p className="mt-5 rounded-xl bg-slate-50 p-4 text-slate-600">
      Bu öğrenci için aktif kurs kaydı olmadığı için aidat durumu
      hesaplanamıyor.
    </p>
  )}
</section>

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
<section className="mt-6 rounded-2xl bg-white p-6 shadow-sm">
  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
    <div>
      <p className="text-sm font-bold tracking-widest text-blue-600">
        ÖDEME GEÇMİŞİ
      </p>

      <h2 className="mt-1 text-2xl font-bold">Kayıtlı Ödemeler</h2>

      <p className="mt-1 text-sm text-slate-500">
        Elden ve manuel banka olarak kaydedilen tüm ödeme hareketleri.
      </p>
    </div>

    {student.is_active ? (
  <Link
    href={`/ogrenciler/${student.id}/odemeler/yeni`}
    className="rounded-xl bg-emerald-600 px-4 py-2 text-center text-sm font-bold text-white transition hover:bg-emerald-700"
  >
    + Yeni Ödeme
  </Link>
) : (
  <span className="rounded-xl bg-slate-100 px-4 py-2 text-center text-sm font-bold text-slate-500">
    Pasif öğrenciye ödeme eklenemez
  </span>
)}
  </div>

  <div className="mt-6 overflow-x-auto">
    <table className="w-full min-w-[850px] border-collapse text-left">
      <thead>
        <tr className="border-b border-slate-200 text-sm text-slate-500">
          <th className="pb-3 font-semibold">Tarih</th>
          <th className="pb-3 font-semibold">Tür</th>
          <th className="pb-3 font-semibold">Yöntem</th>
          <th className="pb-3 font-semibold">Aidat Ayı</th>
          <th className="pb-3 font-semibold">Tutar</th>
          <th className="pb-3 font-semibold">Makbuz No</th>
          <th className="pb-3 font-semibold">Durum</th>
          <th className="pb-3 font-semibold">İşlem</th>
        </tr>
      </thead>

      <tbody>
        {payments.length > 0 ? (
          payments.map((payment) => (
            <tr
              key={payment.id}
              className="border-b border-slate-100 last:border-0"
            >
              <td className="py-4 text-slate-600">
                {formatPaymentDate(payment.payment_date)}
              </td>

              <td className="py-4 font-semibold">
                {paymentTypeLabel(payment.payment_type)}
              </td>

              <td className="py-4 text-slate-600">
                {paymentMethodLabel(payment.payment_method)}
              </td>

              <td className="py-4 text-slate-600">
                {formatPaymentMonth(payment.for_month)}
              </td>

              <td className="py-4 font-bold">
                {formatEuro(payment.amount)}
              </td>

              <td className="py-4 font-mono text-sm text-slate-600">
                {payment.receipt_number}
              </td>

              <td className="py-4">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    payment.status === "posted"
                      ? "bg-green-100 text-green-700"
                      : "bg-red-100 text-red-700"
                  }`}
                >
                  {payment.status === "posted" ? "Kaydedildi" : "İptal edildi"}
                </span>
              </td>
              <td className="py-4">
  {payment.status === "posted" ? (
    <Link
      href={`/ogrenciler/${student.id}/odemeler/${payment.id}/iptal`}
      className="font-semibold text-red-600 hover:underline"
    >
      İptal Et
    </Link>
  ) : (
    <div>
      <span className="text-sm font-semibold text-slate-500">
        İptal edildi
      </span>

      {payment.cancellation_reason && (
        <p className="mt-1 max-w-xs text-xs text-slate-500">
          {payment.cancellation_reason}
        </p>
      )}
    </div>
  )}
</td>
            </tr>
            
          ))
        ) : (
          <tr>
            <td
              colSpan={8}
              className="py-10 text-center text-slate-500"
            >
              Bu öğrenci için henüz ödeme kaydı bulunmuyor.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  </div>
</section>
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