import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { restoreStudent } from "./pasife-al/actions";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import ToastNotification from "@/components/ui/ToastNotification";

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
function getStudentSuccessMessage(success?: string) {
  const messages: Record<string, string> = {
    "student-created": "Öğrenci kaydı başarıyla oluşturuldu.",
    "student-updated": "Öğrenci bilgileri başarıyla güncellendi.",
    "class-course-updated": "Sınıf / kurs kaydı güncellendi.",
    "student-deactivated": "Öğrenci pasife alındı.",
    "student-archived": "Öğrenci arşive alındı.",
    "student-restored": "Öğrenci yeniden aktifleştirildi.",
    "payment-created": "Ödeme başarıyla kaydedildi.",
"payment-cancelled": "Ödeme başarıyla iptal edildi.",
  };

  return success ? messages[success] : null;
}
export default async function StudentDetailPage({
  params,
  searchParams,
}: StudentDetailPageProps) {
  const currentUser = await requireAnyRole("admin", "finance");

  const isAdmin = currentUser.role === "admin";

  const { id } = await params;
  const { success } = await searchParams;
  const successMessage = getStudentSuccessMessage(success);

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

        type DetailCardTone =
  | "slate"
  | "brand"
  | "blue"
  | "emerald"
  | "red"
  | "amber"
  | "violet";

const studentFullName = `${student.first_name} ${student.last_name}`.trim();

const currentMonthAidatCards: {
  title: string;
  value: string;
  description: string;
  tone: DetailCardTone;
}[] = [
  {
    title: "AYLIK AİDAT",
    value: enrollment ? formatEuro(monthlyFee) : "—",
    description: enrollment ? "Aktif kurs kaydındaki aylık aidat" : "Aktif kurs kaydı yok",
    tone: "brand",
  },
  {
    title: "BU AY ÖDENEN",
    value: formatEuro(paidAmountForCurrentMonth),
    description: `${formatMonthLabel(currentMonth)} döneminde kaydedilen ödeme`,
    tone: "emerald",
  },
  {
    title: "AÇIK TUTAR",
    value: enrollment ? formatEuro(outstandingAmount) : "—",
    description: enrollment ? "Bu ay için kalan aidat tutarı" : "Aidat hesaplanamadı",
    tone: outstandingAmount > 0 ? "red" : "emerald",
  },
];

const studentInfoCards: {
  title: string;
  value: string;
  description: string;
  tone: DetailCardTone;
}[] = [
  {
    title: "ÖĞRENCİ DURUMU",
    value: student.is_active ? "Aktif" : "Pasif",
    description: student.is_active
      ? "Öğrenci aktif kayıt listesinde"
      : "Öğrenci arşivlenmiş durumda",
    tone: student.is_active ? "emerald" : "slate",
  },
  {
    title: "KURS DURUMU",
    value: enrollment ? "Aktif kurs var" : "Kurs yok",
    description: enrollment?.courses?.name ?? "Aktif kurs kaydı bulunamadı",
    tone: enrollment ? "blue" : "amber",
  },
  {
    title: "ÖDEME KAYDI",
    value: payments.length.toString(),
    description: "Bu öğrenciye ait toplam ödeme hareketi",
    tone: "violet",
  },
];

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-[1200px]">
        <PageHeader
  eyebrow="ÖĞRENCİ PROFİLİ"
  title={studentFullName}
  description="Öğrenci, veli, kurs, aidat ve ödeme geçmişi bilgileri."
  actions={
    <div className="flex flex-wrap justify-end gap-2">
      <Link
        href={`/ogrenciler/${student.id}/kayit-formu`}
        className="inline-flex h-11 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 text-sm font-bold text-violet-700 transition hover:bg-violet-100"
      >
        Kayıt Formu
      </Link>

      {isAdmin && student.is_active && (
        <Link
          href={`/ogrenciler/${student.id}/odemeler/yeni`}
          className="inline-flex h-11 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition hover:bg-emerald-700"
        >
          + Ödeme Kaydet
        </Link>
      )}

      {isAdmin && (
        <Link
          href={`/ogrenciler/${student.id}/duzenle`}
          className="inline-flex h-11 items-center justify-center rounded-xl bg-blue-600 px-4 text-sm font-bold text-white transition hover:bg-blue-700"
        >
          Düzenle
        </Link>
      )}
      {isAdmin && student.is_active && (
  <Link
    href={`/ogrenciler/${student.id}/sinif-kurs`}
    className="inline-flex h-11 items-center justify-center rounded-xl bg-sky-600 px-4 text-sm font-bold text-white transition hover:bg-sky-700"
  >
    Sınıf / Kurs Yönet
  </Link>
)}

      {isAdmin && student.is_active && (
        <Link
          href={`/ogrenciler/${student.id}/pasife-al`}
          className="inline-flex h-11 items-center justify-center rounded-xl bg-red-600 px-4 text-sm font-bold text-white transition hover:bg-red-700"
        >
          Pasife Al
        </Link>
      )}
      {isAdmin && (
  <Link
    href={`/ogrenciler/${student.id}/sil`}
    className="inline-flex h-11 items-center justify-center rounded-xl bg-rose-700 px-4 text-sm font-bold text-white transition hover:bg-rose-800"
  >
    Sil / Kontrol Et
  </Link>
)}

      {isAdmin && !student.is_active && (
        <form action={restoreStudent}>
          <input type="hidden" name="studentId" value={student.id} />

          <button
            type="submit"
            className="inline-flex h-11 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition hover:bg-emerald-700"
          >
            Yeniden Aktifleştir
          </button>
        </form>
      )}
    </div>
  }
/>
{successMessage && (
  <ToastNotification
    key={success}
    type="success"
    title={successMessage}
    description={
      success === "student-created"
        ? "Öğrenci, veli, kurs ve sınıf bilgileri başarıyla kaydedildi."
        : success === "student-updated"
          ? "Öğrenci, veli, kurs, sınıf ve aidat bilgileri güncellendi."
          : success === "class-course-updated"
            ? "Yeni aktif sınıf, kurs ve aidat bilgisi öğrenci profiline yansıtıldı."
            : success === "student-archived"
              ? "Öğrenci aktif listeden çıkarıldı ve geçmiş kayıtları korunarak arşive alındı."
              : success === "payment-created"
                ? "Ödeme hareketi öğrenci hesabına işlendi ve makbuz oluşturuldu."
                : success === "payment-cancelled"
                  ? "Ödeme hareketi silinmeden iptal edildi ve finans kayıtlarına yansıtıldı."
                  : undefined
    }
  />
)}
<section className="mb-8 grid gap-5 md:grid-cols-3">
  {studentInfoCards.map((card) => (
    <StatCard
      key={card.title}
      title={card.title}
      value={card.value}
      description={card.description}
      tone={card.tone}
    />
  ))}
</section>
     {!student.is_active && (
  <section className="mb-8 rounded-3xl border border-amber-200 bg-amber-50 p-6 text-amber-950 shadow-sm">
    <p className="text-sm font-black tracking-widest text-amber-700">
      PASİF ÖĞRENCİ
    </p>

    <p className="mt-2 text-xl font-black">
      Bu öğrenci aktif kayıt listesinden arşivlenmiştir.
    </p>

    <div className="mt-4 grid gap-3 md:grid-cols-2">
      <div className="rounded-2xl bg-white/60 p-4">
        <p className="text-sm text-amber-700">Ayrılma tarihi</p>
        <p className="mt-1 font-bold">{formatDate(student.inactive_at)}</p>
      </div>

      <div className="rounded-2xl bg-white/60 p-4">
        <p className="text-sm text-amber-700">Neden</p>
        <p className="mt-1 font-bold">
          {student.inactive_reason || "Belirtilmemiş"}
        </p>
      </div>
    </div>
  </section>
)}
      <SectionCard
  className="mb-8"
  eyebrow="BU AYKİ AİDAT DURUMU"
  title={`${formatMonthLabel(currentMonth)} Aidatı`}
  description="Öğrencinin güncel kurs aidatı ve bu ay için kaydedilmiş ödeme durumu."
  actions={
    <span
      className={`inline-flex rounded-full px-4 py-2 text-sm font-bold ${feeStatusClass}`}
    >
      {feeStatus}
    </span>
  }
>
  {enrollment ? (
    <div className="grid gap-5 sm:grid-cols-3">
      {currentMonthAidatCards.map((card) => (
        <StatCard
          key={card.title}
          title={card.title}
          value={card.value}
          description={card.description}
          tone={card.tone}
        />
      ))}
    </div>
  ) : (
    <EmptyState
      title="Aktif kurs kaydı yok"
      description="Bu öğrenci için aktif kurs kaydı olmadığı için aidat durumu hesaplanamıyor."
      action={
        isAdmin ? (
          <Link
            href={`/ogrenciler/${student.id}/sinif-kurs`}
            className="inline-flex rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700"
          >
            Kurs Kaydı Oluştur
          </Link>
        ) : null
      }
    />
  )}
</SectionCard>

       <div className="grid gap-6 lg:grid-cols-2">
  <SectionCard eyebrow="ÖĞRENCİ BİLGİLERİ" title="Temel Bilgiler">
    <dl className="space-y-4">
      <div className="border-b border-slate-100 pb-4">
        <dt className="text-sm text-slate-500">Ad Soyad</dt>
        <dd className="mt-1 font-semibold">{studentFullName}</dd>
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
  </SectionCard>

  <SectionCard eyebrow="VELİ BİLGİLERİ" title="Birincil Veli">
    {guardian ? (
      <dl className="space-y-4">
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
      <EmptyState
        title="Veli bilgisi bulunamadı"
        description="Bu öğrenci için birincil veli bilgisi kaydedilmemiş."
      />
    )}
  </SectionCard>

  <SectionCard eyebrow="KURS VE AİDAT" title="Aktif Kurs Bilgisi">
    {enrollment ? (
      <dl className="space-y-4">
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
          <dt className="text-sm text-slate-500">Kurs Başlangıç Tarihi</dt>
          <dd className="mt-1 font-semibold">
            {formatDate(enrollment.start_date)}
          </dd>
        </div>
      </dl>
    ) : (
      <EmptyState
        title="Aktif kurs kaydı yok"
        description="Bu öğrenci için aktif kurs kaydı bulunamadı."
      />
    )}
  </SectionCard>

  <SectionCard eyebrow="NOTLAR" title="Ek Bilgiler">
    <p className="whitespace-pre-wrap leading-7 text-slate-700">
      {student.notes || "Bu öğrenci için ek not bulunmuyor."}
    </p>
  </SectionCard>
</div>
<SectionCard
  className="mt-8"
  eyebrow="ÖDEME GEÇMİŞİ"
  title="Kayıtlı Ödemeler"
  description="Elden ve manuel banka olarak kaydedilen tüm ödeme hareketleri."
  actions={
    student.is_active ? (
      <Link
        href={`/ogrenciler/${student.id}/odemeler/yeni`}
        className="inline-flex h-11 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition hover:bg-emerald-700"
      >
        + Yeni Ödeme
      </Link>
    ) : (
      <span className="rounded-xl bg-slate-100 px-4 py-2 text-center text-sm font-bold text-slate-500">
        Pasif öğrenciye ödeme eklenemez
      </span>
    )
  }
>
  {payments.length > 0 ? (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[950px] border-collapse text-left">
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
          {payments.map((payment) => (
            <tr
              key={payment.id}
              className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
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

              <td className="py-4 font-bold">{formatEuro(payment.amount)}</td>

              <td className="py-4">
                <Link
                  href={`/odemeler/${payment.id}`}
                  className="font-mono text-sm font-bold text-blue-600 hover:underline"
                >
                  {payment.receipt_number}
                </Link>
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
                <div className="flex flex-col gap-2">
                  <Link
                    href={`/odemeler/${payment.id}`}
                    className="text-sm font-bold text-blue-600 hover:underline"
                  >
                    Makbuzu Aç
                  </Link>

                  {payment.status === "posted" ? (
                    <Link
                      href={`/ogrenciler/${student.id}/odemeler/${payment.id}/iptal`}
                      className="text-sm font-bold text-red-600 hover:underline"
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
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <EmptyState
      title="Ödeme kaydı bulunamadı"
      description="Bu öğrenci için henüz ödeme kaydı bulunmuyor."
      action={
        student.is_active ? (
          <Link
            href={`/ogrenciler/${student.id}/odemeler/yeni`}
            className="inline-flex rounded-xl bg-emerald-600 px-5 py-3 font-bold text-white transition hover:bg-emerald-700"
          >
            + Yeni Ödeme
          </Link>
        ) : null
      }
    />
  )}
</SectionCard>
        <div className="mt-8 flex justify-end">
  <Link
    href="/ogrenciler"
    className="inline-flex h-11 items-center justify-center rounded-xl bg-slate-800 px-5 text-sm font-bold text-white transition hover:bg-slate-900"
  >
    Öğrenci Listesine Dön
  </Link>
</div>
      </div>
    </main>
  );
}