import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAnyRole } from "@/lib/auth";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import FinanceOverviewChart from "@/components/dashboard/FinanceOverviewChart";
import FeeStatusDonutChart from "@/components/dashboard/FeeStatusDonutChart";
import ActivityCenter from "@/components/dashboard/ActivityCenter";
import ClassOverviewGrid, {
  type DashboardClassOverview,
} from "@/components/dashboard/ClassOverviewGrid";
import TeacherDashboard from "@/components/dashboard/TeacherDashboard";
import ParentDashboard from "@/components/dashboard/ParentDashboard";
import DashboardCalendarPanel from "@/components/dashboard/DashboardCalendarPanel";

type StudentRow = {
  id: string;
  is_active: boolean;
};

type EnrollmentRow = {
  student_id: string;
  class_id: string | null;
  monthly_fee: number | string;
  is_active: boolean;
};

type PaymentRow = {
  student_id: string | null;
  payment_type: string;
  payment_method: string;
  status: string;
  amount: number | string;
  for_month: string | null;
};

type IncomePaymentRow = {
  id: string;
  amount: number | string;
  payment_method: string;
  payment_date: string;
  status: string;
};

type ExpenseRow = {
  id: string;
  amount: number | string;
  payment_method: string;
  expense_date: string;
  status: string;
};

type FinanceAccount = {
  id: string;
  code: "cash" | "manual_bank";
  name: string;
  opening_balance: number | string;
  opening_balance_date: string;
  sort_order: number;
  is_active: boolean;
};

type RecentPayment = {
  id: string;
  student_id: string | null;
  payer_name: string | null;
  payment_type: string;
  payment_method: string;
  amount: number | string;
  payment_date: string;
  students: {
    first_name: string;
    last_name: string;
  } | null;
};

type RecentExpense = {
  id: string;
  expense_date: string;
  amount: number | string;
  payment_method: string;
  payee_name: string;
  expense_categories: {
    name: string;
  } | null;
};

type FacilityBooking = {
  id: string;
  usage_date: string;
  start_time: string;
  end_time: string;
  purpose: string;
  status: "planned" | "confirmed" | "cancelled";
  facility_areas: {
    name: string;
  } | null;
};

type ClassRoom = {
  id: string;
  name: string;
  academic_year: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
  room: string | null;
  is_active: boolean;
};

type Teacher = {
  id: string;
  display_name: string;
  is_active: boolean;
};

type ClassTeacherAssignment = {
  class_id: string;
  teacher_id: string;
  assignment_role: "responsible_tdb" | "quran_teacher";
  is_active: boolean;
};

type ClassFeeSummary = {
  expectedAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  studentCount: number;
  completedCount: number;
  partialCount: number;
  unpaidCount: number;
};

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

function getNumberLocale(locale: string) {
  return locale === "de" ? "de-DE" : "tr-TR";
}

function formatEuroValue(
  amount: number | string,
  locale: string
) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
  }).format(fromCents(toCents(amount)));
}

function getTodayInBerlin() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

function getCurrentMonthStart() {
  const today = getTodayInBerlin();
  const [year, month] = today.split("-");

  return `${year}-${month}-01`;
}

function getMonthEnd(monthStart: string) {
  const [yearText, monthText] = monthStart.split("-");
  const year = Number(yearText);
  const month = Number(monthText);

  const lastDay = new Date(Date.UTC(year, month, 0));

  return lastDay.toISOString().slice(0, 10);
}

function formatMonthLabelValue(
  dateValue: string,
  locale: string
) {
  const [year, month] = dateValue.split("-");

  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
  }).format(
    new Date(Number(year), Number(month) - 1, 1)
  );
}

function formatDateValue(
  value: string,
  locale: string
) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
  }).format(
    new Date(`${value.slice(0, 10)}T12:00:00`)
  );
}

function formatTime(value: string) {
  return value.slice(0, 5);
}

function resolveLabel(
  value: string,
  labels: Record<string, string>
) {
  return labels[value] ?? value;
}

function createEmptyClassFeeSummary(): ClassFeeSummary {
  return {
    expectedAmount: 0,
    paidAmount: 0,
    outstandingAmount: 0,
    studentCount: 0,
    completedCount: 0,
    partialCount: 0,
    unpaidCount: 0,
  };
}

function getRecentPaymentName(
  payment: RecentPayment,
  fallbackLabel: string
) {
  const studentName = payment.students
    ? `${payment.students.first_name} ${payment.students.last_name}`.trim()
    : "";

  return payment.payer_name || studentName || fallbackLabel;
}

export default async function Home() {
  const [currentUser, locale, t, navigationT, auditT] = await Promise.all([
    requireAnyRole("admin", "finance", "teacher", "guardian"),
    getLocale(),
    getTranslations("Dashboard"),
    getTranslations("Navigation"),
    getTranslations("FinalI18nAudit12.dashboard"),
  ]);

  const numberLocale = getNumberLocale(locale);

  const formatEuro = (amount: number | string) =>
    formatEuroValue(amount, numberLocale);

  const formatMonthLabel = (value: string) =>
    formatMonthLabelValue(value, numberLocale);

  const formatDate = (value: string) =>
    formatDateValue(value, numberLocale);

  const paymentTypeLabels: Record<string, string> = {
    course_fee: t("page.paymentTypes.courseFee"),
    membership_fee: t("page.paymentTypes.membershipFee"),
    donation: t("page.paymentTypes.donation"),
    other: t("page.paymentTypes.other"),
  };

  const paymentMethodLabels: Record<string, string> = {
    cash: t("page.paymentMethods.cash"),
    manual_bank: t("page.paymentMethods.bank"),
  };

  const paymentTypeLabel = (value: string) =>
    resolveLabel(value, paymentTypeLabels);

  const paymentMethodLabel = (value: string) =>
    resolveLabel(value, paymentMethodLabels);

  const today = getTodayInBerlin();
  const currentMonth = getCurrentMonthStart();
  const currentMonthEnd = getMonthEnd(currentMonth);

  const isAdmin = currentUser.role === "admin";

  const dashboardHeader =
    locale === "de"
      ? isAdmin
        ? {
            eyebrow: auditT("adminOverview"),
            title: "Verwaltungsdashboard",
            description:
              "Aktuelle Kennzahlen zu Bildung, Beiträgen, Finanzen und Vereinsabläufen.",
          }
        : {
            eyebrow: auditT("financeOverview"),
            title: "Finanzdashboard",
            description:
              "Aktuelle Übersicht über Einnahmen, Ausgaben, Bestände und offene Bildungsbeiträge.",
          }
      : isAdmin
        ? {
            eyebrow: auditT("adminOverview"),
            title: "Yönetim Dashboard'u",
            description:
              "Eğitim, aidat, finans ve dernek işlemlerinin güncel göstergelerini takip et.",
          }
        : {
            eyebrow: auditT("financeOverview"),
            title: "Finans Dashboard'u",
            description:
              "Gelir, gider, bakiye ve açık eğitim aidatlarının güncel özetini takip et.",
          };

  if (currentUser.role === "teacher") {
    return <TeacherDashboard currentUser={currentUser} />;
  }

  if (currentUser.role === "guardian") {
    return <ParentDashboard currentUser={currentUser} />;
  }

  const [
    studentsResponse,
    enrollmentsResponse,
    courseFeePaymentsResponse,
    classesResponse,
    teachersResponse,
    assignmentsResponse,
    incomePaymentsResponse,
    monthExpensesResponse,
    accountsResponse,
    allPaymentsResponse,
    allExpensesResponse,
    recentPaymentsResponse,
    recentExpensesResponse,
    upcomingBookingsResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("id, is_active")
      .eq("is_active", true),

    supabaseAdmin
      .from("enrollments")
      .select("student_id, class_id, monthly_fee, is_active")
      .eq("is_active", true),

    supabaseAdmin
      .from("payments")
      .select(
        "student_id, payment_type, payment_method, status, amount, for_month"
      )
      .eq("payment_type", "course_fee")
      .eq("status", "posted")
      .eq("for_month", currentMonth),

    supabaseAdmin
      .from("classes")
      .select(
        "id, name, academic_year, meeting_day, start_time, end_time, room, is_active"
      )
      .eq("is_active", true)
      .order("name"),

    supabaseAdmin
      .from("teachers")
      .select("id, display_name, is_active")
      .eq("is_active", true)
      .order("display_name"),

    supabaseAdmin
      .from("class_teacher_assignments")
      .select("class_id, teacher_id, assignment_role, is_active")
      .eq("is_active", true),

    supabaseAdmin
      .from("payments")
      .select("id, amount, payment_method, payment_date, status")
      .eq("status", "posted")
      .gte("payment_date", currentMonth)
      .lte("payment_date", currentMonthEnd),

    supabaseAdmin
      .from("expenses")
      .select("id, amount, payment_method, expense_date, status")
      .eq("status", "posted")
      .gte("expense_date", currentMonth)
      .lte("expense_date", currentMonthEnd),

    supabaseAdmin
      .from("finance_accounts")
      .select(
        "id, code, name, opening_balance, opening_balance_date, sort_order, is_active"
      )
      .eq("is_active", true)
      .order("sort_order"),

    supabaseAdmin
      .from("payments")
      .select("id, amount, payment_method, payment_date, status")
      .eq("status", "posted"),

    supabaseAdmin
      .from("expenses")
      .select("id, amount, payment_method, expense_date, status")
      .eq("status", "posted"),

    supabaseAdmin
      .from("payments")
      .select(
        "id, student_id, payer_name, payment_type, payment_method, amount, payment_date, students(first_name, last_name)"
      )
      .eq("status", "posted")
      .order("payment_date", { ascending: false })
      .limit(3),

    supabaseAdmin
      .from("expenses")
      .select(
        "id, expense_date, amount, payment_method, payee_name, expense_categories(name)"
      )
      .eq("status", "posted")
      .order("expense_date", { ascending: false })
      .limit(3),

    supabaseAdmin
      .from("facility_bookings")
      .select(
        "id, usage_date, start_time, end_time, purpose, status, facility_areas(name)"
      )
      .in("status", ["planned", "confirmed"])
      .gte("usage_date", today)
      .order("usage_date", { ascending: true })
      .order("start_time", { ascending: true })
      .limit(3),
  ]);

  const databaseError =
    studentsResponse.error ||
    enrollmentsResponse.error ||
    courseFeePaymentsResponse.error ||
    classesResponse.error ||
    teachersResponse.error ||
    assignmentsResponse.error ||
    incomePaymentsResponse.error ||
    monthExpensesResponse.error ||
    accountsResponse.error ||
    allPaymentsResponse.error ||
    allExpensesResponse.error ||
    recentPaymentsResponse.error ||
    recentExpensesResponse.error ||
    upcomingBookingsResponse.error;

  if (databaseError) {
    console.error(
      "[Dashboard database error]",
      JSON.stringify(
        {
          studentsError: studentsResponse.error,
          enrollmentsError: enrollmentsResponse.error,
          courseFeePaymentsError: courseFeePaymentsResponse.error,
          classesError: classesResponse.error,
          teachersError: teachersResponse.error,
          assignmentsError: assignmentsResponse.error,
          incomePaymentsError: incomePaymentsResponse.error,
          monthExpensesError: monthExpensesResponse.error,
          accountsError: accountsResponse.error,
          allPaymentsError: allPaymentsResponse.error,
          allExpensesError: allExpensesResponse.error,
          recentPaymentsError: recentPaymentsResponse.error,
          recentExpensesError: recentExpensesResponse.error,
          upcomingBookingsError: upcomingBookingsResponse.error,
        },
        null,
        2
      )
    );
  }

  const students = (studentsResponse.data ?? []) as StudentRow[];

  const enrollments =
    (enrollmentsResponse.data ?? []) as EnrollmentRow[];

  const courseFeePayments =
    (courseFeePaymentsResponse.data ?? []) as PaymentRow[];

  const classes = (classesResponse.data ?? []) as ClassRoom[];

  const teachers = (teachersResponse.data ?? []) as Teacher[];

  const assignments =
    (assignmentsResponse.data ?? []) as ClassTeacherAssignment[];

  const incomePayments =
    (incomePaymentsResponse.data ?? []) as IncomePaymentRow[];

  const monthExpenses =
    (monthExpensesResponse.data ?? []) as ExpenseRow[];

  const accounts =
    (accountsResponse.data ?? []) as FinanceAccount[];

  const allPayments =
    (allPaymentsResponse.data ?? []) as IncomePaymentRow[];

  const allExpenses =
    (allExpensesResponse.data ?? []) as ExpenseRow[];

  const recentPayments =
    (recentPaymentsResponse.data ?? []) as unknown as RecentPayment[];

  const recentExpenses =
    (recentExpensesResponse.data ?? []) as unknown as RecentExpense[];

  const upcomingBookings =
    (upcomingBookingsResponse.data ?? []) as unknown as FacilityBooking[];

  const teacherById = new Map(
    teachers.map((teacher) => [teacher.id, teacher.display_name])
  );

  const paymentCentsByStudentId = new Map<string, number>();

  courseFeePayments.forEach((payment) => {
    if (!payment.student_id) {
      return;
    }

    const previousCents =
      paymentCentsByStudentId.get(payment.student_id) ?? 0;

    paymentCentsByStudentId.set(
      payment.student_id,
      previousCents + toCents(payment.amount)
    );
  });

  const classIdByStudentId = new Map<string, string | null>();

  const classFeeSummaryById = new Map<string, ClassFeeSummary>();

  let totalExpectedCents = 0;
  let totalPaidCents = 0;
  let totalOutstandingCents = 0;

  let completedPaymentsCount = 0;
  let partialPaymentsCount = 0;
  let unpaidPaymentsCount = 0;

  enrollments.forEach((enrollment) => {
    const monthlyFeeCents = toCents(enrollment.monthly_fee);
    const paidCents =
      paymentCentsByStudentId.get(enrollment.student_id) ?? 0;

    const outstandingCents = Math.max(monthlyFeeCents - paidCents, 0);

    classIdByStudentId.set(enrollment.student_id, enrollment.class_id);

    totalExpectedCents += monthlyFeeCents;
    totalPaidCents += paidCents;
    totalOutstandingCents += outstandingCents;

    const paymentCompleted = paidCents >= monthlyFeeCents;
    const paymentPartial = paidCents > 0 && paidCents < monthlyFeeCents;

    if (paymentCompleted) {
      completedPaymentsCount += 1;
    } else if (paymentPartial) {
      partialPaymentsCount += 1;
    } else {
      unpaidPaymentsCount += 1;
    }

    if (!enrollment.class_id) {
      return;
    }

    const currentSummary =
      classFeeSummaryById.get(enrollment.class_id) ??
      createEmptyClassFeeSummary();

    currentSummary.expectedAmount += fromCents(monthlyFeeCents);
    currentSummary.paidAmount += fromCents(paidCents);
    currentSummary.outstandingAmount += fromCents(outstandingCents);
    currentSummary.studentCount += 1;

    if (paymentCompleted) {
      currentSummary.completedCount += 1;
    } else if (paymentPartial) {
      currentSummary.partialCount += 1;
    } else {
      currentSummary.unpaidCount += 1;
    }

    classFeeSummaryById.set(enrollment.class_id, currentSummary);
  });

  const teacherInfoByClassId = new Map<
    string,
    {
      responsibleTeachers: string[];
      quranTeachers: string[];
    }
  >();

  assignments.forEach((assignment) => {
    const teacherName = teacherById.get(assignment.teacher_id);

    if (!teacherName) {
      return;
    }

    const currentInfo = teacherInfoByClassId.get(
      assignment.class_id
    ) ?? {
      responsibleTeachers: [],
      quranTeachers: [],
    };

    if (assignment.assignment_role === "responsible_tdb") {
      currentInfo.responsibleTeachers.push(teacherName);
    }

    if (assignment.assignment_role === "quran_teacher") {
      currentInfo.quranTeachers.push(teacherName);
    }

    teacherInfoByClassId.set(assignment.class_id, currentInfo);
  });

  const studentsWithoutClass = students.filter((student) => {
    const classId = classIdByStudentId.get(student.id);

    return !classId;
  }).length;

  const totalExpectedAmount = fromCents(totalExpectedCents);
  const totalPaidAmount = fromCents(totalPaidCents);
  const totalOutstandingAmount = fromCents(totalOutstandingCents);

  const monthIncome = fromCents(
    incomePayments.reduce(
      (total, payment) => total + toCents(payment.amount),
      0
    )
  );

  const monthExpense = fromCents(
    monthExpenses.reduce(
      (total, expense) => total + toCents(expense.amount),
      0
    )
  );

  const monthNetBalance = fromCents(
    toCents(monthIncome) - toCents(monthExpense)
  );

  const accountRows = accounts.map((account) => {
    const openingBalanceCents = toCents(account.opening_balance);

    const incomeCents = allPayments
      .filter(
        (payment) =>
          payment.payment_method === account.code &&
          payment.payment_date >= account.opening_balance_date
      )
      .reduce((total, payment) => total + toCents(payment.amount), 0);

    const expenseCents = allExpenses
      .filter(
        (expense) =>
          expense.payment_method === account.code &&
          expense.expense_date >= account.opening_balance_date
      )
      .reduce((total, expense) => total + toCents(expense.amount), 0);

    const balanceCents = openingBalanceCents + incomeCents - expenseCents;

    return {
      code: account.code,
      name: account.name,
      balance: fromCents(balanceCents),
    };
  });

  const cashBalance =
    accountRows.find((account) => account.code === "cash")?.balance ?? 0;

  const bankBalance =
    accountRows.find((account) => account.code === "manual_bank")?.balance ??
    0;

  const totalRegisteredBalance = fromCents(
    toCents(cashBalance) + toCents(bankBalance)
  );

  const openStudentCount =
    partialPaymentsCount + unpaidPaymentsCount;

  type SummaryCard = {
    title: string;
    value: string;
    description: string;
    tone:
      | "slate"
      | "brand"
      | "blue"
      | "emerald"
      | "red"
      | "amber"
      | "violet";
  };

  const summaryCards: SummaryCard[] = isAdmin
    ? [
        {
          title: t("page.summaryCards.activeStudents.title"),
          value: students.length.toString(),
          description: t(
            "page.summaryCards.activeStudents.description"
          ),
          tone: "brand",
        },
        {
          title: t("page.summaryCards.activeClasses.title"),
          value: classes.length.toString(),
          description: t(
            "page.summaryCards.activeClasses.description"
          ),
          tone: "blue",
        },
        {
          title: t(
            "page.summaryCards.activeTeachers.title"
          ),
          value: teachers.length.toString(),
          description: t(
            "page.summaryCards.activeTeachers.description"
          ),
          tone: "violet",
        },
        {
          title: t("page.feeSummary.outstanding.label"),
          value: formatEuro(totalOutstandingAmount),
          description: t(
            "page.feeSummary.outstanding.description",
            {
              count: openStudentCount,
            }
          ),
          tone:
            totalOutstandingAmount > 0
              ? "red"
              : "emerald",
        },
      ]
    : [
        {
          title: t(
            "page.financeSummary.totalIncome.label"
          ),
          value: formatEuro(monthIncome),
          description: formatMonthLabel(currentMonth),
          tone: "emerald",
        },
        {
          title: t(
            "page.financeSummary.totalExpense.label"
          ),
          value: formatEuro(monthExpense),
          description: formatMonthLabel(currentMonth),
          tone: "red",
        },
        {
          title: t("page.financeSummary.net.label"),
          value: formatEuro(monthNetBalance),
          description: t(
            "page.financeSummary.net.description"
          ),
          tone:
            monthNetBalance >= 0
              ? "brand"
              : "amber",
        },
        {
          title: t("page.balances.total.label"),
          value: formatEuro(totalRegisteredBalance),
          description: t(
            "page.balances.total.description"
          ),
          tone: "blue",
        },
      ];

  const quickActions = isAdmin
    ? [
        {
          href: "/ogrenciler/yeni",
          title: t(
            "page.quickActions.newStudent.title"
          ),
          description: t(
            "page.quickActions.newStudent.description"
          ),
          className:
            "border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100",
        },
        {
          href: "/yoklama",
          title: t(
            "page.modules.links.attendance"
          ),
          description: t(
            "page.modules.education.description"
          ),
          className:
            "border-violet-200 bg-violet-50 text-violet-800 hover:bg-violet-100",
        },
        {
          href: "/odemeler/yeni",
          title: t(
            "page.quickActions.newIncome.title"
          ),
          description: t(
            "page.quickActions.newIncome.description"
          ),
          className:
            "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100",
        },
        {
          href: "/giderler/yeni",
          title: t(
            "page.quickActions.newExpense.title"
          ),
          description: t(
            "page.quickActions.newExpense.description"
          ),
          className:
            "border-red-200 bg-red-50 text-red-800 hover:bg-red-100",
        },
        {
          href: "/aidat-takip",
          title: t(
            "page.quickActions.feeTracking.title"
          ),
          description: t(
            "page.quickActions.feeTracking.description"
          ),
          className:
            "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100",
        },
        {
          href: "/kullanicilar",
          title: navigationT("items.users.label"),
          description: navigationT(
            "items.users.description"
          ),
          className:
            "border-[#264253]/20 bg-[#edf4f7] text-[#264253] hover:bg-[#dfecef]",
        },
      ]
    : [
        {
          href: "/odemeler/yeni",
          title: t(
            "page.quickActions.newIncome.title"
          ),
          description: t(
            "page.quickActions.newIncome.description"
          ),
          className:
            "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100",
        },
        {
          href: "/giderler/yeni",
          title: t(
            "page.quickActions.newExpense.title"
          ),
          description: t(
            "page.quickActions.newExpense.description"
          ),
          className:
            "border-red-200 bg-red-50 text-red-800 hover:bg-red-100",
        },
        {
          href: "/kasa-banka",
          title: t("page.modules.links.cashBank"),
          description: t(
            "page.balances.total.description"
          ),
          className:
            "border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100",
        },
        {
          href: "/finans-raporlari",
          title: t(
            "page.quickActions.financeReport.title"
          ),
          description: t(
            "page.quickActions.financeReport.description"
          ),
          className:
            "border-[#264253]/20 bg-[#edf4f7] text-[#264253] hover:bg-[#dfecef]",
        },
        {
          href: "/aidat-takip",
          title: t(
            "page.quickActions.feeTracking.title"
          ),
          description: t(
            "page.quickActions.feeTracking.description"
          ),
          className:
            "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100",
        },
        {
          href: "/uyeler",
          title: t("page.modules.links.members"),
          description: t(
            "page.modules.association.description"
          ),
          className:
            "border-violet-200 bg-violet-50 text-violet-800 hover:bg-violet-100",
        },
      ];

  const paymentActivities = recentPayments.map(
    (payment) => ({
      id: payment.id,
      title: getRecentPaymentName(
        payment,
        t("page.fallbacks.unspecified")
      ),
      description: `${paymentTypeLabel(
        payment.payment_type
      )} · ${paymentMethodLabel(
        payment.payment_method
      )}`,
      meta: formatDate(payment.payment_date),
      amount: toNumber(payment.amount),
      href: `/odemeler/${payment.id}`,
    })
  );

  const expenseActivities = recentExpenses.map(
    (expense) => ({
      id: expense.id,
      title: expense.payee_name,
      description: `${
        expense.expense_categories?.name ??
        t("page.fallbacks.categoryUnspecified")
      } · ${paymentMethodLabel(
        expense.payment_method
      )}`,
      meta: formatDate(expense.expense_date),
      amount: toNumber(expense.amount),
      href: `/giderler/${expense.id}`,
    })
  );

  const bookingActivities = upcomingBookings.map(
    (booking) => ({
      id: booking.id,
      title:
        booking.facility_areas?.name ??
        t("page.fallbacks.venueUsage"),
      description: booking.purpose,
      meta: `${formatDate(
        booking.usage_date
      )} · ${formatTime(
        booking.start_time
      )}–${formatTime(booking.end_time)}`,
      status: booking.status,
      href: "/mekan-kullanimi/rezervasyonlar",
    })
  );

  const classOverviewRows: DashboardClassOverview[] =
    classes.map((classRoom) => {
    const teacherInfo =
      teacherInfoByClassId.get(classRoom.id) ?? {
        responsibleTeachers: [],
        quranTeachers: [],
      };

    const feeSummary =
      classFeeSummaryById.get(classRoom.id) ??
      createEmptyClassFeeSummary();

      return {
        id: classRoom.id,
        name: classRoom.name,
        academicYear: classRoom.academic_year,
        meetingDay: classRoom.meeting_day,
        startTime: classRoom.start_time.slice(0, 5),
        endTime: classRoom.end_time.slice(0, 5),
        room: classRoom.room,
        studentCount: feeSummary.studentCount,
        responsibleTeachers: Array.from(
          new Set(teacherInfo.responsibleTeachers)
        ),
        quranTeachers: Array.from(
          new Set(teacherInfo.quranTeachers)
        ),
        expectedAmount: feeSummary.expectedAmount,
        outstandingAmount:
          feeSummary.outstandingAmount,
        completedCount: feeSummary.completedCount,
        partialCount: feeSummary.partialCount,
        unpaidCount: feeSummary.unpaidCount,
      };
    });
  /* KUBIFO_ADMIN_DASHBOARD_V2 */
  if (isAdmin) {
    const adminUi =
      locale === "de"
        ? {
            eyebrow: "VERWALTUNGSPORTAL",
            title: "Guten Morgen, die Verwaltungsübersicht ist bereit",
            description: "Bildung, Finanzen und offene Vorgänge auf einen Blick.",
            notifications: "Benachrichtigungen",
            newStudent: "Neuer Schüler",
            todayEyebrow: "HEUTE",
            todayTitle: "Offene Vorgänge",
            openFees: "Offene Bildungsbeiträge",
            openFeesDescription: "Schüler mit offenem oder teilweisem Beitrag",
            unassigned: "Schüler ohne Klasse",
            unassignedDescription: "Aktive Schüler ohne Klassenzuordnung",
            bookings: "Bevorstehende Reservierungen",
            bookingsDescription: "Geplante oder bestätigte Raumnutzungen",
            educationEyebrow: "BILDUNG",
            educationTitle: "Operative Übersicht",
            students: "Schüler",
            classes: "Klassen",
            teachers: "Lehrkräfte",
            classAction: "Klassen öffnen",
            attendanceAction: "Anwesenheit",
            curriculumAction: "Lehrplan",
            financeEyebrow: "FINANZEN",
            financeTitle: "Monatsübersicht",
            income: "Einnahmen",
            expense: "Ausgaben",
            net: "Netto",
            reports: "Finanzberichte",
            currentEyebrow: "AKTUELL",
            currentTitle: "Letzte Vorgänge",
            quickTitle: "Schnellaktionen",
            quickDescription: "Häufig verwendete Verwaltungsaktionen.",
            detailedFinance: "Detaillierte Finanzen",
            feeTracking: "Beitragsübersicht",
            classOverview: "Klassenübersicht",
          }
        : {
            eyebrow: auditT("managementPortal"),
            title: "Günaydın, yönetim özeti hazır",
            description: "Eğitim, finans ve bekleyen operasyonları tek bakışta takip et.",
            notifications: "Bildirimler",
            newStudent: "Yeni Öğrenci",
            todayEyebrow: "BUGÜN",
            todayTitle: "Dikkat gerektiren işler",
            openFees: "Açık eğitim aidatları",
            openFeesDescription: "Eksik veya kısmi ödemesi bulunan öğrenciler",
            unassigned: "Sınıfa atanmamış öğrenciler",
            unassignedDescription: "Aktif olup sınıf bağlantısı olmayan öğrenciler",
            bookings: "Yaklaşan rezervasyonlar",
            bookingsDescription: "Planlanan veya onaylanan mekan kullanımları",
            educationEyebrow: "EĞİTİM",
            educationTitle: "Operasyon özeti",
            students: "Öğrenciler",
            classes: "Sınıflar",
            teachers: "Öğretmenler",
            classAction: "Sınıfları Aç",
            attendanceAction: "Yoklama",
            curriculumAction: "Müfredat",
            financeEyebrow: "FİNANS",
            financeTitle: "Aylık özet",
            income: "Gelir",
            expense: "Gider",
            net: "Net",
            reports: "Finans Raporları",
            currentEyebrow: "GÜNCEL",
            currentTitle: "Son hareketler",
            quickTitle: "Hızlı İşlemler",
            quickDescription: "En sık kullanılan yönetim işlemleri.",
            detailedFinance: "Detaylı Finans",
            feeTracking: "Aidat Takip",
            classOverview: "Sınıf Özeti",
          };

    const criticalCount =
      (openStudentCount > 0 ? 1 : 0) +
      (studentsWithoutClass > 0 ? 1 : 0) +
      (upcomingBookings.length > 0 ? 1 : 0);

    return (
      <main className="min-h-screen overflow-x-clip bg-[#f6f8fa] p-4 text-slate-900 sm:p-6 md:p-8">
        <div className="mx-auto max-w-[1440px]">
          <header className="mb-5 rounded-2xl bg-white p-5 sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-[0.12em] text-violet-600">{adminUi.eyebrow}</p>
                <h1 className="mt-2 break-words text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">{adminUi.title}</h1>
                <p className="mt-2 text-sm font-medium leading-6 text-slate-500">{adminUi.description}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href="/bildirimler" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-4 text-sm font-black text-white shadow-[0_8px_18px_rgba(38,66,83,0.18)] transition hover:bg-[#1b3140]">{adminUi.notifications}</Link>
                <Link href="/ogrenciler/yeni" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-4 text-sm font-black text-white transition hover:bg-[#1b3140]">{adminUi.newStudent}</Link>
              </div>
            </div>
          </header>

          {databaseError && (
            <div role="alert" className="mb-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800">
              <p className="font-bold">{t("page.databaseError.title")}</p>
              <p className="mt-1 text-sm leading-6">{t("page.databaseError.description")}</p>
            </div>
          )}

          <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {summaryCards.map((card) => (
              <StatCard key={card.title} title={card.title} value={card.value} description={card.description} tone={card.tone} className="min-w-0" />
            ))}
          </section>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_350px]">
            <div className="min-w-0 space-y-5">
              <section className="relative overflow-hidden rounded-[26px] border-2 border-amber-200 bg-white shadow-[0_12px_30px_rgba(15,23,42,0.06)]">
                <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-amber-400 via-orange-400 to-amber-300" />
                <div className="border-b border-amber-100 bg-gradient-to-r from-amber-50/80 via-white to-white px-5 pb-4 pt-6 sm:px-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[12px] font-black uppercase tracking-[0.12em] text-amber-700">{adminUi.todayEyebrow}</p>
                      <h2 className="mt-1 text-xl font-black tracking-tight text-slate-950">{adminUi.todayTitle}</h2>
                    </div>
                    {criticalCount > 0 && <span className="rounded-full bg-amber-100 px-3 py-1.5 text-[12px] font-black text-amber-800">{criticalCount}</span>}
                  </div>
                </div>
                <div className="space-y-3 p-5 sm:p-6">
                  {openStudentCount > 0 && (
                    <Link href="/aidat-takip" className="group flex min-w-0 items-center gap-4 rounded-2xl border border-red-200 bg-white p-4 transition hover:border-red-300 hover:bg-red-50/50 hover:shadow-sm">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-50 text-sm font-black text-red-600">!</span>
                      <span className="min-w-0 flex-1"><span className="block text-sm font-black text-slate-900">{adminUi.openFees}</span><span className="mt-0.5 block text-xs font-semibold text-slate-500">{openStudentCount} · {adminUi.openFeesDescription}</span></span><span className="text-xl font-black text-slate-400">›</span>
                    </Link>
                  )}
                  {studentsWithoutClass > 0 && (
                    <Link href="/ogrenciler" className="group flex min-w-0 items-center gap-4 rounded-2xl border border-amber-200 bg-white p-4 transition hover:border-amber-300 hover:bg-amber-50/50 hover:shadow-sm">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-sm font-black text-amber-600">!</span>
                      <span className="min-w-0 flex-1"><span className="block text-sm font-black text-slate-900">{adminUi.unassigned}</span><span className="mt-0.5 block text-xs font-semibold text-slate-500">{studentsWithoutClass} · {adminUi.unassignedDescription}</span></span><span className="text-xl font-black text-slate-400">›</span>
                    </Link>
                  )}
                  {upcomingBookings.length > 0 && (
                    <Link href="/mekan-kullanimi/rezervasyonlar" className="group flex min-w-0 items-center gap-4 rounded-2xl border border-sky-200 bg-white p-4 transition hover:border-sky-300 hover:bg-sky-50/50 hover:shadow-sm">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sm font-black text-sky-600">i</span>
                      <span className="min-w-0 flex-1"><span className="block text-sm font-black text-slate-900">{adminUi.bookings}</span><span className="mt-0.5 block text-xs font-semibold text-slate-500">{upcomingBookings.length} · {adminUi.bookingsDescription}</span></span><span className="text-xl font-black text-slate-400">›</span>
                    </Link>
                  )}
                  {criticalCount === 0 && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">✓</div>}
                </div>
              </section>

              <section className="relative overflow-hidden rounded-[26px] border-2 border-[#b8cbd6] bg-white shadow-[0_12px_30px_rgba(15,23,42,0.06)]">
                <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#264253] via-blue-500 to-violet-500" />
                <div className="border-b border-slate-200 bg-gradient-to-r from-[#f1f6f8] via-white to-violet-50/40 px-5 pb-4 pt-6 sm:px-6">
                  <p className="text-[12px] font-black uppercase tracking-[0.12em] text-[#264253]">{adminUi.educationEyebrow}</p>
                  <h2 className="mt-1 text-xl font-black tracking-tight text-slate-950">{adminUi.educationTitle}</h2>
                </div>
                <div className="p-5 sm:p-6">
                  <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl bg-violet-50 p-4"><p className="text-[10px] font-black uppercase text-slate-500">{adminUi.students}</p><p className="mt-1 text-2xl font-black text-slate-950">{students.length}</p></div>
                  <div className="rounded-2xl bg-sky-50 p-4"><p className="text-[10px] font-black uppercase text-slate-500">{adminUi.classes}</p><p className="mt-1 text-2xl font-black text-slate-950">{classes.length}</p></div>
                  <div className="rounded-2xl bg-emerald-50 p-4"><p className="text-[10px] font-black uppercase text-slate-500">{adminUi.teachers}</p><p className="mt-1 text-2xl font-black text-slate-950">{teachers.length}</p></div>
                </div>
                <div className="mt-5 flex flex-wrap gap-3">
                    <Link href="/siniflar" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-4 text-[13px] font-black text-white shadow-[0_6px_14px_rgba(38,66,83,0.16)] transition hover:bg-[#1b3140]">{adminUi.classAction}</Link>
                    <Link href="/yoklama" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-4 text-[13px] font-black text-white shadow-[0_6px_14px_rgba(38,66,83,0.16)] transition hover:bg-[#1b3140]">{adminUi.attendanceAction}</Link>
                    <Link href="/mufredat" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-4 text-[13px] font-black text-white shadow-[0_6px_14px_rgba(38,66,83,0.16)] transition hover:bg-[#1b3140]">{adminUi.curriculumAction}</Link>
                  </div>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-[18px]">
                <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-[0.1em] text-violet-600">{adminUi.financeEyebrow}</p><h2 className="mt-1 text-lg font-black text-slate-950">{adminUi.financeTitle}</h2></div><Link href="/finans-raporlari" className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-black text-[#264253]">{adminUi.reports}</Link></div>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl bg-emerald-50 p-4"><p className="text-[10px] font-black uppercase text-slate-500">{adminUi.income}</p><p className="mt-1 text-xl font-black text-emerald-800">{formatEuro(monthIncome)}</p></div>
                  <div className="rounded-2xl bg-red-50 p-4"><p className="text-[10px] font-black uppercase text-slate-500">{adminUi.expense}</p><p className="mt-1 text-xl font-black text-red-800">{formatEuro(monthExpense)}</p></div>
                  <div className="rounded-2xl bg-sky-50 p-4"><p className="text-[10px] font-black uppercase text-slate-500">{adminUi.net}</p><p className="mt-1 text-xl font-black text-[#264253]">{formatEuro(monthNetBalance)}</p></div>
                </div>
                <details className="group mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-md open:border-violet-200 open:ring-2 open:ring-violet-100">
                  <summary className="flex cursor-pointer list-none items-center gap-3 p-4 transition hover:bg-violet-50/40">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-base font-black text-violet-700">
                      €
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-black text-slate-900">
                        {adminUi.detailedFinance}
                      </span>
                      <span className="mt-0.5 block text-xs font-semibold text-slate-500">
                        {formatMonthLabel(currentMonth)} · {formatEuro(monthNetBalance)}
                      </span>
                    </span>

                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-black text-slate-500 transition group-open:rotate-180 group-open:bg-violet-100 group-open:text-violet-700">
                      ▼
                    </span>
                  </summary>

                  <div className="border-t border-slate-200 p-4">
                    <FinanceOverviewChart
                      income={monthIncome}
                      expense={monthExpense}
                      net={monthNetBalance}
                      monthLabel={formatMonthLabel(currentMonth)}
                    />
                  </div>
                </details>
              </section>

              <details className="group overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-0.5 hover:border-amber-200 hover:shadow-md open:border-amber-200 open:ring-2 open:ring-amber-100">
                <summary className="flex cursor-pointer list-none items-center gap-3 p-4 sm:p-5 transition hover:bg-amber-50/40">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-base font-black text-amber-700">
                    €
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-black text-slate-900 sm:text-base">
                      {adminUi.feeTracking}
                    </span>
                    <span className="mt-0.5 block text-xs font-semibold text-slate-500">
                      {openStudentCount} · {formatEuro(totalOutstandingAmount)}
                    </span>
                  </span>

                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-black text-slate-500 transition group-open:rotate-180 group-open:bg-amber-100 group-open:text-amber-700">
                    ▼
                  </span>
                </summary>

                <div className="border-t border-slate-200 p-5">
                  <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
                    <FeeStatusDonutChart
                      completedCount={completedPaymentsCount}
                      partialCount={partialPaymentsCount}
                      unpaidCount={unpaidPaymentsCount}
                      monthLabel={formatMonthLabel(currentMonth)}
                    />

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl bg-emerald-50 p-4">
                        <p className="text-xs font-black text-emerald-700">
                          {formatEuro(totalPaidAmount)}
                        </p>
                      </div>

                      <div className="rounded-xl bg-red-50 p-4">
                        <p className="text-xs font-black text-red-700">
                          {formatEuro(totalOutstandingAmount)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </details>

              <details className="group overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md open:border-sky-200 open:ring-2 open:ring-sky-100">
                <summary className="flex cursor-pointer list-none items-center gap-3 p-4 sm:p-5 transition hover:bg-sky-50/40">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-base font-black text-sky-700">
                    #
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-black text-slate-900 sm:text-base">
                      {adminUi.classOverview}
                    </span>
                    <span className="mt-0.5 block text-xs font-semibold text-slate-500">
                      {classes.length} {adminUi.classes} · {students.length} {adminUi.students}
                    </span>
                  </span>

                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-black text-slate-500 transition group-open:rotate-180 group-open:bg-sky-100 group-open:text-sky-700">
                    ▼
                  </span>
                </summary>

                <div className="border-t border-slate-200 p-5">
                  <ClassOverviewGrid
                    classes={classOverviewRows}
                    monthLabel={formatMonthLabel(currentMonth)}
                  />
                </div>
              </details>
            </div>

            <aside className="min-w-0 space-y-4">
              <DashboardCalendarPanel
                currentUser={currentUser}
                locale={locale === "de" ? "de" : "tr"}
              />

              <section className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-[10px] font-black uppercase tracking-[0.1em] text-violet-600">{adminUi.currentEyebrow}</p><h2 className="mt-1 text-lg font-black text-slate-950">{adminUi.currentTitle}</h2>
                <div className="mt-3 space-y-3">
                  {paymentActivities.slice(0, 2).map((item) => <Link key={item.id} href={item.href} className="block rounded-xl border border-emerald-100 bg-emerald-50 p-3"><p className="truncate text-sm font-black text-slate-900">{item.title}</p><p className="mt-1 text-xs font-semibold text-slate-500">{item.meta} · {formatEuro(item.amount)}</p></Link>)}
                  {expenseActivities.slice(0, 2).map((item) => <Link key={item.id} href={item.href} className="block rounded-xl border border-red-100 bg-red-50 p-3"><p className="truncate text-sm font-black text-slate-900">{item.title}</p><p className="mt-1 text-xs font-semibold text-slate-500">{item.meta} · {formatEuro(item.amount)}</p></Link>)}
                  {bookingActivities.slice(0, 1).map((item) => <Link key={item.id} href={item.href} className="block rounded-xl border border-sky-100 bg-sky-50 p-3"><p className="truncate text-sm font-black text-slate-900">{item.title}</p><p className="mt-1 text-xs font-semibold text-slate-500">{item.meta}</p></Link>)}
                </div>
              </section>

              <section className="rounded-[22px] bg-[#264253] p-5 text-white shadow-[0_10px_28px_rgba(38,66,83,0.16)]">
                <h2 className="text-xl font-black">{adminUi.quickTitle}</h2>
                <p className="mt-1 text-[13px] font-semibold leading-5 text-slate-300">{adminUi.quickDescription}</p>
                <div className="mt-4 grid gap-2.5">
                  {quickActions.map((action) => (
                    <Link
                      key={action.href}
                      href={action.href}
                      className="group inline-flex min-h-11 items-center rounded-xl border border-white/80 bg-white px-4 text-sm font-black text-[#264253] transition hover:border-white hover:bg-[#1b3140] hover:text-white"
                    >
                      {action.title}
                      <span aria-hidden="true" className="ml-auto transition-transform group-hover:translate-x-0.5">→</span>
                    </Link>
                  ))}
                </div>
              </section>
            </aside>
          </div>


        </div>
      </main>
    );
  }



  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1440px]">
        <PageHeader
          className="mb-6"
          eyebrow={dashboardHeader.eyebrow}
          title={dashboardHeader.title}
          description={dashboardHeader.description}
          actions={
            <>
              <Link
                href={
                  isAdmin
                    ? "/ogrenciler/yeni"
                    : "/odemeler/yeni"
                }
                className={`inline-flex min-h-11 items-center justify-center rounded-xl px-5 py-3 text-center text-sm font-bold text-white transition ${
                  isAdmin
                    ? "bg-blue-600 hover:bg-blue-700"
                    : "bg-emerald-600 hover:bg-emerald-700"
                }`}
              >
                {isAdmin
                  ? t(
                      "page.quickActions.newStudent.title"
                    )
                  : t("page.header.addIncome")}
              </Link>

              <Link
                href={
                  isAdmin
                    ? "/yoklama"
                    : "/finans-raporlari"
                }
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#264253]/20 bg-[#edf4f7] px-5 py-3 text-center text-sm font-bold text-[#264253] transition hover:bg-[#dfecef]"
              >
                {isAdmin
                  ? t("page.modules.links.attendance")
                  : t("page.header.financeReport")}
              </Link>
            </>
          }
        />

        {databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              {t("page.databaseError.title")}
            </p>

            <p className="mt-1 text-sm leading-6">
              {t(
                "page.databaseError.description"
              )}
            </p>
          </div>
        )}

        <section
          className={`mb-6 grid gap-4 sm:grid-cols-2 ${
            summaryCards.length === 4
              ? "xl:grid-cols-4"
              : "xl:grid-cols-3"
          }`}
        >
          {summaryCards.map((card) => (
            <StatCard
              key={card.title}
              title={card.title}
              value={card.value}
              description={card.description}
              tone={card.tone}
              className="min-w-0 p-5"
            />
          ))}
        </section>

        <SectionCard
          className="mb-6 overflow-hidden"
          eyebrow={t(
            "page.quickSection.eyebrow"
          )}
          title={t("page.quickSection.title")}
          description={t(
            "page.quickSection.description"
          )}
        >
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {quickActions.map((action) => (
              <Link
                key={action.href}
                href={action.href}
                className={`group/action min-w-0 rounded-2xl border p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none ${action.className}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words font-black leading-5">
                      {action.title}
                    </p>

                    <p className="mt-1 text-xs leading-5 opacity-80">
                      {action.description}
                    </p>
                  </div>

                  <span
                    aria-hidden="true"
                    className="shrink-0 text-sm font-black opacity-40 transition group-hover/action:translate-x-0.5 group-hover/action:opacity-100"
                  >
                    →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          className="mb-6 overflow-hidden"
          eyebrow={t(
            "page.financeSummary.eyebrow",
            {
              month: formatMonthLabel(
                currentMonth
              ).toLocaleUpperCase(
                numberLocale
              ),
            }
          )}
          title={t("page.financeSummary.title")}
          description={t(
            "page.financeSummary.description"
          )}
          actions={
            <Link
              href="/kasa-banka"
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-[#264253] transition hover:bg-slate-50"
            >
              {t(
                "page.modules.links.cashBank"
              )}
            </Link>
          }
        >
          <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.28fr)_minmax(280px,0.72fr)]">
            <div className="min-w-0">
              <FinanceOverviewChart
                income={monthIncome}
                expense={monthExpense}
                net={monthNetBalance}
                monthLabel={formatMonthLabel(
                  currentMonth
                )}
              />
            </div>

            <div className="grid min-w-0 gap-3">
              <article className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-black tracking-[0.14em] text-emerald-700">
                      {t(
                        "page.financeSummary.totalIncome.label"
                      )}
                    </p>

                    <p className="mt-2 break-words text-2xl font-black tabular-nums text-emerald-800">
                      {formatEuro(monthIncome)}
                    </p>
                  </div>

                  <span
                    aria-hidden="true"
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-100 text-lg font-black text-emerald-700"
                  >
                    +
                  </span>
                </div>
              </article>

              <article className="rounded-2xl border border-red-200 bg-red-50 p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-black tracking-[0.14em] text-red-700">
                      {t(
                        "page.financeSummary.totalExpense.label"
                      )}
                    </p>

                    <p className="mt-2 break-words text-2xl font-black tabular-nums text-red-800">
                      {formatEuro(monthExpense)}
                    </p>
                  </div>

                  <span
                    aria-hidden="true"
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-red-100 text-lg font-black text-red-700"
                  >
                    −
                  </span>
                </div>
              </article>

              <article
                className={`rounded-2xl border p-4 ${
                  monthNetBalance >= 0
                    ? "border-[#264253]/20 bg-[#edf4f7]"
                    : "border-amber-200 bg-amber-50"
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-black tracking-[0.14em] ${
                        monthNetBalance >= 0
                          ? "text-[#264253]"
                          : "text-amber-700"
                      }`}
                    >
                      {t(
                        "page.financeSummary.net.label"
                      )}
                    </p>

                    <p
                      className={`mt-2 break-words text-2xl font-black tabular-nums ${
                        monthNetBalance >= 0
                          ? "text-[#264253]"
                          : "text-amber-800"
                      }`}
                    >
                      {formatEuro(
                        monthNetBalance
                      )}
                    </p>
                  </div>

                  <span
                    aria-hidden="true"
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-lg font-black ${
                      monthNetBalance >= 0
                        ? "bg-white text-[#264253]"
                        : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    =
                  </span>
                </div>
              </article>

              <article className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <p className="text-xs font-black tracking-[0.14em] text-slate-500">
                    {t(
                      "page.balances.total.label"
                    )}
                  </p>

                  <p className="text-lg font-black tabular-nums text-[#264253]">
                    {formatEuro(
                      totalRegisteredBalance
                    )}
                  </p>
                </div>

                <dl className="mt-3 grid gap-2 text-sm">
                  <div className="flex min-w-0 items-center justify-between gap-4 rounded-xl bg-emerald-50 px-3 py-2">
                    <dt className="font-bold text-emerald-800">
                      {t(
                        "page.balances.cash.label"
                      )}
                    </dt>

                    <dd className="shrink-0 font-black tabular-nums text-emerald-800">
                      {formatEuro(cashBalance)}
                    </dd>
                  </div>

                  <div className="flex min-w-0 items-center justify-between gap-4 rounded-xl bg-blue-50 px-3 py-2">
                    <dt className="font-bold text-blue-800">
                      {t(
                        "page.balances.bank.label"
                      )}
                    </dt>

                    <dd className="shrink-0 font-black tabular-nums text-blue-800">
                      {formatEuro(bankBalance)}
                    </dd>
                  </div>
                </dl>
              </article>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          className="mb-6 overflow-hidden"
          eyebrow={t(
            "page.feeSummary.eyebrow"
          )}
          title={t(
            "page.feeSummary.title",
            {
              month:
                formatMonthLabel(
                  currentMonth
                ),
            }
          )}
          description={t(
            "page.feeSummary.description"
          )}
        >
          <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <div className="min-w-0">
              <FeeStatusDonutChart
                completedCount={
                  completedPaymentsCount
                }
                partialCount={
                  partialPaymentsCount
                }
                unpaidCount={
                  unpaidPaymentsCount
                }
                monthLabel={
                  formatMonthLabel(
                    currentMonth
                  )
                }
              />
            </div>

            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <article className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                <p className="text-xs font-black tracking-[0.14em] text-emerald-700">
                  {t(
                    "page.feeSummary.collected.label"
                  )}
                </p>

                <p className="mt-2 break-words text-2xl font-black tabular-nums text-emerald-800">
                  {formatEuro(
                    totalPaidAmount
                  )}
                </p>

                <p className="mt-1 text-xs leading-5 text-emerald-800">
                  {t(
                    "page.feeSummary.collected.description",
                    {
                      count:
                        completedPaymentsCount,
                    }
                  )}
                </p>
              </article>

              <article className="rounded-2xl border border-red-200 bg-red-50 p-4">
                <p className="text-xs font-black tracking-[0.14em] text-red-700">
                  {t(
                    "page.feeSummary.outstanding.label"
                  )}
                </p>

                <p className="mt-2 break-words text-2xl font-black tabular-nums text-red-800">
                  {formatEuro(
                    totalOutstandingAmount
                  )}
                </p>

                <p className="mt-1 text-xs leading-5 text-red-800">
                  {t(
                    "page.feeSummary.outstanding.description",
                    {
                      count:
                        openStudentCount,
                    }
                  )}
                </p>
              </article>

              <article className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-black tracking-[0.14em] text-amber-700">
                      {t(
                        "page.feeSummary.partial.label"
                      )}
                    </p>

                    <p className="mt-2 text-2xl font-black text-amber-800">
                      {partialPaymentsCount}
                    </p>
                  </div>

                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-700">
                    {t(
                      "page.feeSummary.partial.badge"
                    )}
                  </span>
                </div>
              </article>

              <article className="rounded-2xl border border-red-200 bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-black tracking-[0.14em] text-red-700">
                      {t(
                        "page.feeSummary.unpaid.label"
                      )}
                    </p>

                    <p className="mt-2 text-2xl font-black text-red-800">
                      {unpaidPaymentsCount}
                    </p>
                  </div>

                  <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-black text-red-700">
                    {t(
                      "page.feeSummary.unpaid.badge"
                    )}
                  </span>
                </div>
              </article>

              <article className="rounded-2xl border border-blue-200 bg-blue-50 p-4 sm:col-span-2">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs font-black tracking-[0.14em] text-blue-700">
                      {t(
                        "page.feeSummary.planned.label"
                      )}
                    </p>

                    <p className="mt-2 break-words text-2xl font-black tabular-nums text-blue-900">
                      {formatEuro(
                        totalExpectedAmount
                      )}
                    </p>

                    <p className="mt-1 text-xs leading-5 text-blue-800">
                      {t(
                        "page.feeSummary.planned.description"
                      )}
                    </p>
                  </div>

                  <Link
                    href="/aidat-takip"
                    className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-blue-700 px-5 text-sm font-bold text-white transition hover:bg-blue-800"
                  >
                    {t(
                      "page.feeSummary.planned.action"
                    )}{" "}
                    →
                  </Link>
                </div>
              </article>
            </div>
          </div>
        </SectionCard>

        <ActivityCenter
          payments={paymentActivities}
          expenses={expenseActivities}
          bookings={bookingActivities}
        />

        {isAdmin && studentsWithoutClass > 0 && (
          <section className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-bold text-amber-800">
                  {t(
                    "page.unassignedStudents.title",
                    {
                      count:
                        studentsWithoutClass,
                    }
                  )}
                </p>

                <p className="mt-1 text-sm leading-6 text-amber-700">
                  {t(
                    "page.unassignedStudents.description"
                  )}
                </p>
              </div>

              <Link
                href="/ogrenciler"
                className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl border border-amber-300 bg-white px-4 py-2 text-sm font-bold text-amber-800 transition hover:bg-amber-100"
              >
                {t(
                  "page.unassignedStudents.action"
                )}
              </Link>
            </div>
          </section>
        )}

        {isAdmin && (
          <ClassOverviewGrid
            classes={classOverviewRows}
            monthLabel={
              formatMonthLabel(currentMonth)
            }
          />
        )}

        <details className="group mt-6 rounded-2xl border border-blue-100 bg-blue-50">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-bold text-blue-900">
            <span>
              {t("page.calculation.title")}
            </span>

            <span
              aria-hidden="true"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white text-lg text-blue-700 transition group-open:rotate-45"
            >
              +
            </span>
          </summary>

          <div className="border-t border-blue-100 px-5 py-4 text-sm leading-6 text-blue-800">
            <p>
              {t(
                "page.calculation.feeMethod"
              )}
            </p>

            <p className="mt-2">
              {t(
                "page.calculation.financeMethod"
              )}
            </p>
          </div>
        </details>
      </div>
    </main>
  );
}