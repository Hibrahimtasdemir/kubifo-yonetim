import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
};

type Enrollment = {
  student_id: string;
  class_id: string | null;
  course_id: string | null;
  monthly_fee: number | string;
  start_date: string;
  students: Student | null;
  classes: {
    id: string;
    name: string;
  } | null;
  courses: {
    id: string;
    name: string;
  } | null;
};

type Payment = {
  student_id: string | null;
  amount: number | string;
  status: string;
};

type FeeStatus = "paid" | "partial" | "unpaid";

type FeeRow = {
  studentId: string;
  studentName: string;
  className: string;
  courseName: string;
  monthlyFee: number;
  paidAmount: number;
  outstandingAmount: number;
  status: FeeStatus;
};

type AidatTakipPageProps = {
  searchParams: Promise<{
    month?: string;
    status?: string;
  }>;
};

type StatCardTone =
  | "slate"
  | "brand"
  | "blue"
  | "emerald"
  | "red"
  | "amber"
  | "violet";

function toNumber(value: number | string | null | undefined) {
  const numberValue = Number(value ?? 0);

  return Number.isFinite(numberValue) ? numberValue : 0;
}

function formatEuro(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

function getCurrentMonthStart() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");

  return `${year}-${month}-01`;
}

function isValidMonth(value: string | undefined) {
  return typeof value === "string" && /^\d{4}-\d{2}$/.test(value);
}

function normalizeMonth(value: string | undefined) {
  if (!isValidMonth(value)) {
    return getCurrentMonthStart();
  }

  return `${value}-01`;
}

function toMonthInputValue(monthStart: string) {
  return monthStart.slice(0, 7);
}

function formatMonthLabel(dateValue: string) {
  const [year, month] = dateValue.split("-");

  return new Intl.DateTimeFormat("tr-TR", {
    month: "long",
    year: "numeric",
  }).format(new Date(Number(year), Number(month) - 1, 1));
}

function statusLabel(status: FeeStatus) {
  if (status === "paid") {
    return "Ödendi";
  }

  if (status === "partial") {
    return "Kısmi ödeme";
  }

  return "Açık";
}

function statusClass(status: FeeStatus) {
  if (status === "paid") {
    return "bg-green-100 text-green-700";
  }

  if (status === "partial") {
    return "bg-amber-100 text-amber-700";
  }

  return "bg-red-100 text-red-700";
}

function isFeeStatus(value: string | undefined): value is FeeStatus {
  return value === "paid" || value === "partial" || value === "unpaid";
}

export default async function AidatTakipPage({
  searchParams,
}: AidatTakipPageProps) {
  await requireAnyRole("admin", "finance");

  const { month, status } = await searchParams;

  const selectedMonth = normalizeMonth(month);
  const selectedStatus = isFeeStatus(status) ? status : "";

  const [enrollmentsResponse, paymentsResponse] = await Promise.all([
    supabaseAdmin
      .from("enrollments")
      .select(
        "student_id, class_id, course_id, monthly_fee, start_date, students(id, first_name, last_name), classes(id, name), courses(id, name)"
      )
      .eq("is_active", true)
      .order("start_date", { ascending: false }),

    supabaseAdmin
      .from("payments")
      .select("student_id, amount, status")
      .eq("payment_type", "course_fee")
      .eq("for_month", selectedMonth),
  ]);

  const databaseError = enrollmentsResponse.error || paymentsResponse.error;

  if (databaseError) {
    console.error("[Aidat takip sayfası hatası]", {
      enrollmentsError: enrollmentsResponse.error,
      paymentsError: paymentsResponse.error,
    });
  }

  const enrollments =
    (enrollmentsResponse.data ?? []) as unknown as Enrollment[];

  const payments = (paymentsResponse.data ?? []) as Payment[];

  const paidAmountByStudentId = new Map<string, number>();

  payments
    .filter((payment) => payment.status === "posted")
    .forEach((payment) => {
      if (!payment.student_id) {
        return;
      }

      const previousAmount = paidAmountByStudentId.get(payment.student_id) ?? 0;

      paidAmountByStudentId.set(
        payment.student_id,
        previousAmount + toNumber(payment.amount)
      );
    });

  const feeRows: FeeRow[] = enrollments
    .flatMap((enrollment) => {
      if (!enrollment.students) {
        return [];
      }

      const monthlyFee = toNumber(enrollment.monthly_fee);
      const paidAmount = paidAmountByStudentId.get(enrollment.student_id) ?? 0;
      const outstandingAmount = Math.max(monthlyFee - paidAmount, 0);

      let feeStatus: FeeStatus = "unpaid";

      if (monthlyFee > 0 && paidAmount >= monthlyFee) {
        feeStatus = "paid";
      } else if (paidAmount > 0) {
        feeStatus = "partial";
      }

      return [
        {
          studentId: enrollment.student_id,
          studentName:
            `${enrollment.students.first_name} ${enrollment.students.last_name}`.trim(),
          className: enrollment.classes?.name ?? "Sınıf yok",
          courseName: enrollment.courses?.name ?? "Kurs yok",
          monthlyFee,
          paidAmount,
          outstandingAmount,
          status: feeStatus,
        },
      ];
    })
    .filter((row) => (selectedStatus ? row.status === selectedStatus : true))
    .sort((first, second) => {
      if (first.status !== second.status) {
        const order: Record<FeeStatus, number> = {
          unpaid: 1,
          partial: 2,
          paid: 3,
        };

        return order[first.status] - order[second.status];
      }

      return first.studentName.localeCompare(second.studentName, "tr-TR");
    });

  const allRows: FeeRow[] = enrollments
    .flatMap((enrollment) => {
      if (!enrollment.students) {
        return [];
      }

      const monthlyFee = toNumber(enrollment.monthly_fee);
      const paidAmount = paidAmountByStudentId.get(enrollment.student_id) ?? 0;
      const outstandingAmount = Math.max(monthlyFee - paidAmount, 0);

      let feeStatus: FeeStatus = "unpaid";

      if (monthlyFee > 0 && paidAmount >= monthlyFee) {
        feeStatus = "paid";
      } else if (paidAmount > 0) {
        feeStatus = "partial";
      }

      return [
        {
          studentId: enrollment.student_id,
          studentName:
            `${enrollment.students.first_name} ${enrollment.students.last_name}`.trim(),
          className: enrollment.classes?.name ?? "Sınıf yok",
          courseName: enrollment.courses?.name ?? "Kurs yok",
          monthlyFee,
          paidAmount,
          outstandingAmount,
          status: feeStatus,
        },
      ];
    });

  const totalExpectedAmount = allRows.reduce(
    (total, row) => total + row.monthlyFee,
    0
  );

  const totalPaidAmount = allRows.reduce(
    (total, row) => total + row.paidAmount,
    0
  );

  const totalOutstandingAmount = allRows.reduce(
    (total, row) => total + row.outstandingAmount,
    0
  );

  const paidCount = allRows.filter((row) => row.status === "paid").length;
  const partialCount = allRows.filter((row) => row.status === "partial").length;
  const unpaidCount = allRows.filter((row) => row.status === "unpaid").length;

  const summaryCards: {
    title: string;
    value: string;
    description: string;
    tone: StatCardTone;
  }[] = [
    {
      title: "BEKLENEN AİDAT",
      value: formatEuro(totalExpectedAmount),
      description: `${formatMonthLabel(selectedMonth)} toplam aidat beklentisi`,
      tone: "brand",
    },
    {
      title: "TAHSİL EDİLEN",
      value: formatEuro(totalPaidAmount),
      description: `${paidCount} öğrenci aidatını tamamladı`,
      tone: "emerald",
    },
    {
      title: "AÇIK TUTAR",
      value: formatEuro(totalOutstandingAmount),
      description: `${unpaidCount + partialCount} öğrencide açık veya kısmi aidat var`,
      tone: totalOutstandingAmount > 0 ? "red" : "emerald",
    },
    {
      title: "TAKİP EDİLEN ÖĞRENCİ",
      value: allRows.length.toString(),
      description: "Aktif sınıf/kurs kaydı bulunan öğrenciler",
      tone: "blue",
    },
  ];

  const statusCards: {
    title: string;
    value: string;
    description: string;
    tone: StatCardTone;
  }[] = [
    {
      title: "ÖDENEN",
      value: paidCount.toString(),
      description: "Bu ay aidatını tamamlayanlar",
      tone: "emerald",
    },
    {
      title: "KISMİ",
      value: partialCount.toString(),
      description: "Eksik ödeme bulunanlar",
      tone: "amber",
    },
    {
      title: "AÇIK",
      value: unpaidCount.toString(),
      description: "Henüz ödeme kaydı olmayanlar",
      tone: "red",
    },
  ];

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow="AİDAT TAKİP MERKEZİ"
          title={`${formatMonthLabel(selectedMonth)} Aidat Durumu`}
          description="Aktif öğrencilerin aylık kurs aidatlarını, tahsil edilen tutarları ve açık kalan aidatları tek ekrandan takip et."
          actions={
            <div className="flex flex-wrap justify-end gap-2">
              <Link
                href="/odemeler/yeni"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition hover:bg-emerald-700"
              >
                + Ödeme Kaydet
              </Link>

              <Link
                href="/odemeler"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-sky-600 px-4 text-sm font-bold text-white transition hover:bg-sky-700"
              >
                Ödeme Hareketleri
              </Link>
            </div>
          }
        />

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Aidat verileri alınamadı.</p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map((card) => (
            <StatCard
              key={card.title}
              title={card.title}
              value={card.value}
              description={card.description}
              tone={card.tone}
            />
          ))}
        </section>

        <section className="mb-8 grid gap-5 md:grid-cols-3">
          {statusCards.map((card) => (
            <StatCard
              key={card.title}
              title={card.title}
              value={card.value}
              description={card.description}
              tone={card.tone}
            />
          ))}
        </section>

        <SectionCard
          eyebrow="FİLTRE"
          title="Aidat Listesi"
          description="Ay ve ödeme durumuna göre öğrencileri filtrele."
        >
          <form
            action="/aidat-takip"
            className="mb-6 rounded-3xl border border-slate-200 bg-slate-50 p-4"
          >
            <div className="grid gap-4 md:grid-cols-[220px_220px_auto_auto] md:items-end">
              <div>
                <label
                  htmlFor="month"
                  className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                >
                  Aidat ayı
                </label>

                <input
                  id="month"
                  name="month"
                  type="month"
                  defaultValue={toMonthInputValue(selectedMonth)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="status"
                  className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                >
                  Durum
                </label>

                <select
                  id="status"
                  name="status"
                  defaultValue={selectedStatus}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">Tüm durumlar</option>
                  <option value="unpaid">Açık</option>
                  <option value="partial">Kısmi ödeme</option>
                  <option value="paid">Ödendi</option>
                </select>
              </div>

              <button
                type="submit"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-slate-800 px-5 text-sm font-bold text-white transition hover:bg-slate-900"
              >
                Filtrele
              </button>

              <Link
                href="/aidat-takip"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
              >
                Temizle
              </Link>
            </div>
          </form>

          {feeRows.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-sm text-slate-500">
                    <th className="pb-3 font-semibold">Öğrenci</th>
                    <th className="pb-3 font-semibold">Sınıf</th>
                    <th className="pb-3 font-semibold">Kurs</th>
                    <th className="pb-3 font-semibold">Aylık Aidat</th>
                    <th className="pb-3 font-semibold">Ödenen</th>
                    <th className="pb-3 font-semibold">Açık Tutar</th>
                    <th className="pb-3 font-semibold">Durum</th>
                    <th className="pb-3 font-semibold">İşlem</th>
                  </tr>
                </thead>

                <tbody>
                  {feeRows.map((row) => (
                    <tr
                      key={row.studentId}
                      className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
                    >
                      <td className="py-4 font-bold">
                        <Link
                          href={`/ogrenciler/${row.studentId}`}
                          className="text-slate-900 transition hover:text-blue-600 hover:underline"
                        >
                          {row.studentName}
                        </Link>
                      </td>

                      <td className="py-4 text-slate-600">{row.className}</td>

                      <td className="py-4 text-slate-600">{row.courseName}</td>

                      <td className="py-4 font-bold">
                        {formatEuro(row.monthlyFee)}
                      </td>

                      <td className="py-4 font-semibold text-emerald-700">
                        {formatEuro(row.paidAmount)}
                      </td>

                      <td className="py-4 font-semibold text-red-700">
                        {formatEuro(row.outstandingAmount)}
                      </td>

                      <td className="py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${statusClass(
                            row.status
                          )}`}
                        >
                          {statusLabel(row.status)}
                        </span>
                      </td>

                      <td className="py-4">
                        <div className="flex flex-col gap-2">
                          <Link
                            href={`/ogrenciler/${row.studentId}/odemeler/yeni`}
                            className="text-sm font-bold text-emerald-700 hover:underline"
                          >
                            Ödeme Kaydet
                          </Link>

                          <Link
                            href={`/ogrenciler/${row.studentId}`}
                            className="text-sm font-bold text-blue-600 hover:underline"
                          >
                            Detay
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="Kayıt bulunamadı"
              description="Seçili filtrelere göre aidat kaydı bulunamadı."
            />
          )}
        </SectionCard>
      </div>
    </main>
  );
}