import Link from "next/link";
import { getLocale } from "next-intl/server";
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

const secondaryActionClass =
  "inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-center text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50";

const headerSecondaryActionClass =
  "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-center text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50";

const brandOutlineActionClass =
  "inline-flex min-h-10 items-center justify-center rounded-xl border border-[#264253]/30 bg-[#edf4f7] px-4 py-2 text-center text-sm font-black text-[#264253] shadow-sm transition hover:border-[#264253]/45 hover:bg-[#e3eef3]";

function getCurrentMonth() {
  const now = new Date();

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);

  const year =
    parts.find((part) => part.type === "year")?.value ??
    String(now.getFullYear());

  const month =
    parts.find((part) => part.type === "month")?.value ??
    String(now.getMonth() + 1).padStart(2, "0");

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

function formatShortMonth(monthValue: string, locale: string) {
  const [year, month] = monthValue.split("-");

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    month: "short",
    year: "2-digit",
  }).format(new Date(`${year}-${month}-01T12:00:00`));
}

function formatMonth(monthValue: string, locale: string) {
  const [year, month] = monthValue.split("-");

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    month: "long",
    year: "numeric",
  }).format(new Date(`${year}-${month}-01T12:00:00`));
}

function formatDate(dateValue: string, locale: string) {
  const date = new Date(`${dateValue.slice(0, 10)}T12:00:00`);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatRelatedMonth(dateValue: string | null, locale: string) {
  return dateValue ? formatMonth(dateValue.slice(0, 7), locale) : "—";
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

function formatPercent(amount: number, total: number, locale: string) {
  if (total <= 0) {
    return "0%";
  }

  return new Intl.NumberFormat(locale === "de" ? "de-DE" : "tr-TR", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(amount / total);
}

function incomePaymentTypeLabel(paymentType: string, isGerman: boolean) {
  const labels: Record<string, string> = {
    membership_fee: isGerman ? "Mitgliedsbeitrag" : "Üyelik Aidatı",
    donation: isGerman ? "Spende" : "Bağış",
    other: isGerman ? "Sonstige Einnahme" : "Diğer Gelir",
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

function paymentMethodLabel(paymentMethod: string, isGerman: boolean) {
  const labels: Record<string, string> = {
    cash: isGerman ? "Bar" : "Elden",
    manual_bank: isGerman ? "Bank" : "Banka",
  };

  return labels[paymentMethod] ?? paymentMethod;
}

function paymentMethodTone(paymentMethod: string) {
  return paymentMethod === "cash" ? ("warning" as const) : ("info" as const);
}

function donorTypeLabel(type: Donor["donor_type"], isGerman: boolean) {
  return type === "organization"
    ? isGerman
      ? "Organisation"
      : "Kurum"
    : isGerman
      ? "Person"
      : "Kişi";
}

function buildMemberName(member: AssociationMember, isGerman: boolean) {
  if (member.personal_data_erased) {
    return isGerman ? "Gelöschtes Mitglied" : "Silinmiş Üye";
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
  isGerman,
}: {
  payment: Payment;
  memberById: Map<string, string>;
  donorById: Map<string, string>;
  isGerman: boolean;
}) {
  if (payment.payment_type === "membership_fee") {
    const memberName = payment.association_member_id
      ? memberById.get(payment.association_member_id)
      : null;

    return {
      label: isGerman ? "Mitglied" : "Üye",
      name:
        memberName ??
        payment.payer_name ??
        (isGerman ? "Mitglied nicht gefunden" : "Üye bulunamadı"),
    };
  }

  if (payment.payment_type === "donation") {
    const donorName = payment.donor_id
      ? donorById.get(payment.donor_id)
      : null;

    return {
      label: isGerman ? "Spender" : "Bağışçı",
      name:
        donorName ??
        payment.payer_name ??
        (isGerman ? "Spender nicht gefunden" : "Bağışçı bulunamadı"),
    };
  }

  return {
    label: isGerman ? "Zahlende Person" : "Ödeyen",
    name:
      payment.payer_name ?? (isGerman ? "Nicht angegeben" : "Belirtilmemiş"),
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

function paymentStatusLabel(status: FeePaymentStatus, isGerman: boolean) {
  const labels: Record<FeePaymentStatus, string> = {
    paid: isGerman ? "Vollständig bezahlt" : "Tam ödendi",
    partial: isGerman ? "Teilzahlung" : "Kısmi ödeme",
    unpaid: isGerman ? "Keine Zahlung" : "Ödeme yok",
    not_set: isGerman ? "Beitrag nicht festgelegt" : "Aidat tanımsız",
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

  const locale = await getLocale();
  const isGerman = locale === "de";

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
  const expenses = (expensesResponse.data ?? []) as unknown as Expense[];
  const trendIncomePayments =
    (trendIncomeResponse.data ?? []) as TrendIncomePayment[];
  const trendExpenses = (trendExpensesResponse.data ?? []) as TrendExpense[];
  const guardianLinks =
    (guardianLinksResponse.data ?? []) as unknown as GuardianLink[];
  const members =
    (membersResponse.data ?? []) as unknown as AssociationMember[];
  const donors = (donorsResponse.data ?? []) as unknown as Donor[];

  const memberById = new Map(
    members.map((member) => [member.id, buildMemberName(member, isGerman)])
  );

  const donorById = new Map(
    donors.map((donor) => [
      donor.id,
      donor.personal_data_erased
        ? isGerman
          ? "Gelöschter Spender"
          : "Silinmiş Bağışçı"
        : `${donor.display_name} · ${donorTypeLabel(donor.donor_type, isGerman)}`,
    ])
  );

  const otherIncomeById = new Map<string, Payment>();

  [...periodLinkedIncome, ...datedOtherIncome].forEach((payment) => {
    otherIncomeById.set(payment.id, payment);
  });

  const otherIncome = Array.from(otherIncomeById.values())
    .filter((payment) =>
      isOtherIncomeInReportPeriod({ payment, monthStart, monthEnd })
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

    const currentAmount = paidAmountByStudentId.get(payment.student_id) ?? 0;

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

    if (!currentEnrollment || enrollment.start_date > currentEnrollment.start_date) {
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
      const paymentStatus = getFeePaymentStatus(expectedAmount, paidAmount);

      return {
        enrollmentId: enrollment.id,
        studentId: enrollment.student_id,
        studentName: `${student.first_name} ${student.last_name}`.trim(),
        studentIsActive: student.is_active,
        className:
          enrollment.classes?.name ??
          (isGerman ? "Keine Klasse angegeben" : "Sınıf belirtilmemiş"),
        hasPrimaryGuardian: Boolean(guardian),
        guardianName: guardian
          ? `${guardian.first_name} ${guardian.last_name}`.trim()
          : isGerman
            ? "Keine primäre Kontaktperson"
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

      return first.studentName.localeCompare(
        second.studentName,
        isGerman ? "de-DE" : "tr-TR"
      );
    });

  const openReportRows = reportRows.filter(
    (row) => row.outstandingAmount > 0
  );

  const expectedTotal = fromCents(
    reportRows.reduce((total, row) => total + toCents(row.expectedAmount), 0)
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
    otherIncome.reduce((total, payment) => total + toCents(payment.amount), 0)
  );

  const totalIncome = fromCents(
    incomePayments.reduce(
      (total, payment) => total + toCents(payment.amount),
      0
    )
  );

  const totalExpense = fromCents(
    expenses.reduce((total, expense) => total + toCents(expense.amount), 0)
  );

  const netBalance = fromCents(toCents(totalIncome) - toCents(totalExpense));

  const trendTotalsByMonth = new Map<
    string,
    { incomeCents: number; expenseCents: number }
  >(
    trendMonths.map((monthValue) => [
      monthValue,
      { incomeCents: 0, expenseCents: 0 },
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
        label: formatShortMonth(monthValue, locale),
        income: fromCents(monthTotals.incomeCents),
        expense: fromCents(monthTotals.expenseCents),
        net: fromCents(monthTotals.incomeCents - monthTotals.expenseCents),
      };
    }
  );

  const expenseCategoryMap = new Map<
    string,
    { totalAmount: number; count: number }
  >();

  expenses.forEach((expense) => {
    const categoryName =
      expense.expense_categories?.name ??
      (isGerman ? "Keine Kategorie angegeben" : "Kategori belirtilmemiş");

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

      return first.categoryName.localeCompare(
        second.categoryName,
        isGerman ? "de-DE" : "tr-TR"
      );
    });

  const financeSummaryCards = [
    {
      title: isGerman ? "GESAMTEINNAHMEN" : "TOPLAM GELİR",
      value: formatEuro(totalIncome),
      description: isGerman
        ? "Alle in diesem Monat nach Zahlungsdatum erfassten Einnahmen"
        : "Bu ay ödeme tarihiyle kaydedilmiş tüm gelirler",
      tone: "emerald",
    },
    {
      title: isGerman ? "GESAMTAUSGABEN" : "TOPLAM GİDER",
      value: formatEuro(totalExpense),
      description: isGerman
        ? "Alle gültigen Ausgaben dieses Monats"
        : "Bu ay kaydedilmiş geçerli giderler",
      tone: "red",
    },
    {
      title: isGerman ? "NETTOERGEBNIS" : "NET DURUM",
      value: formatEuro(netBalance),
      description: isGerman
        ? "Tatsächliche Einnahmen − tatsächliche Ausgaben"
        : "Gerçek gelir − gerçek gider",
      tone: netBalance >= 0 ? "brand" : "amber",
    },
  ] as const;

  const selectedMonthLabel = formatMonth(selectedMonth, locale);

  return (
    <main className="min-h-screen bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1320px]">
        <PageHeader
          eyebrow={isGerman ? "FINANZVERWALTUNG" : "FİNANS YÖNETİMİ"}
          title={
            isGerman ? "Beitrags- und Finanzbericht" : "Aidat ve Finans Raporu"
          }
          description={
            isGerman
              ? `Bildungsbeiträge, Einnahmen, Ausgaben und Nettoergebnis für ${selectedMonthLabel} gemeinsam auswerten.`
              : `${selectedMonthLabel} dönemi için eğitim aidatı, gelir, gider ve net finans durumunu birlikte incele.`
          }
          actions={
            <>
              <Link
                href="/finans-raporlari/yillik"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-5 py-3 text-center text-sm font-black text-white shadow-sm transition hover:-translate-y-0.5 hover:from-[#1d3542] hover:to-[#264253] motion-reduce:transform-none"
              >
                {isGerman ? "Jahresabrechnung" : "Yıl Sonu Raporu"}
              </Link>

              <Link
                href={`/finans-raporlari/excel?month=${selectedMonth}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-300 bg-emerald-50 px-5 py-3 text-center text-sm font-black text-emerald-800 shadow-sm transition hover:border-emerald-400 hover:bg-emerald-100"
              >
                {isGerman ? "Nach Excel exportieren" : "Excel’e Aktar"}
              </Link>

              <Link
                href={`/kasa-banka?month=${selectedMonth}`}
                className={headerSecondaryActionClass}
              >
                {isGerman ? "Kasse und Bank" : "Kasa ve Banka"}
              </Link>

              <Link href="/odemeler" className={headerSecondaryActionClass}>
                {isGerman ? "Zahlungen" : "Ödemeler"}
              </Link>
            </>
          }
        />

        {databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-800 shadow-sm"
          >
            <p className="font-black">
              {isGerman
                ? "Finanzbericht konnte nicht geladen werden."
                : "Finans raporu alınamadı."}
            </p>
            <p className="mt-1 text-sm leading-6">
              {isGerman
                ? "Bitte prüfe die Fehlermeldung im Terminal."
                : "Terminaldeki hata mesajını kontrol et."}
            </p>
          </div>
        )}

        <SectionCard
          className="mb-6"
          eyebrow={isGerman ? "BERICHTSZEITRAUM" : "RAPOR DÖNEMİ"}
          title={isGerman ? "Monatliche Berichtsansicht" : "Aylık rapor görünümü"}
          description={
            isGerman
              ? "Der ausgewählte Zeitraum aktualisiert Beiträge, Einnahmen, Ausgaben, Kategorien und Diagramme."
              : "Seçilen dönem; aidat, gelir, gider, kategori dağılımı ve grafik hesaplamalarının tamamını günceller."
          }
          actions={<StatusPill tone="info">{selectedMonthLabel}</StatusPill>}
        >
          <form
            method="get"
            className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="min-w-0 flex-1">
              <label
                htmlFor="month"
                className="mb-2 block text-sm font-black text-slate-700"
              >
                {isGerman ? "Berichtsmonat" : "Rapor ayı"}
              </label>

              <input
                id="month"
                name="month"
                type="month"
                defaultValue={selectedMonth}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white/95 px-4 py-3 text-sm font-bold text-slate-900 shadow-sm outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              />
            </div>

            <button
              type="submit"
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-6 py-3 text-sm font-black text-white shadow-sm transition hover:-translate-y-0.5 hover:from-[#1d3542] hover:to-[#264253] motion-reduce:transform-none"
            >
              {isGerman ? "Bericht anzeigen" : "Raporu Göster"}
            </button>
          </form>
        </SectionCard>

        <SectionCard
          className="mb-6"
          eyebrow={
            isGerman ? "FINANZÜBERSICHT DES ZEITRAUMS" : "DÖNEM FİNANS ÖZETİ"
          }
          title={
            isGerman
              ? "Einnahmen, Ausgaben und Nettoergebnis"
              : "Gelir, Gider ve Net Durum"
          }
          description={
            isGerman
              ? "Tatsächliche Geldflüsse des Monats und Finanztrend im Vergleich zu den vorherigen fünf Monaten."
              : "Seçilen ayın gerçek para giriş-çıkışı ve önceki beş ayla karşılaştırmalı finans eğilimi."
          }
          actions={
            <Link href={`/giderler?month=${selectedMonth}`} className={secondaryActionClass}>
              {isGerman ? "Ausgaben öffnen" : "Giderleri Aç"}
            </Link>
          }
        >
          <div className="grid min-w-0 gap-4 md:grid-cols-3">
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

          <div className="mt-5 min-w-0">
            <MonthlyFinanceTrendChart data={financeTrendData} />
          </div>
        </SectionCard>

        <SectionCard
          className="mb-6"
          eyebrow={isGerman ? "AUSGABENVERTEILUNG" : "GİDER DAĞILIMI"}
          title={
            isGerman
              ? "Verteilung nach Ausgabenkategorien"
              : "Gider Kategorilerine Göre Dağılım"
          }
          description={
            isGerman
              ? `Verteilung der gültigen Ausgaben im Zeitraum ${selectedMonthLabel} nach Kategorien.`
              : `${selectedMonthLabel} dönemindeki geçerli giderlerin kategori bazında dağılımı.`
          }
          actions={
            <Link href={`/giderler?month=${selectedMonth}`} className={secondaryActionClass}>
              {isGerman ? "Alle Ausgaben" : "Tüm Giderler"}
            </Link>
          }
        >
          {expenseCategoryRows.length > 0 ? (
            <div className="min-w-0 space-y-5">
              <ExpenseCategoryBarChart
                rows={expenseCategoryRows}
                monthLabel={selectedMonthLabel}
              />

              <details className="group min-w-0 overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm transition hover:border-slate-400">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-4 sm:px-5">
                  <div className="min-w-0">
                    <p className="break-words font-black text-slate-900">
                      {isGerman
                        ? "Detaillierte Kategorienverteilung"
                        : "Ayrıntılı Kategori Dağılımı"}
                    </p>
                    <p className="mt-1 break-words text-sm leading-6 text-slate-500">
                      {isGerman
                        ? "Anzahl der Einträge, Anteil an den Gesamtausgaben und Kategorienbeträge."
                        : "Kayıt sayısı, toplam gider içindeki pay ve kategori tutarları."}
                    </p>
                  </div>

                  <span
                    aria-hidden="true"
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-slate-300 bg-slate-100 text-lg font-black text-slate-600 shadow-sm transition group-open:rotate-45 motion-reduce:transition-none"
                  >
                    +
                  </span>
                </summary>

                <div className="grid min-w-0 gap-3 border-t border-slate-300 p-4 sm:grid-cols-2 lg:grid-cols-3">
                  {expenseCategoryRows.map((row) => (
                    <article
                      key={row.categoryName}
                      className="min-w-0 rounded-xl border border-slate-300 bg-slate-50 p-4 shadow-sm"
                    >
                      <p className="break-words font-black text-slate-900">
                        {row.categoryName}
                      </p>
                      <div className="mt-3 flex min-w-0 items-end justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-slate-500">
                            {row.count} {isGerman ? "Ausgaben" : "gider kaydı"}
                          </p>
                          <p className="mt-1 text-xs font-bold text-slate-600">
                            {isGerman ? "Anteil" : "Pay"}:{" "}
                            {formatPercent(row.totalAmount, totalExpense, locale)}
                          </p>
                        </div>
                        <p className="break-words text-right text-lg font-black tabular-nums text-red-700">
                          {formatEuro(row.totalAmount)}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              </details>
            </div>
          ) : (
            <EmptyState
              title={
                isGerman ? "Keine Ausgaben gefunden" : "Gider kaydı bulunamadı"
              }
              description={
                isGerman
                  ? `Im Zeitraum ${selectedMonthLabel} sind keine gültigen Ausgaben vorhanden.`
                  : `${selectedMonthLabel} döneminde geçerli gider kaydı bulunmuyor.`
              }
              action={
                <Link
                  href="/giderler/yeni"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-5 py-3 font-black text-white shadow-sm transition hover:-translate-y-0.5 hover:from-[#1d3542] hover:to-[#264253] motion-reduce:transform-none"
                >
                  {isGerman ? "+ Neue Ausgabe" : "+ Yeni Gider Ekle"}
                </Link>
              }
            />
          )}
        </SectionCard>

        <SectionCard
          className="mb-6"
          eyebrow={
            isGerman ? "ANALYSE DER BILDUNGSBEITRÄGE" : "EĞİTİM AİDATI ANALİZİ"
          }
          title={
            isGerman
              ? `${selectedMonthLabel} Beitragsstatus`
              : `${selectedMonthLabel} Aidat Durumu`
          }
          description={
            isGerman
              ? "Erwartete Bildungsbeiträge, eingegangene Zahlungen, offene Beträge und Zahlungsstatus der Schüler gemeinsam auswerten."
              : "Beklenen eğitim aidatını, tahsilatı, açık tutarı ve öğrenci ödeme dağılımını birlikte incele."
          }
          actions={
            <>
              <Link
                href={`/aidat-takip?month=${selectedMonth}`}
                className={brandOutlineActionClass}
              >
                {isGerman ? "Beitragsübersicht" : "Aidat Takibi"}
              </Link>
              <Link
                href="/odemeler/yeni"
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-black text-emerald-800 shadow-sm transition hover:border-emerald-400 hover:bg-emerald-100"
              >
                {isGerman ? "Zahlung erfassen" : "Ödeme Kaydet"}
              </Link>
            </>
          }
        >
          <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] xl:items-start">
            <FeeStatusDonutChart
              completedCount={fullyPaidCount}
              partialCount={partialPaymentCount}
              unpaidCount={unpaidCount}
              monthLabel={selectedMonthLabel}
            />

            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <article className="min-w-0 rounded-2xl border border-blue-300 bg-blue-50 p-4 shadow-sm">
                <p className="text-xs font-black tracking-[0.14em] text-blue-700">
                  {isGerman
                    ? "ERWARTETE BILDUNGSBEITRÄGE"
                    : "BEKLENEN EĞİTİM AİDATI"}
                </p>
                <p className="mt-3 break-words text-2xl font-black tabular-nums text-blue-900 sm:text-3xl">
                  {formatEuro(expectedTotal)}
                </p>
                <p className="mt-2 text-sm leading-6 text-blue-800">
                  {isGerman
                    ? "Summe der Monatsbeiträge aus aktiven Anmeldungen."
                    : "Aktif dönem kayıtlarındaki aylık aidatların toplamı."}
                </p>
              </article>

              <article className="min-w-0 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 shadow-sm">
                <p className="text-xs font-black tracking-[0.14em] text-emerald-700">
                  {isGerman ? "EINGEGANGEN" : "TAHSİL EDİLEN"}
                </p>
                <p className="mt-3 break-words text-2xl font-black tabular-nums text-emerald-800 sm:text-3xl">
                  {formatEuro(receivedCourseFeeTotal)}
                </p>
                <p className="mt-2 text-sm leading-6 text-emerald-800">
                  {isGerman
                    ? "Gültige Bildungsbeitragszahlungen für den ausgewählten Monat."
                    : "Seçilen ay için kaydedilmiş geçerli eğitim aidatı ödemeleri."}
                </p>
              </article>

              <article className="min-w-0 rounded-2xl border border-red-300 bg-red-50 p-4 shadow-sm">
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-black tracking-[0.14em] text-red-700">
                      {isGerman ? "OFFENER BETRAG" : "AÇIK KALAN TUTAR"}
                    </p>
                    <p className="mt-3 break-words text-2xl font-black tabular-nums text-red-800 sm:text-3xl">
                      {formatEuro(openBalanceTotal)}
                    </p>
                  </div>

                  <StatusPill
                    tone={openBalanceTotal > 0 ? "danger" : "success"}
                    shine={openBalanceTotal <= 0}
                    className="shrink-0"
                  >
                    {openBalanceTotal > 0
                      ? isGerman
                        ? `${openReportRows.length} Schüler`
                        : `${openReportRows.length} öğrenci`
                      : isGerman
                        ? "Abgeschlossen"
                        : "Tamamlandı"}
                  </StatusPill>
                </div>
                <p className="mt-2 text-sm leading-6 text-red-800">
                  {isGerman
                    ? "Gesamter Restbetrag aus Teil- oder nicht geleisteten Beiträgen."
                    : "Kısmi veya hiç ödeme yapılmamış aidatlardan kalan toplam."}
                </p>
              </article>

              <article className="min-w-0 rounded-2xl border border-slate-300 bg-slate-50 p-4 shadow-sm">
                <p className="text-xs font-black tracking-[0.14em] text-[#264253]">
                  {isGerman ? "SONSTIGE EINNAHMEN" : "DİĞER GELİRLER"}
                </p>
                <p className="mt-3 break-words text-2xl font-black tabular-nums text-slate-900 sm:text-3xl">
                  {formatEuro(otherIncomeTotal)}
                </p>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {isGerman
                    ? "Mitgliedsbeiträge, Spenden und sonstige Einnahmen."
                    : "Üyelik aidatı, bağış ve diğer gelir hareketleri."}
                </p>
              </article>

              <article className="min-w-0 rounded-2xl border border-slate-300 bg-slate-50 p-4 shadow-sm sm:col-span-2">
                <div className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs font-black tracking-[0.14em] text-slate-500">
                      {isGerman ? "EINZUGSQUOTE" : "TAHSİLAT ORANI"}
                    </p>
                    <p className="mt-2 break-words text-3xl font-black tabular-nums text-slate-900">
                      {formatPercent(
                        receivedCourseFeeTotal,
                        expectedTotal,
                        locale
                      )}
                    </p>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      {isGerman
                        ? "Anteil der eingegangenen Bildungsbeiträge am erwarteten Gesamtbetrag."
                        : "Beklenen eğitim aidatının tahsil edilen bölümü."}
                    </p>
                  </div>

                  <div className="flex min-w-0 flex-wrap gap-2">
                    <StatusPill tone="success">
                      {isGerman ? "Voll" : "Tam"}: {fullyPaidCount}
                    </StatusPill>
                    <StatusPill tone="warning">
                      {isGerman ? "Teilweise" : "Kısmi"}: {partialPaymentCount}
                    </StatusPill>
                    <StatusPill tone="danger">
                      {isGerman ? "Keine Zahlung" : "Ödeme yok"}: {unpaidCount}
                    </StatusPill>
                    {unconfiguredFeeCount > 0 && (
                      <StatusPill tone="neutral">
                        {isGerman ? "Beitrag nicht festgelegt" : "Aidat tanımsız"}:{" "}
                        {unconfiguredFeeCount}
                      </StatusPill>
                    )}
                  </div>
                </div>
              </article>
            </div>
          </div>
        </SectionCard>

        <div className="space-y-6">
          <CollapsibleReportBlock
            eyebrow={
              isGerman
                ? "MITGLIEDSBEITRÄGE / SPENDEN / SONSTIGE EINNAHMEN"
                : "ÜYELİK / BAĞIŞ / DİĞER GELİRLER"
            }
            title={
              isGerman
                ? `Sonstige Einnahmen · ${selectedMonthLabel}`
                : `${selectedMonthLabel} Dönemi Diğer Gelirleri`
            }
            description="Üyelik aidatı ve bağışlarda dönem bilgisi; diğer gelirlerde ödeme tarihi dikkate alınır."
            summaryValue={formatEuro(otherIncomeTotal)}
            summaryLabel={
              isGerman ? "Sonstige Einnahmen gesamt" : "Toplam diğer gelir"
            }
            tone="slate"
            actions={
              <>
                <Link
                  href={`/odemeler?paymentType=membership_fee&month=${selectedMonth}`}
                  className={secondaryActionClass}
                >
                  {isGerman ? "Mitgliedsbeiträge" : "Üyelik Ödemeleri"}
                </Link>
                <Link
                  href="/odemeler/yeni"
                  className="inline-flex min-h-10 items-center justify-center rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-black text-emerald-800 shadow-sm transition hover:border-emerald-400 hover:bg-emerald-100"
                >
                  {isGerman ? "Neue Einnahme" : "Yeni Gelir"}
                </Link>
              </>
            }
          >
            {otherIncome.length > 0 ? (
              <div className="grid min-w-0 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
                {otherIncome.map((payment) => {
                  const payerInfo = getIncomePayerInfo({
                    payment,
                    memberById,
                    donorById,
                    isGerman,
                  });

                  return (
                    <article
                      key={payment.id}
                      className="flex min-w-0 self-start flex-col rounded-2xl border border-slate-300 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-[#264253]/40 hover:shadow-md motion-reduce:transform-none"
                    >
                      <div className="flex min-w-0 items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-lg font-black leading-6 text-slate-950">
                            {payerInfo.name}
                          </p>
                          <p className="mt-1 text-xs font-semibold text-slate-400">
                            {payerInfo.label}
                          </p>
                        </div>

                        <StatusPill
                          tone={incomeTypeTone(payment.payment_type)}
                          className="shrink-0"
                        >
                          {incomePaymentTypeLabel(payment.payment_type, isGerman)}
                        </StatusPill>
                      </div>

                      <div className="mt-4 flex min-w-0 flex-wrap gap-2">
                        <StatusPill tone={paymentMethodTone(payment.payment_method)}>
                          {paymentMethodLabel(payment.payment_method, isGerman)}
                        </StatusPill>
                        <StatusPill tone="neutral">
                          {isGerman ? "Zeitraum" : "Dönem"}:{" "}
                          {formatRelatedMonth(payment.for_month, locale)}
                        </StatusPill>
                      </div>

                      <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2">
                        <div className="min-w-0 rounded-xl border border-slate-300 bg-slate-50 p-3">
                          <p className="text-[11px] font-black tracking-[0.12em] text-slate-400">
                            {isGerman ? "ZAHLUNGSDATUM" : "ÖDEME TARİHİ"}
                          </p>
                          <p className="mt-2 break-words text-sm font-bold text-slate-800">
                            {formatDate(payment.payment_date, locale)}
                          </p>
                        </div>

                        <div className="min-w-0 rounded-xl border border-emerald-300 bg-emerald-50 p-3">
                          <p className="text-[11px] font-black tracking-[0.12em] text-emerald-700">
                            {isGerman ? "BETRAG" : "TUTAR"}
                          </p>
                          <p className="mt-2 break-words text-lg font-black tabular-nums text-emerald-900">
                            {formatEuro(toNumber(payment.amount))}
                          </p>
                        </div>
                      </div>

                      <Link
                        href={`/odemeler/${payment.id}`}
                        className={`${secondaryActionClass} mt-4`}
                      >
                        {isGerman ? "Beleg öffnen" : "Makbuzu Aç"}
                      </Link>
                    </article>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                title={
                  isGerman
                    ? "Keine sonstigen Einnahmen gefunden"
                    : "Diğer gelir bulunamadı"
                }
                description={`${selectedMonthLabel} döneminde üyelik aidatı, bağış veya diğer gelir kaydı bulunmuyor.`}
                action={
                  <Link
                    href="/odemeler/yeni"
                    className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-5 py-3 font-black text-white shadow-sm transition hover:-translate-y-0.5 hover:from-[#1d3542] hover:to-[#264253] motion-reduce:transform-none"
                  >
                    {isGerman ? "+ Einnahme hinzufügen" : "+ Gelir Ekle"}
                  </Link>
                }
              />
            )}
          </CollapsibleReportBlock>

          <CollapsibleReportBlock
            eyebrow={
              isGerman
                ? "OFFENE BEITRÄGE MIT HANDLUNGSBEDARF"
                : "TAKİP GEREKTİREN AİDATLAR"
            }
            title={
              isGerman
                ? "Schüler mit offenen oder unvollständigen Zahlungen"
                : "Açık veya Eksik Ödemesi Olan Öğrenciler"
            }
            description={
              <>
                {selectedMonthLabel} döneminde{" "}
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
            summaryLabel={isGerman ? "Offener Betrag" : "Açık tutar"}
            tone={openBalanceTotal > 0 ? "amber" : "emerald"}
            defaultOpen={openReportRows.length > 0}
            actions={
              <Link
                href={`/aidat-takip?month=${selectedMonth}`}
                className={brandOutlineActionClass}
              >
                Aidat Takibi
              </Link>
            }
          >
            {openReportRows.length > 0 ? (
              <div className="grid min-w-0 items-start gap-4 xl:grid-cols-2">
                {openReportRows.map((row) => (
                  <article
                    key={row.enrollmentId}
                    className="flex min-w-0 self-start flex-col rounded-2xl border border-red-300 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md motion-reduce:transform-none sm:p-5"
                  >
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-lg font-black leading-6 text-slate-950">
                          {row.studentName}
                        </p>
                        <p className="mt-1 break-words text-sm font-semibold text-slate-500">
                          {row.className}
                        </p>
                      </div>

                      <StatusPill
                        tone={paymentStatusTone(row.paymentStatus)}
                        className="shrink-0"
                      >
                        {paymentStatusLabel(row.paymentStatus, isGerman)}
                      </StatusPill>
                    </div>

                    <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-3">
                      <div className="min-w-0 rounded-xl border border-blue-300 bg-blue-50 p-3">
                        <p className="text-[11px] font-black tracking-[0.12em] text-blue-700">
                          {isGerman ? "ERWARTET" : "BEKLENEN"}
                        </p>
                        <p className="mt-2 break-words text-lg font-black tabular-nums text-blue-900">
                          {formatEuro(row.expectedAmount)}
                        </p>
                      </div>

                      <div className="min-w-0 rounded-xl border border-emerald-300 bg-emerald-50 p-3">
                        <p className="text-[11px] font-black tracking-[0.12em] text-emerald-700">
                          {isGerman ? "BEZAHLT" : "ÖDENEN"}
                        </p>
                        <p className="mt-2 break-words text-lg font-black tabular-nums text-emerald-900">
                          {formatEuro(row.paidAmount)}
                        </p>
                      </div>

                      <div className="min-w-0 rounded-xl border border-red-300 bg-red-50 p-3">
                        <p className="text-[11px] font-black tracking-[0.12em] text-red-700">
                          {isGerman ? "OFFENER BETRAG" : "AÇIK TUTAR"}
                        </p>
                        <p className="mt-2 break-words text-lg font-black tabular-nums text-red-900">
                          {formatEuro(row.outstandingAmount)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 min-w-0 rounded-xl border border-slate-300 bg-slate-50 p-3">
                      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <p className="text-[11px] font-black tracking-[0.12em] text-slate-400">
                            {isGerman
                              ? "PRIMÄRE KONTAKTPERSON"
                              : "BİRİNCİL VELİ"}
                          </p>
                          <p className="mt-1 break-words text-sm font-bold text-slate-800">
                            {row.guardianName}
                          </p>
                        </div>

                        <StatusPill
                          tone={row.studentIsActive ? "success" : "neutral"}
                        >
                          {row.studentIsActive
                            ? isGerman
                              ? "Aktiver Schüler"
                              : "Aktif öğrenci"
                            : isGerman
                              ? "Inaktiver Schüler"
                              : "Pasif öğrenci"}
                        </StatusPill>
                      </div>

                      <div className="mt-2 flex min-w-0 flex-wrap gap-x-4 gap-y-1 text-sm">
                        {row.guardianPhone ? (
                          <a
                            href={`tel:${row.guardianPhone}`}
                            className="break-words font-bold text-[#264253] hover:underline"
                          >
                            {row.guardianPhone}
                          </a>
                        ) : (
                          <span className="text-slate-400">
                            {isGerman
                              ? "Keine Telefonnummer"
                              : "Telefon bilgisi yok"}
                          </span>
                        )}

                        {row.guardianEmail && (
                          <a
                            href={`mailto:${row.guardianEmail}`}
                            className="break-all text-[#264253] hover:underline"
                          >
                            {row.guardianEmail}
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex min-w-0 flex-col gap-2 pt-4 sm:flex-row sm:flex-wrap">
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
                        <span className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-400">
                          {isGerman
                            ? "Keine Kontaktperson hinterlegt"
                            : "Veli bilgisi yok"}
                        </span>
                      )}

                      {row.studentIsActive ? (
                        <Link
                          href={`/ogrenciler/${row.studentId}/odemeler/yeni`}
                          className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-black text-emerald-800 shadow-sm transition hover:border-emerald-400 hover:bg-emerald-100 sm:flex-none"
                        >
                          {isGerman ? "Zahlung erfassen" : "Ödeme Gir"}
                        </Link>
                      ) : (
                        <span className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-400 sm:flex-none">
                          {isGerman ? "Inaktiver Schüler" : "Pasif öğrenci"}
                        </span>
                      )}

                      <Link
                        href={`/ogrenciler/${row.studentId}`}
                        className={`${secondaryActionClass} sm:flex-none`}
                      >
                        {isGerman ? "Schüler öffnen" : "Öğrenciyi Aç"}
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                title={
                  isGerman ? "Keine offenen Beiträge" : "Açık aidat bulunmuyor"
                }
                description={`${selectedMonthLabel} döneminde tüm tanımlı öğrenci aidatları tamamlanmış görünüyor.`}
                action={
                  <Link
                    href={`/aidat-takip?month=${selectedMonth}`}
                    className={brandOutlineActionClass}
                  >
                    {isGerman
                      ? "Zur Beitragsübersicht"
                      : "Aidat Takibine Git"}
                  </Link>
                }
              />
            )}
          </CollapsibleReportBlock>

          <CollapsibleReportBlock
            eyebrow={
              isGerman ? "DETAILLIERTER BEITRAGSBERICHT" : "AYRINTILI AİDAT RAPORU"
            }
            title={
              isGerman
                ? `Bildungsbeiträge · ${selectedMonthLabel}`
                : `${selectedMonthLabel} Eğitim Aidatları`
            }
            description="Tüm öğrencilerin beklenen, ödenen ve açık eğitim aidatı durumları."
            summaryValue={reportRows.length}
            summaryLabel={isGerman ? "Schülereinträge" : "Öğrenci kaydı"}
            tone="blue"
            actions={
              <>
                <Link
                  href="/odemeler/yeni"
                  className="inline-flex min-h-10 items-center justify-center rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-black text-emerald-800 shadow-sm transition hover:border-emerald-400 hover:bg-emerald-100"
                >
                  {isGerman ? "Neue Zahlung" : "Yeni Ödeme"}
                </Link>
                <Link
                  href={`/aidat-takip?month=${selectedMonth}`}
                  className={brandOutlineActionClass}
                >
                  Aidat Takibi
                </Link>
              </>
            }
          >
            {reportRows.length > 0 ? (
              <div className="grid min-w-0 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
                {reportRows.map((row) => (
                  <article
                    key={row.enrollmentId}
                    className="flex min-w-0 self-start flex-col rounded-2xl border border-slate-300 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-[#264253]/40 hover:shadow-md motion-reduce:transform-none"
                  >
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="break-words font-black text-slate-950">
                          {row.studentName}
                        </p>
                        <p className="mt-1 break-words text-sm text-slate-500">
                          {row.className}
                        </p>
                      </div>

                      <StatusPill
                        tone={paymentStatusTone(row.paymentStatus)}
                        shine={row.paymentStatus === "paid"}
                        className="shrink-0"
                      >
                        {paymentStatusLabel(row.paymentStatus, isGerman)}
                      </StatusPill>
                    </div>

                    <div className="mt-4 grid min-w-0 grid-cols-3 gap-2">
                      <div className="min-w-0 rounded-xl border border-slate-300 bg-slate-50 p-3">
                        <p className="text-[10px] font-black tracking-[0.1em] text-slate-400">
                          BEKLENEN
                        </p>
                        <p className="mt-2 break-words text-sm font-black tabular-nums text-slate-900">
                          {formatEuro(row.expectedAmount)}
                        </p>
                      </div>

                      <div className="min-w-0 rounded-xl border border-emerald-300 bg-emerald-50 p-3">
                        <p className="text-[10px] font-black tracking-[0.1em] text-emerald-700">
                          ÖDENEN
                        </p>
                        <p className="mt-2 break-words text-sm font-black tabular-nums text-emerald-900">
                          {formatEuro(row.paidAmount)}
                        </p>
                      </div>

                      <div
                        className={`min-w-0 rounded-xl border p-3 ${
                          row.outstandingAmount > 0
                            ? "border-red-300 bg-red-50"
                            : "border-emerald-300 bg-emerald-50"
                        }`}
                      >
                        <p
                          className={`text-[10px] font-black tracking-[0.1em] ${
                            row.outstandingAmount > 0
                              ? "text-red-700"
                              : "text-emerald-700"
                          }`}
                        >
                          AÇIK
                        </p>
                        <p
                          className={`mt-2 break-words text-sm font-black tabular-nums ${
                            row.outstandingAmount > 0
                              ? "text-red-900"
                              : "text-emerald-900"
                          }`}
                        >
                          {formatEuro(row.outstandingAmount)}
                        </p>
                      </div>
                    </div>

                    <Link
                      href={`/ogrenciler/${row.studentId}`}
                      className={`${secondaryActionClass} mt-4`}
                    >
                      {isGerman ? "Schüler öffnen" : "Öğrenciyi Aç"}
                    </Link>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                title={
                  isGerman
                    ? "Keine Bildungsbeiträge gefunden"
                    : "Eğitim aidatı kaydı bulunamadı"
                }
                description={
                  isGerman
                    ? `Im Zeitraum ${selectedMonthLabel} sind keine aktiven Bildungsanmeldungen für den Bericht vorhanden.`
                    : `${selectedMonthLabel} döneminde raporlanacak aktif eğitim kaydı bulunmuyor.`
                }
                action={
                  <Link
                    href="/ogrenciler"
                    className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-5 py-3 font-black text-white shadow-sm transition hover:-translate-y-0.5 hover:from-[#1d3542] hover:to-[#264253] motion-reduce:transform-none"
                  >
                    {isGerman ? "Schüler anzeigen" : "Öğrencileri Gör"}
                  </Link>
                }
              />
            )}
          </CollapsibleReportBlock>
        </div>
      </div>
    </main>
  );
}
