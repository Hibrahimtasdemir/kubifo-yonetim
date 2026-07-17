import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PaymentReminderButton from "@/components/PaymentReminderButton";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import MonthlyFinanceTrendChart, {
  type MonthlyFinanceTrendPoint,
} from "@/components/finance/MonthlyFinanceTrendChart";
import ExpenseCategoryBarChart, {
  type ExpenseCategoryChartRow,
} from "@/components/finance/ExpenseCategoryBarChart";
import StatusPill from "@/components/ui/StatusPill";
import FeeStatusDonutChart from "@/components/dashboard/FeeStatusDonutChart";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
};

type Enrollment = {
  id: string;
  student_id: string;
  monthly_fee: number | string;
  start_date: string;
  end_date: string | null;
  students: Student | null;
  classes: {
    name: string;
  } | null;
};

type Payment = {
  id: string;
  student_id: string | null;
  association_member_id: string | null;
  donor_id: string | null;
  payer_name: string | null;
  payment_type: string;
  payment_method: string;
  amount: number | string;
  payment_date: string;
  for_month: string | null;
  status: "posted" | "cancelled";
};
type AssociationMember = {
  id: string;
  member_number: string | null;
  first_name: string;
  last_name: string;
  personal_data_erased: boolean;
};

type Donor = {
  id: string;
  donor_type: "person" | "organization";
  display_name: string;
  personal_data_erased: boolean;
};

type Expense = {
  id: string;
  expense_date: string;
  amount: number | string;
  status: "posted" | "cancelled";
  expense_categories: {
    name: string;
  } | null;
};

type Guardian = {
  first_name: string;
  last_name: string;
  phone: string;
  email: string | null;
};

type GuardianLink = {
  student_id: string;
  guardians: Guardian | null;
};

type FinanceReportPageProps = {
  searchParams: Promise<{
    month?: string;
  }>;
};

function getCurrentMonth() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;

  return `${year}-${month}`;
}

function isValidMonth(value: string | undefined): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
  );
}

function getMonthBounds(monthValue: string) {
  const [yearText, monthText] = monthValue.split("-");
  const year = Number(yearText);
  const month = Number(monthText);

  const firstDay = new Date(Date.UTC(year, month - 1, 1));
  const lastDay = new Date(Date.UTC(year, month, 0));

  return {
    monthStart: firstDay.toISOString().slice(0, 10),
    monthEnd: lastDay.toISOString().slice(0, 10),
  };
}
function shiftMonth(
  monthValue: string,
  offset: number
) {
  const [yearText, monthText] = monthValue.split("-");

  const date = new Date(
    Date.UTC(
      Number(yearText),
      Number(monthText) - 1 + offset,
      1
    )
  );

  return date.toISOString().slice(0, 7);
}

function getTrendMonths(
  selectedMonth: string,
  monthCount = 6
) {
  return Array.from(
    { length: monthCount },
    (_, index) =>
      shiftMonth(
        selectedMonth,
        index - (monthCount - 1)
      )
  );
}

function formatShortMonth(monthValue: string) {
  const [year, month] = monthValue.split("-");

  return new Intl.DateTimeFormat("tr-TR", {
    month: "short",
    year: "2-digit",
  }).format(
    new Date(`${year}-${month}-01T12:00:00`)
  );
}

function formatMonth(monthValue: string) {
  const [year, month] = monthValue.split("-");

  return new Intl.DateTimeFormat("tr-TR", {
    month: "long",
    year: "numeric",
  }).format(new Date(`${year}-${month}-01T12:00:00`));
}
function formatDate(dateValue: string) {
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(`${dateValue}T12:00:00`));
}

function formatRelatedMonth(dateValue: string | null) {
  if (!dateValue) {
    return "—";
  }

  return formatMonth(dateValue.slice(0, 7));
}

function incomePaymentTypeLabel(paymentType: string) {
  const labels: Record<string, string> = {
    membership_fee: "Üyelik Aidatı",
    donation: "Spende / Bağış",
    other: "Diğer Gelir",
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

function donorTypeLabel(type: Donor["donor_type"]) {
  return type === "organization" ? "Kurum" : "Kişi";
}

function buildMemberName(member: AssociationMember) {
  if (member.personal_data_erased) {
    return "Silinmiş Üye";
  }

  const fullName = `${member.first_name} ${member.last_name}`.trim();

  return member.member_number
    ? `${fullName} · ${member.member_number}`
    : fullName;
}

function getIncomePayerInfo({
  payment,
  memberById,
  donorById,
}: {
  payment: Payment;
  memberById: Map<string, string>;
  donorById: Map<string, string>;
}) {
  if (payment.payment_type === "membership_fee") {
    const memberName = payment.association_member_id
      ? memberById.get(payment.association_member_id)
      : null;

    return {
      label: "Üye",
      name: memberName ?? payment.payer_name ?? "Üye bulunamadı",
    };
  }

  if (payment.payment_type === "donation") {
    const donorName = payment.donor_id
      ? donorById.get(payment.donor_id)
      : null;

    return {
      label: "Bağışçı",
      name: donorName ?? payment.payer_name ?? "Bağışçı bulunamadı",
    };
  }

  return {
    label: "Ödeyen",
    name: payment.payer_name ?? "Belirtilmemiş",
  };
}

function isOtherIncomeInReportPeriod({
  payment,
  monthStart,
  monthEnd,
}: {
  payment: Payment;
  monthStart: string;
  monthEnd: string;
}) {
  if (
    payment.payment_type === "membership_fee" ||
    payment.payment_type === "donation"
  ) {
    return (
      payment.for_month === monthStart ||
      (!payment.for_month &&
        payment.payment_date >= monthStart &&
        payment.payment_date <= monthEnd)
    );
  }

  return payment.payment_date >= monthStart && payment.payment_date <= monthEnd;
}
function toNumber(value: number | string | null | undefined) {
  const numberValue = Number(value ?? 0);

  return Number.isFinite(numberValue) ? numberValue : 0;
}

function toCents(value: number | string | null | undefined) {
  return Math.round(toNumber(value) * 100);
}

function fromCents(value: number) {
  return value / 100;
}

function formatEuro(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(fromCents(toCents(amount)));
}

function formatPercent(amount: number, total: number) {
  if (total <= 0) {
    return "%0";
  }

  return new Intl.NumberFormat("tr-TR", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(amount / total);
}

function paymentStatusLabel(expectedAmount: number, paidAmount: number) {
  if (paidAmount >= expectedAmount) {
    return "Tam ödendi";
  }

  if (paidAmount > 0) {
    return "Kısmi ödeme";
  }

  return "Ödeme yok";
}

function paymentStatusTone(
  expectedAmount: number,
  paidAmount: number
) {
  if (paidAmount >= expectedAmount && expectedAmount > 0) {
    return "success" as const;
  }

  if (paidAmount > 0) {
    return "warning" as const;
  }

  return "danger" as const;
}

export default async function FinanceReportPage({
  searchParams,
}: FinanceReportPageProps) {
  await requireAnyRole("admin", "finance");

  const { month } = await searchParams;

  const selectedMonth = isValidMonth(month) ? month : getCurrentMonth();

  const { monthStart, monthEnd } = getMonthBounds(selectedMonth);
  const trendMonths = getTrendMonths(
  selectedMonth,
  6
);

const trendStart = `${trendMonths[0]}-01`;

const [
  enrollmentsResponse,
  coursePaymentsResponse,
  otherIncomeResponse,
  incomePaymentsResponse,
  expensesResponse,
  trendIncomeResponse,
  trendExpensesResponse,
  guardianLinksResponse,
  membersResponse,
  donorsResponse,
] = await Promise.all([
    supabaseAdmin
      .from("enrollments")
      .select(
        "id, student_id, monthly_fee, start_date, end_date, students(id, first_name, last_name, is_active), classes(name)"
      )
      .lte("start_date", monthEnd)
      .or(`end_date.is.null,end_date.gte.${monthStart}`)
      .order("start_date"),

    supabaseAdmin
      .from("payments")
      .select(
        "id, student_id, payer_name, payment_type, payment_method, amount, payment_date, for_month, status"
      )
      .eq("payment_type", "course_fee")
      .eq("for_month", monthStart)
      .eq("status", "posted"),

    supabaseAdmin
  .from("payments")
  .select(
    "id, student_id, association_member_id, donor_id, payer_name, payment_type, payment_method, amount, payment_date, for_month, status"
  )
  .in("payment_type", ["membership_fee", "donation", "other"])
  .eq("status", "posted"),

    supabaseAdmin
      .from("payments")
      .select("id, amount, payment_date, status")
      .eq("status", "posted")
      .gte("payment_date", monthStart)
      .lte("payment_date", monthEnd),

    supabaseAdmin
      .from("expenses")
      .select("id, expense_date, amount, status, expense_categories(name)")
      .eq("status", "posted")
      .gte("expense_date", monthStart)
      .lte("expense_date", monthEnd),
supabaseAdmin
  .from("payments")
  .select("amount, payment_date")
  .eq("status", "posted")
  .gte("payment_date", trendStart)
  .lte("payment_date", monthEnd),

supabaseAdmin
  .from("expenses")
  .select("amount, expense_date")
  .eq("status", "posted")
  .gte("expense_date", trendStart)
  .lte("expense_date", monthEnd),
    supabaseAdmin
      .from("student_guardians")
      .select("student_id, guardians(first_name, last_name, phone, email)")
      .eq("is_primary", true),
      supabaseAdmin
  .from("association_members")
  .select("id, member_number, first_name, last_name, personal_data_erased"),

supabaseAdmin
  .from("donors")
  .select("id, donor_type, display_name, personal_data_erased"),
  ]);

  const databaseError =
    enrollmentsResponse.error ||
    coursePaymentsResponse.error ||
    otherIncomeResponse.error ||
    incomePaymentsResponse.error ||
    expensesResponse.error ||
    trendIncomeResponse.error ||
    trendExpensesResponse.error ||
    guardianLinksResponse.error ||
    membersResponse.error ||
    donorsResponse.error;

  if (databaseError) {
    console.error("[Finans raporu verileri alınamadı]", {
  enrollmentsError: enrollmentsResponse.error,
  coursePaymentsError: coursePaymentsResponse.error,
  otherIncomeError: otherIncomeResponse.error,
  incomePaymentsError: incomePaymentsResponse.error,
  expensesError: expensesResponse.error,
  guardianLinksError: guardianLinksResponse.error,
  membersError: membersResponse.error,
  donorsError: donorsResponse.error,
});
  }

  const enrollments =
    (enrollmentsResponse.data ?? []) as unknown as Enrollment[];

  const coursePayments =
    (coursePaymentsResponse.data ?? []) as unknown as Payment[];

  const otherIncomeRaw =
  (otherIncomeResponse.data ?? []) as unknown as Payment[];

  const incomePayments =
    (incomePaymentsResponse.data ?? []) as Array<{
      id: string;
      amount: number | string;
      payment_date: string;
      status: "posted" | "cancelled";
    }>;

  const expenses = (expensesResponse.data ?? []) as unknown as Expense[];
  const trendIncomePayments =
  (trendIncomeResponse.data ?? []) as Array<{
    amount: number | string;
    payment_date: string;
  }>;

const trendExpenses =
  (trendExpensesResponse.data ?? []) as Array<{
    amount: number | string;
    expense_date: string;
  }>;

  const guardianLinks =
    (guardianLinksResponse.data ?? []) as unknown as GuardianLink[];

    const members =
  (membersResponse.data ?? []) as unknown as AssociationMember[];

const donors = (donorsResponse.data ?? []) as unknown as Donor[];

const memberById = new Map(
  members.map((member) => [member.id, buildMemberName(member)])
);

const donorById = new Map(
  donors.map((donor) => [
    donor.id,
    donor.personal_data_erased
      ? "Silinmiş Bağışçı"
      : `${donor.display_name} · ${donorTypeLabel(donor.donor_type)}`,
  ])
);

const otherIncome = otherIncomeRaw.filter((payment) =>
  isOtherIncomeInReportPeriod({
    payment,
    monthStart,
    monthEnd,
  })
);

  const paidAmountByStudentId = new Map<string, number>();

  coursePayments.forEach((payment) => {
    if (!payment.student_id) {
      return;
    }

    const currentAmount =
      paidAmountByStudentId.get(payment.student_id) ?? 0;

    paidAmountByStudentId.set(
      payment.student_id,
      fromCents(toCents(currentAmount) + toCents(payment.amount))
    );
  });

  const primaryGuardianByStudentId = new Map<string, Guardian>();

  guardianLinks.forEach((guardianLink) => {
    if (!guardianLink.guardians) {
      return;
    }

    primaryGuardianByStudentId.set(
      guardianLink.student_id,
      guardianLink.guardians
    );
  });

  const reportRows = enrollments
    .filter((enrollment) => enrollment.students)
    .map((enrollment) => {
      const expectedAmount = fromCents(toCents(enrollment.monthly_fee));

      const paidAmount = fromCents(
        toCents(paidAmountByStudentId.get(enrollment.student_id) ?? 0)
      );

      const guardian =
        primaryGuardianByStudentId.get(enrollment.student_id) ?? null;

      return {
        enrollmentId: enrollment.id,
        studentId: enrollment.student_id,
        studentName: `${enrollment.students!.first_name} ${
          enrollment.students!.last_name
        }`.trim(),
        studentIsActive: enrollment.students!.is_active,
        className: enrollment.classes?.name ?? "Sınıf belirtilmemiş",
        hasPrimaryGuardian: Boolean(guardian),
        guardianName: guardian
          ? `${guardian.first_name} ${guardian.last_name}`.trim()
          : "Birincil veli bilgisi yok",
        guardianPhone: guardian?.phone ?? null,
        guardianEmail: guardian?.email ?? null,
        expectedAmount,
        paidAmount,
        outstandingAmount: fromCents(
          Math.max(toCents(expectedAmount) - toCents(paidAmount), 0)
        ),
      };
    })
    .sort((first, second) => {
      if (second.outstandingAmount !== first.outstandingAmount) {
        return second.outstandingAmount - first.outstandingAmount;
      }

      return first.studentName.localeCompare(second.studentName, "tr");
    });

  const openReportRows = reportRows.filter(
    (row) => row.outstandingAmount > 0
  );

  const expectedTotal = fromCents(
    reportRows.reduce(
      (total, row) => total + toCents(row.expectedAmount),
      0
    )
  );

  const receivedCourseFeeTotal = fromCents(
    coursePayments.reduce(
      (total, payment) => total + toCents(payment.amount),
      0
    )
  );

  const openBalanceTotal = fromCents(
    reportRows.reduce(
      (total, row) => total + toCents(row.outstandingAmount),
      0
    )
  );

  const fullyPaidCount = reportRows.filter(
    (row) => row.paidAmount >= row.expectedAmount
  ).length;

  const partialPaymentCount = reportRows.filter(
    (row) => row.paidAmount > 0 && row.paidAmount < row.expectedAmount
  ).length;

  const unpaidCount = reportRows.filter(
    (row) => row.paidAmount === 0
  ).length;

  const otherIncomeTotal = fromCents(
    otherIncome.reduce(
      (total, payment) => total + toCents(payment.amount),
      0
    )
  );

  const totalIncome = fromCents(
    incomePayments.reduce(
      (total, payment) => total + toCents(payment.amount),
      0
    )
  );

  const totalExpense = fromCents(
    expenses.reduce(
      (total, expense) => total + toCents(expense.amount),
      0
    )
  );

  const netBalance = fromCents(
    toCents(totalIncome) - toCents(totalExpense)
  );
const trendTotalsByMonth = new Map<
  string,
  {
    incomeCents: number;
    expenseCents: number;
  }
>(
  trendMonths.map((monthValue) => [
    monthValue,
    {
      incomeCents: 0,
      expenseCents: 0,
    },
  ])
);

trendIncomePayments.forEach((payment) => {
  const monthValue = payment.payment_date.slice(0, 7);
  const monthTotals =
    trendTotalsByMonth.get(monthValue);

  if (!monthTotals) {
    return;
  }

  monthTotals.incomeCents += toCents(
    payment.amount
  );
});

trendExpenses.forEach((expense) => {
  const monthValue = expense.expense_date.slice(0, 7);
  const monthTotals =
    trendTotalsByMonth.get(monthValue);

  if (!monthTotals) {
    return;
  }

  monthTotals.expenseCents += toCents(
    expense.amount
  );
});

const financeTrendData: MonthlyFinanceTrendPoint[] =
  trendMonths.map((monthValue) => {
    const monthTotals =
      trendTotalsByMonth.get(monthValue) ?? {
        incomeCents: 0,
        expenseCents: 0,
      };

    const income = fromCents(
      monthTotals.incomeCents
    );

    const expense = fromCents(
      monthTotals.expenseCents
    );

    return {
      month: monthValue,
      label: formatShortMonth(monthValue),
      income,
      expense,
      net: fromCents(
        monthTotals.incomeCents -
          monthTotals.expenseCents
      ),
    };
  });
  const expenseCategoryMap = new Map<
    string,
    {
      totalAmount: number;
      count: number;
    }
  >();

  expenses.forEach((expense) => {
    const categoryName =
      expense.expense_categories?.name ?? "Kategori belirtilmemiş";

    const currentValue = expenseCategoryMap.get(categoryName) ?? {
      totalAmount: 0,
      count: 0,
    };

    expenseCategoryMap.set(categoryName, {
      totalAmount: fromCents(
        toCents(currentValue.totalAmount) + toCents(expense.amount)
      ),
      count: currentValue.count + 1,
    });
  });

  const expenseCategoryRows: ExpenseCategoryChartRow[] =
  Array.from(expenseCategoryMap.entries())
    .map(([categoryName, value]) => ({
      categoryName,
      totalAmount: value.totalAmount,
      count: value.count,
    }))
    .sort((first, second) => {
      if (second.totalAmount !== first.totalAmount) {
        return second.totalAmount - first.totalAmount;
      }

      return first.categoryName.localeCompare(second.categoryName, "tr");
    });
    
  const financeSummaryCards = [
    {
      title: "TOPLAM GELİR",
      value: formatEuro(totalIncome),
      description: "Bu ay ödeme tarihiyle kaydedilmiş tüm gelirler",
      tone: "emerald",
    },
    {
      title: "TOPLAM GİDER",
      value: formatEuro(totalExpense),
      description: "İptal edilmemiş gider kayıtları",
      tone: "red",
    },
    {
      title: "NET DURUM",
      value: formatEuro(netBalance),
      description: "Gelir − gider",
      tone: netBalance >= 0 ? "brand" : "amber",
    },
  ] as const;

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
  eyebrow="FİNANS YÖNETİMİ"
  title="Aidat Takibi ve Finans Raporu"
  description="Seçilen ay için aidat, gelir, gider ve net finans durumunu takip et."
  actions={
    <div className="grid w-full gap-3 sm:w-auto sm:grid-cols-[minmax(260px,1fr)_minmax(180px,0.7fr)] sm:items-stretch">
      <form
        method="get"
        className="flex min-w-[260px] flex-col justify-between rounded-2xl border border-[#264253]/10 bg-[#edf4f7] p-4"
      >
        <label
          htmlFor="month"
          className="block text-xs font-black tracking-widest text-[#264253]"
        >
          RAPOR DÖNEMİ
        </label>

        <div className="mt-3 flex gap-2">
          <input
            id="month"
            name="month"
            type="month"
            defaultValue={selectedMonth}
            className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-[#264253] focus:ring-2 focus:ring-[#264253]/10"
          />

          <button
            type="submit"
            className="h-11 rounded-xl bg-[#264253] px-4 text-sm font-bold text-white transition hover:bg-[#1b3140]"
          >
            Göster
          </button>
        </div>
      </form>

      <div className="flex min-w-[180px] flex-col justify-center rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
        <Link
          href={`/finans-raporlari/excel?month=${selectedMonth}`}
          className="inline-flex h-11 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition hover:bg-emerald-700"
        >
          Excel’e Aktar
        </Link>
      </div>
    </div>
  }
/>

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Finans raporu alınamadı.</p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <SectionCard
  className="mb-8"
  eyebrow="DÖNEM FİNANS ÖZETİ"
  title="Gelir, Gider ve Net Durum"
  description="Seçilen ay ile önceki beş ayın gerçek para giriş-çıkış durumu."
  actions={
    <Link
      href={`/giderler?month=${selectedMonth}`}
      className="text-sm font-bold text-red-700 hover:underline"
    >
      Giderleri Aç →
    </Link>
  }
>
  <div className="grid gap-5 md:grid-cols-3">
    {financeSummaryCards.map((card) => (
      <StatCard
        key={card.title}
        title={card.title}
        value={card.value}
        description={card.description}
        tone={card.tone}
      />
    ))}
  </div>

  <div className="mt-6">
    <MonthlyFinanceTrendChart
      data={financeTrendData}
    />
  </div>
</SectionCard>

       <SectionCard
  className="mb-8"
  eyebrow="GİDER DAĞILIMI"
  title="Gider Kategorilerine Göre Dağılım"
  description={`${formatMonth(
    selectedMonth
  )} dönemindeki geçerli giderler.`}
  actions={
    <Link
      href={`/giderler?month=${selectedMonth}`}
      className="text-sm font-bold text-red-700 hover:underline"
    >
      Tüm giderleri gör →
    </Link>
  }
>
  {expenseCategoryRows.length > 0 ? (
    <div className="mt-6 space-y-6">
      <ExpenseCategoryBarChart
        rows={expenseCategoryRows}
        monthLabel={formatMonth(selectedMonth)}
      />

      <details className="group overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4">
          <div>
            <p className="font-black text-slate-900">
              Ayrıntılı Kategori Tablosu
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Kayıt sayısı, toplam içindeki pay ve
              kategori tutarlarını görüntüle.
            </p>
          </div>

          <span
            aria-hidden="true"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-lg font-black text-slate-600 transition group-open:rotate-45"
          >
            +
          </span>
        </summary>

        <div className="border-t border-slate-200">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left">
              <thead className="border-b border-slate-200 bg-slate-50 text-sm text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-bold">
                    Kategori
                  </th>

                  <th className="px-4 py-3 text-right font-bold">
                    Gider Kaydı
                  </th>

                  <th className="px-4 py-3 text-right font-bold">
                    Pay
                  </th>

                  <th className="px-4 py-3 text-right font-bold">
                    Tutar
                  </th>
                </tr>
              </thead>

              <tbody>
                {expenseCategoryRows.map((row) => (
                  <tr
                    key={row.categoryName}
                    className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
                  >
                    <td className="px-4 py-4 font-semibold">
                      {row.categoryName}
                    </td>

                    <td className="px-4 py-4 text-right text-slate-600">
                      {row.count}
                    </td>

                    <td className="px-4 py-4 text-right text-slate-600">
                      {formatPercent(
                        row.totalAmount,
                        totalExpense
                      )}
                    </td>

                    <td className="px-4 py-4 text-right text-lg font-bold text-red-700">
                      {formatEuro(row.totalAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </details>
    </div>
  ) : (
    <div className="mt-6">
      <EmptyState
        title="Gider kaydı bulunamadı"
        description="Bu dönem için geçerli gider kaydı bulunmuyor."
        action={
          <Link
            href="/giderler/yeni"
            className="inline-flex rounded-xl bg-red-600 px-5 py-3 font-bold text-white transition hover:bg-red-700"
          >
            + Yeni Gider Ekle
          </Link>
        }
      />
    </div>
  )}
</SectionCard>

       <SectionCard
  className="mb-8"
  eyebrow="EĞİTİM AİDATI ANALİZİ"
  title={`${formatMonth(selectedMonth)} Aidat Durumu`}
  description="Beklenen eğitim aidatını, tahsilatı, açık tutarı ve öğrencilerin ödeme dağılımını birlikte incele."
  actions={
    <div className="flex flex-wrap gap-3">
      <Link
        href={`/aidat-takip?month=${selectedMonth}`}
        className="text-sm font-bold text-blue-700 hover:underline"
      >
        Aidat takibini aç →
      </Link>

      <Link
        href="/odemeler/yeni"
        className="text-sm font-bold text-emerald-700 hover:underline"
      >
        Ödeme kaydet →
      </Link>
    </div>
  }
>
  <div className="grid gap-6 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
    <FeeStatusDonutChart
      completedCount={fullyPaidCount}
      partialCount={partialPaymentCount}
      unpaidCount={unpaidCount}
      monthLabel={formatMonth(selectedMonth)}
    />

    <div className="grid gap-4 sm:grid-cols-2">
      <article className="rounded-2xl border border-blue-200 bg-blue-50 p-5">
        <p className="text-xs font-black tracking-[0.16em] text-blue-700">
          BEKLENEN EĞİTİM AİDATI
        </p>

        <p className="mt-3 text-3xl font-black text-blue-900">
          {formatEuro(expectedTotal)}
        </p>

        <p className="mt-2 text-sm leading-6 text-blue-800">
          Aktif eğitim kayıtlarındaki aylık aidatların
          toplamı.
        </p>
      </article>

      <article className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
        <p className="text-xs font-black tracking-[0.16em] text-emerald-700">
          TAHSİL EDİLEN
        </p>

        <p className="mt-3 text-3xl font-black text-emerald-800">
          {formatEuro(receivedCourseFeeTotal)}
        </p>

        <p className="mt-2 text-sm leading-6 text-emerald-800">
          Seçilen ay için kaydedilmiş geçerli eğitim
          aidatı ödemeleri.
        </p>
      </article>

      <article className="rounded-2xl border border-red-200 bg-red-50 p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-black tracking-[0.16em] text-red-700">
              AÇIK KALAN TUTAR
            </p>

            <p className="mt-3 text-3xl font-black text-red-800">
              {formatEuro(openBalanceTotal)}
            </p>
          </div>

          <StatusPill
            tone={
              openBalanceTotal > 0
                ? "danger"
                : "success"
            }
          >
            {openBalanceTotal > 0
              ? `${openReportRows.length} öğrenci`
              : "Tamamlandı"}
          </StatusPill>
        </div>

        <p className="mt-2 text-sm leading-6 text-red-800">
          Kısmi veya hiç ödeme yapılmamış aidatlardan
          kalan toplam.
        </p>
      </article>

      <article className="rounded-2xl border border-violet-200 bg-violet-50 p-5">
        <p className="text-xs font-black tracking-[0.16em] text-violet-700">
          DİĞER GELİRLER
        </p>

        <p className="mt-3 text-3xl font-black text-violet-900">
          {formatEuro(otherIncomeTotal)}
        </p>

        <p className="mt-2 text-sm leading-6 text-violet-800">
          Üyelik aidatı, bağış ve diğer gelir
          hareketleri.
        </p>
      </article>

      <article className="rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:col-span-2">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-black tracking-[0.16em] text-slate-500">
              TAHSİLAT ORANI
            </p>

            <p className="mt-2 text-3xl font-black text-slate-900">
              {formatPercent(
                receivedCourseFeeTotal,
                expectedTotal
              )}
            </p>

            <p className="mt-2 text-sm text-slate-600">
              Beklenen eğitim aidatının tahsil edilen
              bölümü.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <StatusPill tone="success">
              Tam: {fullyPaidCount}
            </StatusPill>

            <StatusPill tone="warning">
              Kısmi: {partialPaymentCount}
            </StatusPill>

            <StatusPill tone="danger">
              Ödeme yok: {unpaidCount}
            </StatusPill>
          </div>
        </div>
      </article>
    </div>
  </div>
</SectionCard>
        <SectionCard
  className="mb-8"
  eyebrow="ÜYELİK / BAĞIŞ / DİĞER GELİRLER"
  title={`${formatMonth(selectedMonth)} Dönemi Diğer Gelirleri`}
  description="Üyelik aidatı ve bağışlarda dönem/ay bilgisi; diğer gelirlerde ödeme tarihi dikkate alınır."
  actions={
    <Link
      href={`/odemeler?paymentType=membership_fee&month=${selectedMonth}`}
      className="text-sm font-bold text-violet-700 hover:underline"
    >
      Üyelik ödemelerini aç →
    </Link>
  }
>
  {otherIncome.length > 0 ? (
            <div className="mt-6 overflow-x-auto">
              <table className="min-w-[1000px] w-full text-left">
                <thead className="border-b border-slate-200 text-sm text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-bold">Dönem / Ay</th>
                    <th className="px-4 py-3 font-bold">Ödeme Tarihi</th>
                    <th className="px-4 py-3 font-bold">Tür</th>
                    <th className="px-4 py-3 font-bold">Kişi / Kurum</th>
                    <th className="px-4 py-3 font-bold">Yöntem</th>
                    <th className="px-4 py-3 text-right font-bold">Tutar</th>
                    <th className="px-4 py-3 text-right font-bold">İşlem</th>
                  </tr>
                </thead>

                <tbody>
                  {otherIncome.map((payment) => {
                    const payerInfo = getIncomePayerInfo({
                      payment,
                      memberById,
                      donorById,
                    });

                    return (
                      <tr
                        key={payment.id}
                        className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
                      >
                        <td className="px-4 py-4 font-semibold text-slate-700">
                          {formatRelatedMonth(payment.for_month)}
                        </td>

                        <td className="px-4 py-4 text-slate-600">
                          {formatDate(payment.payment_date)}
                        </td>

                        <td className="px-4 py-4">
                          <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-800">
                            {incomePaymentTypeLabel(payment.payment_type)}
                          </span>
                        </td>

                        <td className="px-4 py-4">
                          <p className="font-bold text-slate-900">
                            {payerInfo.name}
                          </p>

                          <p className="mt-1 text-xs font-semibold text-slate-400">
                            {payerInfo.label}
                          </p>
                        </td>

                        <td className="px-4 py-4 text-slate-600">
                          {paymentMethodLabel(payment.payment_method)}
                        </td>

                        <td className="px-4 py-4 text-right text-lg font-black text-emerald-700">
                          {formatEuro(toNumber(payment.amount))}
                        </td>

                        <td className="px-4 py-4 text-right">
                          <Link
                            href={`/odemeler/${payment.id}`}
                            className="text-sm font-bold text-blue-600 hover:underline"
                          >
                            Makbuzu Aç
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-slate-500">
              Bu dönem için üyelik, bağış veya diğer gelir kaydı bulunmuyor.
            </div>
          )}
        </SectionCard>

        <section className="mb-8 rounded-3xl border border-amber-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 border-b border-amber-100 pb-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-sm font-bold tracking-widest text-amber-700">
                TAKİP GEREKTİREN AİDATLAR
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                Açık veya Eksik Ödemesi Olan Öğrenciler
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                {formatMonth(selectedMonth)} dönemi için toplam{" "}
                <span className="font-bold text-red-700">
                  {formatEuro(openBalanceTotal)}
                </span>{" "}
                açık aidat bulunuyor.
              </p>
            </div>

            <div className="rounded-2xl bg-amber-50 px-5 py-3 text-center">
              <p className="text-xs font-bold tracking-widest text-amber-700">
                TAKİP EDİLECEK ÖĞRENCİ
              </p>

              <p className="mt-1 text-2xl font-black text-amber-900">
                {openReportRows.length}
              </p>
            </div>
          </div>

          {openReportRows.length > 0 ? (
            <div className="mt-6 overflow-x-auto">
              <table className="min-w-[1150px] w-full text-left">
                <thead className="border-b border-slate-200 text-sm text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-bold">Öğrenci</th>
                    <th className="px-4 py-3 font-bold">Sınıf</th>
                    <th className="px-4 py-3 font-bold">Veli / İletişim</th>
                    <th className="px-4 py-3 text-right font-bold">
                      Beklenen
                    </th>
                    <th className="px-4 py-3 text-right font-bold">
                      Ödenen
                    </th>
                    <th className="px-4 py-3 text-right font-bold">
                      Açık Tutar
                    </th>
                    <th className="px-4 py-3 text-right font-bold">İşlem</th>
                  </tr>
                </thead>

                <tbody>
                  {openReportRows.map((row) => (
                    <tr
                      key={row.enrollmentId}
                      className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
                    >
                      <td className="px-4 py-4">
                        <p className="font-bold text-slate-900">
                          {row.studentName}
                        </p>

                        <div className="mt-1">
                         <StatusPill
  tone={
    row.studentIsActive
      ? "success"
      : "neutral"
  }
>
  {row.studentIsActive
    ? "Aktif öğrenci"
    : "Pasif öğrenci"}
</StatusPill>
                        </div>
                      </td>

                      <td className="px-4 py-4 text-slate-600">
                        {row.className}
                      </td>

                      <td className="px-4 py-4">
                        <p className="font-semibold text-slate-800">
                          {row.guardianName}
                        </p>

                        {row.guardianPhone ? (
                          <a
                            href={`tel:${row.guardianPhone}`}
                            className="mt-1 block text-sm text-blue-600 hover:underline"
                          >
                            {row.guardianPhone}
                          </a>
                        ) : (
                          <p className="mt-1 text-sm text-slate-400">
                            Telefon bilgisi yok
                          </p>
                        )}

                        {row.guardianEmail && (
                          <a
                            href={`mailto:${row.guardianEmail}`}
                            className="mt-1 block text-sm text-blue-600 hover:underline"
                          >
                            {row.guardianEmail}
                          </a>
                        )}
                      </td>

                      <td className="px-4 py-4 text-right font-semibold">
                        {formatEuro(row.expectedAmount)}
                      </td>

                      <td className="px-4 py-4 text-right font-semibold text-emerald-700">
                        {formatEuro(row.paidAmount)}
                      </td>

                      <td className="px-4 py-4 text-right text-lg font-black text-red-700">
                        {formatEuro(row.outstandingAmount)}
                      </td>

                      <td className="px-4 py-4 text-right">
                        <div className="flex flex-col items-end gap-2">
                          {row.hasPrimaryGuardian ? (
                            <PaymentReminderButton
                              guardianName={row.guardianName}
                              studentName={row.studentName}
                              monthValue={selectedMonth}
                              outstandingAmountText={formatEuro(
                                row.outstandingAmount
                              )}
                            />
                          ) : (
                            <span className="text-sm font-semibold text-slate-400">
                              Veli bilgisi yok
                            </span>
                          )}

                          {row.studentIsActive ? (
                            <Link
                              href={`/ogrenciler/${row.studentId}/odemeler/yeni`}
                              className="text-sm font-bold text-emerald-700 hover:underline"
                            >
                              Ödeme Gir
                            </Link>
                          ) : (
                            <span className="text-sm font-semibold text-slate-400">
                              Pasif öğrenci
                            </span>
                          )}

                          <Link
                            href={`/ogrenciler/${row.studentId}`}
                            className="text-sm font-bold text-blue-600 hover:underline"
                          >
                            Öğrenciyi Aç
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="mt-6">
 <EmptyState
  title="Açık aidat bulunmuyor"
  description={`${formatMonth(
    selectedMonth
  )} döneminde tüm öğrenci aidatları tamamlanmış görünüyor.`}
  action={
    <Link
      href="/aidat-takip"
      className="inline-flex rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 font-bold text-emerald-700 transition hover:bg-emerald-100"
    >
      Aidat Takibine Git
    </Link>
  }
/>
</div>
          )}
        </section>

        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-3 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-sm font-bold tracking-widest text-violet-600">
                AİDAT DURUMU
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                {formatMonth(selectedMonth)} Eğitim Aidatları
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                Açık tutar, öğrencinin aylık aidatı ile seçilen ay için
                kaydedilen eğitim aidatı ödemeleri arasındaki farktır.
              </p>
            </div>

            <Link
              href="/odemeler/yeni"
              className="rounded-xl bg-emerald-600 px-5 py-3 text-center font-bold text-white transition hover:bg-emerald-700"
            >
              Yeni Ödeme Ekle
            </Link>
          </div>

          {reportRows.length > 0 ? (
            <div className="mt-6 overflow-x-auto">
              <table className="min-w-[900px] w-full text-left">
                <thead className="border-b border-slate-200 text-sm text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-bold">Öğrenci</th>
                    <th className="px-4 py-3 font-bold">Sınıf</th>
                    <th className="px-4 py-3 text-right font-bold">
                      Beklenen
                    </th>
                    <th className="px-4 py-3 text-right font-bold">
                      Ödenen
                    </th>
                    <th className="px-4 py-3 text-right font-bold">
                      Açık Tutar
                    </th>
                    <th className="px-4 py-3 font-bold">Durum</th>
                    <th className="px-4 py-3 text-right font-bold">İşlem</th>
                  </tr>
                </thead>

                <tbody>
                  {reportRows.map((row) => (
                    <tr
                      key={row.enrollmentId}
                      className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
                    >
                      <td className="px-4 py-4">
                        <p className="font-bold text-slate-900">
                          {row.studentName}
                        </p>
                      </td>

                      <td className="px-4 py-4 text-slate-600">
                        {row.className}
                      </td>

                      <td className="px-4 py-4 text-right font-semibold">
                        {formatEuro(row.expectedAmount)}
                      </td>

                      <td className="px-4 py-4 text-right font-semibold text-emerald-700">
                        {formatEuro(row.paidAmount)}
                      </td>

                      <td className="px-4 py-4 text-right font-bold text-red-700">
                        {formatEuro(row.outstandingAmount)}
                      </td>

                      <td className="px-4 py-4">
                       <StatusPill
  tone={paymentStatusTone(
    row.expectedAmount,
    row.paidAmount
  )}
  shine={
    row.paidAmount >= row.expectedAmount &&
    row.expectedAmount > 0
  }
>
  {paymentStatusLabel(
    row.expectedAmount,
    row.paidAmount
  )}
</StatusPill>
                      </td>

                      <td className="px-4 py-4 text-right">
                        <Link
                          href={`/ogrenciler/${row.studentId}`}
                          className="text-sm font-bold text-blue-600 hover:underline"
                        >
                          Öğrenciyi Aç
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-slate-500">
              Bu dönem için aktif kurs kaydı bulunamadı.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}