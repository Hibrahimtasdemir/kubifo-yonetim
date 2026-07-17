import Link from "next/link";
import PaymentReminderButton from "@/components/PaymentReminderButton";
import FeeStatusDonutChart from "@/components/dashboard/FeeStatusDonutChart";
import CollapsibleReportBlock from "@/components/finance/CollapsibleReportBlock";
import ExpenseCategoryBarChart, {
  type ExpenseCategoryChartRow,
} from "@/components/finance/ExpenseCategoryBarChart";
import MonthlyFinanceTrendChart, {
  type MonthlyFinanceTrendPoint,
} from "@/components/finance/MonthlyFinanceTrendChart";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import StatusPill from "@/components/ui/StatusPill";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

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

type IncomeSummaryPayment = {
  id: string;
  amount: number | string;
  payment_date: string;
  status: "posted" | "cancelled";
};

type TrendIncomePayment = {
  amount: number | string;
  payment_date: string;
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

type TrendExpense = {
  amount: number | string;
  expense_date: string;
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

type FeePaymentStatus = "paid" | "partial" | "unpaid" | "not_set";

type FinanceReportPageProps = {
  searchParams: Promise<{
    month?: string;
  }>;
};

function getCurrentMonth() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;

  return year && month ? `${year}-${month}` : new Date().toISOString().slice(0, 7);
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

function shiftMonth(monthValue: string, offset: number) {
  const [yearText, monthText] = monthValue.split("-");

  const date = new Date(
    Date.UTC(Number(yearText), Number(monthText) - 1 + offset, 1)
  );

  return date.toISOString().slice(0, 7);
}

function getTrendMonths(selectedMonth: string, monthCount = 6) {
  return Array.from({ length: monthCount }, (_, index) =>
    shiftMonth(selectedMonth, index - (monthCount - 1))
  );
}

function formatShortMonth(monthValue: string) {
  const [year, month] = monthValue.split("-");

  return new Intl.DateTimeFormat("tr-TR", {
    month: "short",
    year: "2-digit",
  }).format(new Date(`${year}-${month}-01T12:00:00`));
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
  }).format(new Date(`${dateValue.slice(0, 10)}T12:00:00`));
}

function formatRelatedMonth(dateValue: string | null) {
  return dateValue ? formatMonth(dateValue.slice(0, 7)) : "—";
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
    return "0%";
  }

  return new Intl.NumberFormat("tr-TR", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(amount / total);
}

function incomePaymentTypeLabel(paymentType: string) {
  const labels: Record<string, string> = {
    membership_fee: "Üyelik Aidatı",
    donation: "Bağış",
    other: "Diğer Gelir",
  };

  return labels[paymentType] ?? paymentType;
}

function incomeTypeTone(paymentType: string) {
  if (paymentType === "membership_fee") {
    return "violet" as const;
  }

  if (paymentType === "donation") {
    return "success" as const;
  }

  return "neutral" as const;
}

function paymentMethodLabel(paymentMethod: string) {
  const labels: Record<string, string> = {
    cash: "Elden",
    manual_bank: "Banka",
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

function getFeePaymentStatus(
  expectedAmount: number,
  paidAmount: number
): FeePaymentStatus {
  if (expectedAmount <= 0) {
    return "not_set";
  }

  if (paidAmount >= expectedAmount) {
    return "paid";
  }

  if (paidAmount > 0) {
    return "partial";
  }

  return "unpaid";
}

function paymentStatusLabel(status: FeePaymentStatus) {
  const labels: Record<FeePaymentStatus, string> = {
    paid: "Tam ödendi",
    partial: "Kısmi ödeme",
    unpaid: "Ödeme yok",
    not_set: "Aidat tanımsız",
  };

  return labels[status];
}

function paymentStatusTone(status: FeePaymentStatus) {
  const tones = {
    paid: "success",
    partial: "warning",
    unpaid: "danger",
    not_set: "neutral",
  } as const;

  return tones[status];
}

export default async function FinanceReportPage({
  searchParams,
}: FinanceReportPageProps) {
  await requireAnyRole("admin", "finance");

  const { month } = await searchParams;
  const selectedMonth = isValidMonth(month) ? month : getCurrentMonth();
  const { monthStart, monthEnd } = getMonthBounds(selectedMonth);
  const trendMonths = getTrendMonths(selectedMonth, 6);
  const trendStart = `${trendMonths[0]}-01`;

  const [
    enrollmentsResponse,
    coursePaymentsResponse,
    periodLinkedIncomeResponse,
    datedOtherIncomeResponse,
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
        "id, student_id, association_member_id, donor_id, payer_name, payment_type, payment_method, amount, payment_date, for_month, status"
      )
      .eq("payment_type", "course_fee")
      .eq("for_month", monthStart)
      .eq("status", "posted"),

    supabaseAdmin
      .from("payments")
      .select(
        "id, student_id, association_member_id, donor_id, payer_name, payment_type, payment_method, amount, payment_date, for_month, status"
      )
      .in("payment_type", ["membership_fee", "donation"])
      .eq("for_month", monthStart)
      .eq("status", "posted"),

    supabaseAdmin
      .from("payments")
      .select(
        "id, student_id, association_member_id, donor_id, payer_name, payment_type, payment_method, amount, payment_date, for_month, status"
      )
      .in("payment_type", ["membership_fee", "donation", "other"])
      .eq("status", "posted")
      .gte("payment_date", monthStart)
      .lte("payment_date", monthEnd),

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
      .select(
        "id, member_number, first_name, last_name, personal_data_erased"
      ),

    supabaseAdmin
      .from("donors")
      .select("id, donor_type, display_name, personal_data_erased"),
  ]);

  const databaseError =
    enrollmentsResponse.error ||
    coursePaymentsResponse.error ||
    periodLinkedIncomeResponse.error ||
    datedOtherIncomeResponse.error ||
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
      periodLinkedIncomeError: periodLinkedIncomeResponse.error,
      datedOtherIncomeError: datedOtherIncomeResponse.error,
      incomePaymentsError: incomePaymentsResponse.error,
      expensesError: expensesResponse.error,
      trendIncomeError: trendIncomeResponse.error,
      trendExpensesError: trendExpensesResponse.error,
      guardianLinksError: guardianLinksResponse.error,
      membersError: membersResponse.error,
      donorsError: donorsResponse.error,
    });
  }

  const enrollments =
    (enrollmentsResponse.data ?? []) as unknown as Enrollment[];

  const coursePayments =
    (coursePaymentsResponse.data ?? []) as unknown as Payment[];

  const periodLinkedIncome =
    (periodLinkedIncomeResponse.data ?? []) as unknown as Payment[];

  const datedOtherIncome =
    (datedOtherIncomeResponse.data ?? []) as unknown as Payment[];

  const incomePayments =
    (incomePaymentsResponse.data ?? []) as IncomeSummaryPayment[];

  const expenses =
    (expensesResponse.data ?? []) as unknown as Expense[];

  const trendIncomePayments =
    (trendIncomeResponse.data ?? []) as TrendIncomePayment[];

  const trendExpenses =
    (trendExpensesResponse.data ?? []) as TrendExpense[];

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

  const otherIncomeById = new Map<string, Payment>();

  [...periodLinkedIncome, ...datedOtherIncome].forEach((payment) => {
    otherIncomeById.set(payment.id, payment);
  });

  const otherIncome = Array.from(otherIncomeById.values())
    .filter((payment) =>
      isOtherIncomeInReportPeriod({
        payment,
        monthStart,
        monthEnd,
      })
    )
    .sort((first, second) => {
      const dateComparison = second.payment_date.localeCompare(
        first.payment_date
      );

      return dateComparison !== 0
        ? dateComparison
        : first.id.localeCompare(second.id);
    });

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
    if (guardianLink.guardians) {
      primaryGuardianByStudentId.set(
        guardianLink.student_id,
        guardianLink.guardians
      );
    }
  });

  const latestEnrollmentByStudentId = new Map<string, Enrollment>();

  enrollments.forEach((enrollment) => {
    if (!enrollment.students) {
      return;
    }

    const currentEnrollment = latestEnrollmentByStudentId.get(
      enrollment.student_id
    );

    if (
      !currentEnrollment ||
      enrollment.start_date > currentEnrollment.start_date
    ) {
      latestEnrollmentByStudentId.set(enrollment.student_id, enrollment);
    }
  });

  const reportRows = Array.from(latestEnrollmentByStudentId.values())
    .map((enrollment) => {
      const student = enrollment.students!;
      const expectedAmount = fromCents(toCents(enrollment.monthly_fee));
      const paidAmount = fromCents(
        toCents(paidAmountByStudentId.get(enrollment.student_id) ?? 0)
      );
      const guardian =
        primaryGuardianByStudentId.get(enrollment.student_id) ?? null;
      const outstandingAmount = fromCents(
        Math.max(toCents(expectedAmount) - toCents(paidAmount), 0)
      );
      const paymentStatus = getFeePaymentStatus(
        expectedAmount,
        paidAmount
      );

      return {
        enrollmentId: enrollment.id,
        studentId: enrollment.student_id,
        studentName: `${student.first_name} ${student.last_name}`.trim(),
        studentIsActive: student.is_active,
        className: enrollment.classes?.name ?? "Sınıf belirtilmemiş",
        hasPrimaryGuardian: Boolean(guardian),
        guardianName: guardian
          ? `${guardian.first_name} ${guardian.last_name}`.trim()
          : "Birincil veli bilgisi yok",
        guardianPhone: guardian?.phone ?? null,
        guardianEmail: guardian?.email ?? null,
        expectedAmount,
        paidAmount,
        outstandingAmount,
        paymentStatus,
      };
    })
    .sort((first, second) => {
      if (second.outstandingAmount !== first.outstandingAmount) {
        return second.outstandingAmount - first.outstandingAmount;
      }

      return first.studentName.localeCompare(second.studentName, "tr-TR");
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
    (row) => row.paymentStatus === "paid"
  ).length;

  const partialPaymentCount = reportRows.filter(
    (row) => row.paymentStatus === "partial"
  ).length;

  const unpaidCount = reportRows.filter(
    (row) => row.paymentStatus === "unpaid"
  ).length;

  const unconfiguredFeeCount = reportRows.filter(
    (row) => row.paymentStatus === "not_set"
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

  const netBalance = fromCents(toCents(totalIncome) - toCents(totalExpense));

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
    const monthTotals = trendTotalsByMonth.get(monthValue);

    if (monthTotals) {
      monthTotals.incomeCents += toCents(payment.amount);
    }
  });

  trendExpenses.forEach((expense) => {
    const monthValue = expense.expense_date.slice(0, 7);
    const monthTotals = trendTotalsByMonth.get(monthValue);

    if (monthTotals) {
      monthTotals.expenseCents += toCents(expense.amount);
    }
  });

  const financeTrendData: MonthlyFinanceTrendPoint[] = trendMonths.map(
    (monthValue) => {
      const monthTotals = trendTotalsByMonth.get(monthValue) ?? {
        incomeCents: 0,
        expenseCents: 0,
      };

      return {
        month: monthValue,
        label: formatShortMonth(monthValue),
        income: fromCents(monthTotals.incomeCents),
        expense: fromCents(monthTotals.expenseCents),
        net: fromCents(
          monthTotals.incomeCents - monthTotals.expenseCents
        ),
      };
    }
  );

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

  const expenseCategoryRows: ExpenseCategoryChartRow[] = Array.from(
    expenseCategoryMap.entries()
  )
    .map(([categoryName, value]) => ({
      categoryName,
      totalAmount: value.totalAmount,
      count: value.count,
    }))
    .sort((first, second) => {
      if (second.totalAmount !== first.totalAmount) {
        return second.totalAmount - first.totalAmount;
      }

      return first.categoryName.localeCompare(second.categoryName, "tr-TR");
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
      description: "Bu ay kaydedilmiş geçerli giderler",
      tone: "red",
    },
    {
      title: "NET DURUM",
      value: formatEuro(netBalance),
      description: "Gerçek gelir − gerçek gider",
      tone: netBalance >= 0 ? "brand" : "amber",
    },
  ] as const;

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow="FİNANS YÖNETİMİ"
          title="Aidat Takibi ve Finans Raporu"
          description={`${formatMonth(
            selectedMonth
          )} dönemi için eğitim aidatı, gelir, gider ve net finans durumunu incele.`}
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
            <MonthlyFinanceTrendChart data={financeTrendData} />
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
            <div className="space-y-6">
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
                      Kayıt sayısı, toplam içindeki pay ve kategori tutarları.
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
                          <th className="px-4 py-3 font-bold">Kategori</th>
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
                              {formatPercent(row.totalAmount, totalExpense)}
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
            <EmptyState
              title="Gider kaydı bulunamadı"
              description={`${formatMonth(
                selectedMonth
              )} döneminde geçerli gider kaydı bulunmuyor.`}
              action={
                <Link
                  href="/giderler/yeni"
                  className="inline-flex rounded-xl bg-red-600 px-5 py-3 font-bold text-white transition hover:bg-red-700"
                >
                  + Yeni Gider Ekle
                </Link>
              }
            />
          )}
        </SectionCard>

        <SectionCard
          className="mb-8"
          eyebrow="EĞİTİM AİDATI ANALİZİ"
          title={`${formatMonth(selectedMonth)} Aidat Durumu`}
          description="Beklenen eğitim aidatını, tahsilatı, açık tutarı ve ödeme dağılımını birlikte incele."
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
                  Aktif dönem kayıtlarındaki aylık aidatların toplamı.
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
                  Seçilen ay için kaydedilmiş geçerli eğitim aidatı ödemeleri.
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
                    tone={openBalanceTotal > 0 ? "danger" : "success"}
                  >
                    {openBalanceTotal > 0
                      ? `${openReportRows.length} öğrenci`
                      : "Tamamlandı"}
                  </StatusPill>
                </div>

                <p className="mt-2 text-sm leading-6 text-red-800">
                  Kısmi veya hiç ödeme yapılmamış aidatlardan kalan toplam.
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
                  Üyelik aidatı, bağış ve diğer gelir hareketleri.
                </p>
              </article>

              <article className="rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:col-span-2">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-black tracking-[0.16em] text-slate-500">
                      TAHSİLAT ORANI
                    </p>
                    <p className="mt-2 text-3xl font-black text-slate-900">
                      {formatPercent(receivedCourseFeeTotal, expectedTotal)}
                    </p>
                    <p className="mt-2 text-sm text-slate-600">
                      Beklenen eğitim aidatının tahsil edilen bölümü.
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
                    {unconfiguredFeeCount > 0 && (
                      <StatusPill tone="neutral">
                        Aidat tanımsız: {unconfiguredFeeCount}
                      </StatusPill>
                    )}
                  </div>
                </div>
              </article>
            </div>
          </div>
        </SectionCard>

        <CollapsibleReportBlock
          eyebrow="ÜYELİK / BAĞIŞ / DİĞER GELİRLER"
          title={`${formatMonth(selectedMonth)} Dönemi Diğer Gelirleri`}
          description="Üyelik aidatı ve bağışlarda dönem bilgisi; diğer gelirlerde ödeme tarihi dikkate alınır."
          summaryValue={formatEuro(otherIncomeTotal)}
          summaryLabel="Toplam diğer gelir"
          tone="violet"
          actions={
            <>
              <Link
                href={`/odemeler?paymentType=membership_fee&month=${selectedMonth}`}
                className="text-sm font-bold text-violet-700 hover:underline"
              >
                Üyelik ödemelerini aç →
              </Link>
              <Link
                href="/odemeler/yeni"
                className="text-sm font-bold text-emerald-700 hover:underline"
              >
                Yeni gelir ekle →
              </Link>
            </>
          }
        >
          {otherIncome.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-left">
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
                          <StatusPill
                            tone={incomeTypeTone(payment.payment_type)}
                          >
                            {incomePaymentTypeLabel(payment.payment_type)}
                          </StatusPill>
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
            <EmptyState
              title="Diğer gelir bulunamadı"
              description={`${formatMonth(
                selectedMonth
              )} döneminde üyelik aidatı, bağış veya diğer gelir kaydı bulunmuyor.`}
              action={
                <Link
                  href="/odemeler/yeni"
                  className="inline-flex rounded-xl bg-emerald-600 px-5 py-3 font-bold text-white transition hover:bg-emerald-700"
                >
                  + Gelir Ekle
                </Link>
              }
            />
          )}
        </CollapsibleReportBlock>

        <CollapsibleReportBlock
          eyebrow="TAKİP GEREKTİREN AİDATLAR"
          title="Açık veya Eksik Ödemesi Olan Öğrenciler"
          description={
            <>
              {formatMonth(selectedMonth)} döneminde{" "}
              <span className="font-bold text-red-700">
                {openReportRows.length} öğrenci
              </span>{" "}
              için toplam{" "}
              <span className="font-bold text-red-700">
                {formatEuro(openBalanceTotal)}
              </span>{" "}
              açık eğitim aidatı bulunuyor.
            </>
          }
          summaryValue={formatEuro(openBalanceTotal)}
          summaryLabel="Açık tutar"
          tone={openBalanceTotal > 0 ? "amber" : "emerald"}
          defaultOpen={openReportRows.length > 0}
          actions={
            <Link
              href={`/aidat-takip?month=${selectedMonth}`}
              className="text-sm font-bold text-amber-700 hover:underline"
            >
              Aidat takibini aç →
            </Link>
          }
        >
          {openReportRows.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1150px] text-left">
                <thead className="border-b border-slate-200 text-sm text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-bold">Öğrenci</th>
                    <th className="px-4 py-3 font-bold">Sınıf</th>
                    <th className="px-4 py-3 font-bold">Veli / İletişim</th>
                    <th className="px-4 py-3 text-right font-bold">
                      Beklenen
                    </th>
                    <th className="px-4 py-3 text-right font-bold">Ödenen</th>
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
                        <div className="mt-2">
                          <StatusPill
                            tone={row.studentIsActive ? "success" : "neutral"}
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
            <EmptyState
              title="Açık aidat bulunmuyor"
              description={`${formatMonth(
                selectedMonth
              )} döneminde tüm tanımlı öğrenci aidatları tamamlanmış görünüyor.`}
              action={
                <Link
                  href="/aidat-takip"
                  className="inline-flex rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 font-bold text-emerald-700 transition hover:bg-emerald-100"
                >
                  Aidat Takibine Git
                </Link>
              }
            />
          )}
        </CollapsibleReportBlock>

        <CollapsibleReportBlock
          eyebrow="AYRINTILI AİDAT RAPORU"
          title={`${formatMonth(selectedMonth)} Eğitim Aidatları`}
          description="Tüm öğrencilerin beklenen, ödenen ve açık eğitim aidatı durumları."
          summaryValue={reportRows.length}
          summaryLabel="Öğrenci kaydı"
          tone="blue"
          actions={
            <>
              <Link
                href="/odemeler/yeni"
                className="text-sm font-bold text-emerald-700 hover:underline"
              >
                Yeni ödeme ekle →
              </Link>
              <Link
                href={`/aidat-takip?month=${selectedMonth}`}
                className="text-sm font-bold text-blue-700 hover:underline"
              >
                Aidat takibini aç →
              </Link>
            </>
          }
        >
          {reportRows.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[950px] text-left">
                <thead className="border-b border-slate-200 text-sm text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-bold">Öğrenci</th>
                    <th className="px-4 py-3 font-bold">Sınıf</th>
                    <th className="px-4 py-3 text-right font-bold">
                      Beklenen
                    </th>
                    <th className="px-4 py-3 text-right font-bold">Ödenen</th>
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
                      <td className="px-4 py-4 font-bold text-slate-900">
                        {row.studentName}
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
                      <td
                        className={`px-4 py-4 text-right font-bold ${
                          row.outstandingAmount > 0
                            ? "text-red-700"
                            : "text-emerald-700"
                        }`}
                      >
                        {formatEuro(row.outstandingAmount)}
                      </td>
                      <td className="px-4 py-4">
                        <StatusPill tone={paymentStatusTone(row.paymentStatus)}>
                          {paymentStatusLabel(row.paymentStatus)}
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
            <EmptyState
              title="Eğitim aidatı kaydı bulunamadı"
              description={`${formatMonth(
                selectedMonth
              )} döneminde raporlanacak aktif eğitim kaydı bulunmuyor.`}
              action={
                <Link
                  href="/ogrenciler"
                  className="inline-flex rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700"
                >
                  Öğrencileri Gör
                </Link>
              }
            />
          )}
        </CollapsibleReportBlock>
      </div>
    </main>
  );
}