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
  const [currentUser, locale, t] = await Promise.all([
    requireAnyRole("admin", "finance"),
    getLocale(),
    getTranslations("Dashboard"),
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

  const welcomeName =
    currentUser.fullName.trim() ||
    currentUser.email.split("@")[0] ||
    t("page.fallbackUser");

  const isAdmin = currentUser.role === "admin";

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
      .limit(5),

    supabaseAdmin
      .from("expenses")
      .select(
        "id, expense_date, amount, payment_method, payee_name, expense_categories(name)"
      )
      .eq("status", "posted")
      .order("expense_date", { ascending: false })
      .limit(5),

    supabaseAdmin
      .from("facility_bookings")
      .select(
        "id, usage_date, start_time, end_time, purpose, status, facility_areas(name)"
      )
      .in("status", ["planned", "confirmed"])
      .gte("usage_date", today)
      .order("usage_date", { ascending: true })
      .order("start_time", { ascending: true })
      .limit(5),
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

  const summaryCards: SummaryCard[] = [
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
    ...(isAdmin
      ? [
          {
            title: t(
              "page.summaryCards.activeTeachers.title"
            ),
            value: teachers.length.toString(),
            description: t(
              "page.summaryCards.activeTeachers.description"
            ),
            tone: "violet" as const,
          },
        ]
      : []),
    {
      title: t(
        "page.summaryCards.plannedMonthlyFee.title"
      ),
      value: formatEuro(totalExpectedAmount),
      description: t(
        "page.summaryCards.plannedMonthlyFee.description"
      ),
      tone: "emerald",
    },
  ];

  const quickActions = [
    {
      href: "/ogrenciler/yeni",
      title: t("page.quickActions.newStudent.title"),
      description: t(
        "page.quickActions.newStudent.description"
      ),
      className:
        "border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100",
    },
    {
      href: "/aidat-takip",
      title: t("page.quickActions.feeTracking.title"),
      description: t(
        "page.quickActions.feeTracking.description"
      ),
      className:
        "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100",
    },
    {
      href: "/donem-yonetimi",
      title: t("page.quickActions.termManagement.title"),
      description: t(
        "page.quickActions.termManagement.description"
      ),
      className:
        "border-violet-200 bg-violet-50 text-violet-800 hover:bg-violet-100",
    },
    {
      href: "/odemeler/yeni",
      title: t("page.quickActions.newIncome.title"),
      description: t(
        "page.quickActions.newIncome.description"
      ),
      className:
        "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100",
    },
    {
      href: "/giderler/yeni",
      title: t("page.quickActions.newExpense.title"),
      description: t(
        "page.quickActions.newExpense.description"
      ),
      className:
        "border-red-200 bg-red-50 text-red-800 hover:bg-red-100",
    },
    {
      href: "/finans-raporlari",
      title: t("page.quickActions.financeReport.title"),
      description: t(
        "page.quickActions.financeReport.description"
      ),
      className:
        "border-[#264253]/20 bg-[#edf4f7] text-[#264253] hover:bg-[#dfecef]",
    },
  ];

  const moduleGroups = [
    {
      title: t("page.modules.education.title"),
      description: t("page.modules.education.description"),
      links: [
        {
          href: "/ogrenciler",
          label: t("page.modules.links.students"),
        },
        {
          href: "/siniflar",
          label: t("page.modules.links.classes"),
        },
        {
          href: "/donem-yonetimi",
          label: t("page.modules.links.termManagement"),
        },
        {
          href: "/yoklama",
          label: t("page.modules.links.attendance"),
        },
        {
          href: "#siniflar",
          label: t("page.modules.links.classOverview"),
        },
      ],
    },
    {
      title: t("page.modules.finance.title"),
      description: t("page.modules.finance.description"),
      links: [
        {
          href: "/aidat-takip",
          label: t("page.modules.links.feeTracking"),
        },
        {
          href: "/odemeler",
          label: t("page.modules.links.payments"),
        },
        {
          href: "/giderler",
          label: t("page.modules.links.expenses"),
        },
        {
          href: "/kasa-banka",
          label: t("page.modules.links.cashBank"),
        },
        {
          href: "/finans-raporlari",
          label: t("page.modules.links.financeReport"),
        },
      ],
    },
    {
      title: t("page.modules.association.title"),
      description: t("page.modules.association.description"),
      links: [
        {
          href: "/uyeler",
          label: t("page.modules.links.members"),
        },
        {
          href: "/bagiscilar",
          label: t("page.modules.links.donors"),
        },
        {
          href: "/yonetim-kurulu",
          label: t("page.modules.links.board"),
        },
      ],
    },
    {
      title: t("page.modules.operations.title"),
      description: t("page.modules.operations.description"),
      links: [
        {
          href: "/mekan-kullanimi/rezervasyonlar",
          label: t("page.modules.links.venueBookings"),
        },
      ],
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
  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow={t("page.header.eyebrow")}
          title={
            <>
              {t("page.header.welcome", {
                name: welcomeName,
              })}{" "}
              <span aria-hidden="true">👋</span>
            </>
          }
          description={t("page.header.description")}
          actions={
            <>
              <Link
                href="/odemeler/yeni"
                className="rounded-xl bg-emerald-600 px-5 py-3 text-center font-bold text-white transition hover:bg-emerald-700"
              >
                {t("page.header.addIncome")}
              </Link>

              <Link
                href="/finans-raporlari"
                className="rounded-xl border border-[#264253]/20 bg-[#edf4f7] px-5 py-3 text-center font-bold text-[#264253] transition hover:bg-[#dfecef]"
              >
                {t("page.header.financeReport")}
              </Link>
            </>
          }
        />

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">
              {t("page.databaseError.title")}
            </p>

            <p className="mt-1 text-sm">
              {t("page.databaseError.description")}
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

        <section className="mb-8 grid gap-6 xl:grid-cols-[0.9fr_1.4fr]">
          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <div className="border-b border-slate-200 pb-5">
              <p className="text-sm font-bold tracking-widest text-emerald-700">
                {t("page.quickSection.eyebrow")}
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                {t("page.quickSection.title")}
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                {t("page.quickSection.description")}
              </p>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {quickActions.map((action) => (
                <Link
                  key={action.href}
                  href={action.href}
                  className={`group/action min-w-0 rounded-2xl border p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-md ${action.className}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-black">
                        {action.title}
                      </p>

                      <p className="mt-1 text-sm opacity-80">
                        {action.description}
                      </p>
                    </div>

                    <span className="mt-0.5 text-sm font-black opacity-40 transition group-hover/action:translate-x-0.5 group-hover/action:opacity-100">
                      →
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <div className="border-b border-slate-200 pb-5">
              <p className="text-sm font-bold tracking-widest text-[#264253]">
                {t("page.moduleCenter.eyebrow")}
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                {t("page.moduleCenter.title")}
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                {t("page.moduleCenter.description")}
              </p>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {moduleGroups.map((group) => (
                <article
                  key={group.title}
                  className="group/module min-w-0 rounded-2xl border border-slate-200 bg-slate-50 p-5 transition duration-200 hover:-translate-y-0.5 hover:border-[#264253]/20 hover:bg-white hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-black text-slate-900">
                        {group.title}
                      </p>

                      <p className="mt-1 text-sm text-slate-500">
                        {group.description}
                      </p>
                    </div>

                    <span className="mt-0.5 text-sm font-black text-slate-300 transition group-hover/module:text-[#264253]">
                      ●
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {group.links.map((link) => (
                      <Link
                        key={`${group.title}-${link.href}`}
                        href={link.href}
                        className="rounded-full border border-transparent bg-white px-3 py-2 text-sm font-bold text-[#264253] shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#264253]/20 hover:bg-[#edf4f7] hover:shadow"
                      >
                        {link.label}
                      </Link>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <SectionCard
          className="mb-8"
          eyebrow={t("page.financeSummary.eyebrow", {
            month: formatMonthLabel(
              currentMonth
            ).toLocaleUpperCase(numberLocale),
          })}
          title={t("page.financeSummary.title")}
          description={t(
            "page.financeSummary.description"
          )}
        >
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.65fr)]">
            <FinanceOverviewChart
              income={monthIncome}
              expense={monthExpense}
              net={monthNetBalance}
              monthLabel={formatMonthLabel(
                currentMonth
              )}
            />

            <div className="grid gap-4">
              <article className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-black tracking-[0.16em] text-emerald-700">
                      {t(
                        "page.financeSummary.totalIncome.label"
                      )}
                    </p>

                    <p className="mt-3 text-3xl font-black text-emerald-800">
                      {formatEuro(monthIncome)}
                    </p>
                  </div>

                  <span
                    aria-hidden="true"
                    className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-100 text-lg font-black text-emerald-700"
                  >
                    +
                  </span>
                </div>

                <p className="mt-3 text-sm leading-6 text-emerald-800">
                  {t(
                    "page.financeSummary.totalIncome.description"
                  )}
                </p>
              </article>

              <article className="rounded-2xl border border-red-200 bg-red-50 p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-black tracking-[0.16em] text-red-700">
                      {t(
                        "page.financeSummary.totalExpense.label"
                      )}
                    </p>

                    <p className="mt-3 text-3xl font-black text-red-800">
                      {formatEuro(monthExpense)}
                    </p>
                  </div>

                  <span
                    aria-hidden="true"
                    className="grid h-10 w-10 place-items-center rounded-xl bg-red-100 text-lg font-black text-red-700"
                  >
                    −
                  </span>
                </div>

                <p className="mt-3 text-sm leading-6 text-red-800">
                  {t(
                    "page.financeSummary.totalExpense.description"
                  )}
                </p>
              </article>

              <article
                className={`rounded-2xl border p-5 ${
                  monthNetBalance >= 0
                    ? "border-[#264253]/20 bg-[#edf4f7]"
                    : "border-amber-200 bg-amber-50"
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p
                      className={`text-xs font-black tracking-[0.16em] ${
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
                      className={`mt-3 text-3xl font-black ${
                        monthNetBalance >= 0
                          ? "text-[#264253]"
                          : "text-amber-800"
                      }`}
                    >
                      {formatEuro(monthNetBalance)}
                    </p>
                  </div>

                  <span
                    aria-hidden="true"
                    className={`grid h-10 w-10 place-items-center rounded-xl text-lg font-black ${
                      monthNetBalance >= 0
                        ? "bg-white text-[#264253]"
                        : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    =
                  </span>
                </div>

                <p
                  className={`mt-3 text-sm leading-6 ${
                    monthNetBalance >= 0
                      ? "text-[#264253]"
                      : "text-amber-800"
                  }`}
                >
                  {t(
                    "page.financeSummary.net.description"
                  )}
                </p>
              </article>
            </div>
          </div>
        </SectionCard>

        <section className="mb-8 grid gap-5 md:grid-cols-3">
          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-emerald-700">
              {t("page.balances.cash.label")}
            </p>

            <p className="mt-3 text-3xl font-black text-emerald-800">
              {formatEuro(cashBalance)}
            </p>

            <p className="mt-2 text-sm text-slate-500">
              {t("page.balances.cash.description")}
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-blue-700">
              {t("page.balances.bank.label")}
            </p>

            <p className="mt-3 text-3xl font-black text-blue-800">
              {formatEuro(bankBalance)}
            </p>

            <p className="mt-2 text-sm text-slate-500">
              {t("page.balances.bank.description")}
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-[#264253]">
              {t("page.balances.total.label")}
            </p>

            <p className="mt-3 text-3xl font-black text-[#264253]">
              {formatEuro(totalRegisteredBalance)}
            </p>

            <p className="mt-2 text-sm text-slate-500">
              {t("page.balances.total.description")}
            </p>
          </article>
        </section>

        <SectionCard
          className="mb-8"
          eyebrow={t("page.feeSummary.eyebrow")}
          title={t("page.feeSummary.title", {
            month: formatMonthLabel(currentMonth),
          })}
          description={t(
            "page.feeSummary.description"
          )}
        >
          <div className="grid gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <FeeStatusDonutChart
              completedCount={
                completedPaymentsCount
              }
              partialCount={partialPaymentsCount}
              unpaidCount={unpaidPaymentsCount}
              monthLabel={formatMonthLabel(
                currentMonth
              )}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <article className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                <p className="text-xs font-black tracking-[0.16em] text-emerald-700">
                  {t(
                    "page.feeSummary.collected.label"
                  )}
                </p>

                <p className="mt-3 text-3xl font-black text-emerald-800">
                  {formatEuro(totalPaidAmount)}
                </p>

                <p className="mt-2 text-sm leading-6 text-emerald-800">
                  {t(
                    "page.feeSummary.collected.description",
                    {
                      count:
                        completedPaymentsCount,
                    }
                  )}
                </p>
              </article>

              <article className="rounded-2xl border border-red-200 bg-red-50 p-5">
                <p className="text-xs font-black tracking-[0.16em] text-red-700">
                  {t(
                    "page.feeSummary.outstanding.label"
                  )}
                </p>

                <p className="mt-3 text-3xl font-black text-red-800">
                  {formatEuro(
                    totalOutstandingAmount
                  )}
                </p>

                <p className="mt-2 text-sm leading-6 text-red-800">
                  {t(
                    "page.feeSummary.outstanding.description",
                    {
                      count: openStudentCount,
                    }
                  )}
                </p>
              </article>

              <article className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-black tracking-[0.16em] text-amber-700">
                      {t(
                        "page.feeSummary.partial.label"
                      )}
                    </p>

                    <p className="mt-3 text-3xl font-black text-amber-800">
                      {partialPaymentsCount}
                    </p>
                  </div>

                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-700">
                    {t(
                      "page.feeSummary.partial.badge"
                    )}
                  </span>
                </div>

                <p className="mt-2 text-sm leading-6 text-amber-800">
                  {t(
                    "page.feeSummary.partial.description"
                  )}
                </p>
              </article>

              <article className="rounded-2xl border border-red-200 bg-white p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-black tracking-[0.16em] text-red-700">
                      {t(
                        "page.feeSummary.unpaid.label"
                      )}
                    </p>

                    <p className="mt-3 text-3xl font-black text-red-800">
                      {unpaidPaymentsCount}
                    </p>
                  </div>

                  <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-black text-red-700">
                    {t(
                      "page.feeSummary.unpaid.badge"
                    )}
                  </span>
                </div>

                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {t(
                    "page.feeSummary.unpaid.description"
                  )}
                </p>
              </article>

              <article className="rounded-2xl border border-blue-200 bg-blue-50 p-5 sm:col-span-2">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-black tracking-[0.16em] text-blue-700">
                      {t(
                        "page.feeSummary.planned.label"
                      )}
                    </p>

                    <p className="mt-3 text-3xl font-black text-blue-900">
                      {formatEuro(
                        totalExpectedAmount
                      )}
                    </p>

                    <p className="mt-2 text-sm text-blue-800">
                      {t(
                        "page.feeSummary.planned.description"
                      )}
                    </p>
                  </div>

                  <Link
                    href="/aidat-takip"
                    className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-blue-700 px-5 text-sm font-bold text-white transition hover:bg-blue-800"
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

        {studentsWithoutClass > 0 && (
          <section className="mb-8 rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <p className="font-bold text-amber-800">
              {t(
                "page.unassignedStudents.title",
                {
                  count: studentsWithoutClass,
                }
              )}
            </p>

            <p className="mt-1 text-sm text-amber-700">
              {t(
                "page.unassignedStudents.description"
              )}
            </p>

            <Link
              href="/ogrenciler"
              className="mt-3 inline-block font-semibold text-amber-800 underline"
            >
              {t(
                "page.unassignedStudents.action"
              )}
            </Link>
          </section>
        )}

        <ClassOverviewGrid
          classes={classOverviewRows}
          monthLabel={formatMonthLabel(
            currentMonth
          )}
        />

        <details className="group rounded-2xl border border-blue-100 bg-blue-50">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-bold text-blue-900">
            <span>
              {t("page.calculation.title")}
            </span>

            <span
              aria-hidden="true"
              className="grid h-8 w-8 place-items-center rounded-full bg-white text-lg text-blue-700 transition group-open:rotate-45"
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
