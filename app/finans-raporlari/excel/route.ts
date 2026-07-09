import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { requireAnyRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Student = { id: string; first_name: string; last_name: string };
type EnrollmentStudent = Student & { is_active: boolean };
type Enrollment = {
  id: string;
  student_id: string;
  monthly_fee: number | string;
  start_date: string;
  end_date: string | null;
  students: EnrollmentStudent | null;
  classes: { name: string } | null;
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
  note: string | null;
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

type IncomePayment = {
  id: string;
  amount: number | string;
  payment_date: string;
  status: "posted" | "cancelled";
};
type Expense = {
  id: string;
  expense_date: string;
  amount: number | string;
  payment_method: string;
  payee_name: string;
  reference_number: string | null;
  note: string | null;
  status: "posted" | "cancelled";
  cancelled_at: string | null;
  cancellation_reason: string | null;
  expense_categories: { name: string } | null;
};
type Guardian = {
  first_name: string;
  last_name: string;
  phone: string;
  email: string | null;
};
type GuardianLink = { student_id: string; guardians: Guardian | null };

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

function isValidMonth(value: string | null): value is string {
  return value !== null && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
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

function formatMonth(monthValue: string) {
  const [year, month] = monthValue.split("-");

  return new Intl.DateTimeFormat("tr-TR", {
    month: "long",
    year: "numeric",
  }).format(new Date(`${year}-${month}-01T12:00:00`));
}

function formatDate(value: string | null) {
  if (!value) return "";

  const [year, month, day] = value.slice(0, 10).split("-");
  return year && month && day ? `${day}.${month}.${year}` : value;
}

function toNumber(value: number | string | null | undefined) {
  const parsedValue = Number(value ?? 0);
  return Number.isFinite(parsedValue) ? parsedValue : 0;
}

function toCents(value: number | string | null | undefined) {
  return Math.round(toNumber(value) * 100);
}

function fromCents(value: number) {
  return value / 100;
}

function paymentStatusLabel(expectedAmount: number, paidAmount: number) {
  if (paidAmount >= expectedAmount) return "Tam ödendi";
  if (paidAmount > 0) return "Kısmi ödeme";
  return "Ödeme yok";
}

function paymentTypeLabel(paymentType: string) {
  const labels: Record<string, string> = {
    course_fee: "Kurs aidatı",
    membership_fee: "Üyelik aidatı",
    donation: "Bağış",
    other: "Diğer gelir",
  };

  return labels[paymentType] ?? paymentType;
}

function paymentMethodLabel(paymentMethod: string) {
  const labels: Record<string, string> = {
    cash: "Elden ödeme",
    manual_bank: "Manuel banka ödemesi",
  };

  return labels[paymentMethod] ?? paymentMethod;
}

function expenseStatusLabel(status: Expense["status"]) {
  return status === "posted" ? "Geçerli" : "İptal edildi";
}

function safeExcelText(value: string | null | undefined) {
  const text = value?.trim() ?? "";
  return /^[=+\-@]/.test(text) ? `'${text}` : text;
}

function createTableSheet(
  headers: string[],
  rows: Array<Array<string | number>>,
  columnWidths: number[],
  currencyColumnIndexes: number[] = [],
  percentColumnIndexes: number[] = []
) {
  const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);

  worksheet["!cols"] = columnWidths.map((width) => ({ wch: width }));

  if (rows.length > 0) {
    worksheet["!autofilter"] = {
      ref: `A1:${XLSX.utils.encode_col(headers.length - 1)}${rows.length + 1}`,
    };
  }

  for (let rowIndex = 1; rowIndex <= rows.length; rowIndex += 1) {
    currencyColumnIndexes.forEach((columnIndex) => {
      const cellAddress = XLSX.utils.encode_cell({ r: rowIndex, c: columnIndex });
      if (worksheet[cellAddress]) worksheet[cellAddress].z = '#,##0.00 "€"';
    });

    percentColumnIndexes.forEach((columnIndex) => {
      const cellAddress = XLSX.utils.encode_cell({ r: rowIndex, c: columnIndex });
      if (worksheet[cellAddress]) worksheet[cellAddress].z = "0.0%";
    });
  }

  return worksheet;
}

function setCurrencyFormat(worksheet: XLSX.WorkSheet, cellAddresses: string[]) {
  cellAddresses.forEach((cellAddress) => {
    if (worksheet[cellAddress]) worksheet[cellAddress].z = '#,##0.00 "€"';
  });
}
function formatRelatedMonth(dateValue: string | null) {
  if (!dateValue) {
    return "";
  }

  return formatMonth(dateValue.slice(0, 7));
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

export async function GET(request: NextRequest) {
  const currentUser = await requireAnyRole("admin", "finance");
  const requestedMonth = request.nextUrl.searchParams.get("month");
  const selectedMonth = isValidMonth(requestedMonth)
    ? requestedMonth
    : getCurrentMonth();
  const { monthStart, monthEnd } = getMonthBounds(selectedMonth);

  const [
  enrollmentsResponse,
  coursePaymentsResponse,
  otherIncomeResponse,
  incomePaymentsResponse,
  expensesResponse,
  guardianLinksResponse,
  studentsResponse,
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
    "id, student_id, association_member_id, donor_id, payer_name, payment_type, payment_method, amount, payment_date, for_month, note, status"
  )
  .eq("payment_type", "course_fee")
      .eq("for_month", monthStart)
      .eq("status", "posted")
      .order("payment_date"),

   supabaseAdmin
  .from("payments")
  .select(
    "id, student_id, association_member_id, donor_id, payer_name, payment_type, payment_method, amount, payment_date, for_month, note, status"
  )
  .in("payment_type", ["membership_fee", "donation", "other"])
  .eq("status", "posted")
  .order("payment_date"),
    supabaseAdmin
      .from("payments")
      .select("id, amount, payment_date, status")
      .eq("status", "posted")
      .gte("payment_date", monthStart)
      .lte("payment_date", monthEnd),

    supabaseAdmin
      .from("expenses")
      .select(
        "id, expense_date, amount, payment_method, payee_name, reference_number, note, status, cancelled_at, cancellation_reason, expense_categories(name)"
      )
      .gte("expense_date", monthStart)
      .lte("expense_date", monthEnd)
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false }),

    supabaseAdmin
      .from("student_guardians")
      .select("student_id, guardians(first_name, last_name, phone, email)")
      .eq("is_primary", true),

    supabaseAdmin.from("students").select("id, first_name, last_name"),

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
  guardianLinksResponse.error ||
  studentsResponse.error ||
  membersResponse.error ||
  donorsResponse.error;

  if (databaseError) {
    console.error("[Excel finans raporu verileri alınamadı]", {
      enrollmentsError: enrollmentsResponse.error,
      coursePaymentsError: coursePaymentsResponse.error,
      otherIncomeError: otherIncomeResponse.error,
      incomePaymentsError: incomePaymentsResponse.error,
      expensesError: expensesResponse.error,
      guardianLinksError: guardianLinksResponse.error,
      studentsError: studentsResponse.error,
      membersError: membersResponse.error,
      donorsError: donorsResponse.error,
    });

    return NextResponse.json(
      { error: "Finans raporu oluşturulamadı. Lütfen daha sonra tekrar deneyin." },
      { status: 500 }
    );
  }

  const enrollments = (enrollmentsResponse.data ?? []) as unknown as Enrollment[];
  const coursePayments = (coursePaymentsResponse.data ?? []) as unknown as Payment[];
  const otherIncomeRaw = (otherIncomeResponse.data ?? []) as unknown as Payment[];
  const incomePayments = (incomePaymentsResponse.data ?? []) as IncomePayment[];
  const expenses = (expensesResponse.data ?? []) as unknown as Expense[];
  const guardianLinks = (guardianLinksResponse.data ?? []) as unknown as GuardianLink[];
  const students = (studentsResponse.data ?? []) as Student[];
  const members = (membersResponse.data ?? []) as unknown as AssociationMember[];
  const donors = (donorsResponse.data ?? []) as unknown as Donor[];

  const studentNameById = new Map<string, string>();
  students.forEach((student) => {
    studentNameById.set(student.id, `${student.first_name} ${student.last_name}`.trim());
  });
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

  const primaryGuardianByStudentId = new Map<string, Guardian>();
  guardianLinks.forEach((guardianLink) => {
    if (guardianLink.guardians) {
      primaryGuardianByStudentId.set(guardianLink.student_id, guardianLink.guardians);
    }
  });

  const paidCentsByStudentId = new Map<string, number>();
  coursePayments.forEach((payment) => {
    if (!payment.student_id) return;
    const currentCents = paidCentsByStudentId.get(payment.student_id) ?? 0;
    paidCentsByStudentId.set(
      payment.student_id,
      currentCents + toCents(payment.amount)
    );
  });

  const reportRows = enrollments
    .filter((enrollment) => enrollment.students)
    .map((enrollment) => {
      const expectedCents = toCents(enrollment.monthly_fee);
      const paidCents = paidCentsByStudentId.get(enrollment.student_id) ?? 0;
      const outstandingCents = Math.max(expectedCents - paidCents, 0);
      const guardian = primaryGuardianByStudentId.get(enrollment.student_id) ?? null;

      return {
        studentId: enrollment.student_id,
        studentName: `${enrollment.students!.first_name} ${enrollment.students!.last_name}`.trim(),
        studentIsActive: enrollment.students!.is_active,
        className: enrollment.classes?.name ?? "Sınıf belirtilmemiş",
        guardianName: guardian
          ? `${guardian.first_name} ${guardian.last_name}`.trim()
          : "Birincil veli bilgisi yok",
        guardianPhone: guardian?.phone ?? "",
        guardianEmail: guardian?.email ?? "",
        expectedAmount: fromCents(expectedCents),
        paidAmount: fromCents(paidCents),
        outstandingAmount: fromCents(outstandingCents),
      };
    })
    .sort((first, second) => {
      if (second.outstandingAmount !== first.outstandingAmount) {
        return second.outstandingAmount - first.outstandingAmount;
      }
      return first.studentName.localeCompare(second.studentName, "tr");
    });

  const openReportRows = reportRows.filter((row) => row.outstandingAmount > 0);
  const expectedTotal = fromCents(
    reportRows.reduce((total, row) => total + toCents(row.expectedAmount), 0)
  );
  const receivedCourseFeeTotal = fromCents(
    coursePayments.reduce((total, payment) => total + toCents(payment.amount), 0)
  );
  const openBalanceTotal = fromCents(
    reportRows.reduce((total, row) => total + toCents(row.outstandingAmount), 0)
  );
  const fullyPaidCount = reportRows.filter((row) => row.paidAmount >= row.expectedAmount).length;
  const partialPaymentCount = reportRows.filter(
    (row) => row.paidAmount > 0 && row.paidAmount < row.expectedAmount
  ).length;
  const unpaidCount = reportRows.filter((row) => row.paidAmount === 0).length;
  const otherIncomeTotal = fromCents(
    otherIncome.reduce((total, payment) => total + toCents(payment.amount), 0)
  );
  const totalIncome = fromCents(
    incomePayments.reduce((total, payment) => total + toCents(payment.amount), 0)
  );

  const postedExpenses = expenses.filter((expense) => expense.status === "posted");
  const cancelledExpenses = expenses.filter((expense) => expense.status === "cancelled");
  const totalExpense = fromCents(
    postedExpenses.reduce((total, expense) => total + toCents(expense.amount), 0)
  );
  const netBalance = fromCents(toCents(totalIncome) - toCents(totalExpense));

  const expenseCategoryMap = new Map<string, { totalCents: number; count: number }>();
  postedExpenses.forEach((expense) => {
    const categoryName = expense.expense_categories?.name ?? "Kategori belirtilmemiş";
    const currentValue = expenseCategoryMap.get(categoryName) ?? { totalCents: 0, count: 0 };
    expenseCategoryMap.set(categoryName, {
      totalCents: currentValue.totalCents + toCents(expense.amount),
      count: currentValue.count + 1,
    });
  });

  const expenseCategoryRows = Array.from(expenseCategoryMap.entries())
    .map(([categoryName, value]) => ({
      categoryName,
      count: value.count,
      totalAmount: fromCents(value.totalCents),
      share: toCents(totalExpense) > 0 ? value.totalCents / toCents(totalExpense) : 0,
    }))
    .sort((first, second) => {
      if (second.totalAmount !== first.totalAmount) return second.totalAmount - first.totalAmount;
      return first.categoryName.localeCompare(second.categoryName, "tr");
    });

  const workbook = XLSX.utils.book_new();

  const summarySheet = XLSX.utils.aoa_to_sheet([
    ["KuBiFo Finans Raporu"],
    ["Rapor dönemi", formatMonth(selectedMonth)],
    [
      "Oluşturulma zamanı",
      new Intl.DateTimeFormat("tr-TR", {
        timeZone: "Europe/Berlin",
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date()),
    ],
    [],
    ["Dönem Finans Özeti", "Tutar"],
    ["Toplam gelir", totalIncome],
    ["Toplam gider", totalExpense],
    ["Net durum", netBalance],
    [],
    ["Aidat Özeti", "Tutar"],
    ["Beklenen aidat", expectedTotal],
    ["Tahsil edilen kurs aidatı", receivedCourseFeeTotal],
    ["Açık kalan tutar", openBalanceTotal],
    ["Diğer gelirler", otherIncomeTotal],
    [],
    ["Gider Durumu", "Adet"],
    ["Geçerli gider kaydı", postedExpenses.length],
    ["İptal edilen gider kaydı", cancelledExpenses.length],
    [],
    ["Öğrenci Durumu", "Adet"],
    ["Tam ödeme", fullyPaidCount],
    ["Kısmi ödeme", partialPaymentCount],
    ["Ödeme yok", unpaidCount],
    ["Takip gerektiren öğrenci", openReportRows.length],
  ]);

  summarySheet["!cols"] = [{ wch: 34 }, { wch: 28 }];
  setCurrencyFormat(summarySheet, ["B6", "B7", "B8", "B11", "B12", "B13", "B14"]);

  const allAidatsSheet = createTableSheet(
    ["Öğrenci", "Öğrenci Durumu", "Sınıf", "Beklenen Aidat", "Ödenen Aidat", "Açık Tutar", "Ödeme Durumu"],
    reportRows.map((row) => [
      safeExcelText(row.studentName),
      row.studentIsActive ? "Aktif" : "Pasif",
      safeExcelText(row.className),
      row.expectedAmount,
      row.paidAmount,
      row.outstandingAmount,
      paymentStatusLabel(row.expectedAmount, row.paidAmount),
    ]),
    [28, 16, 28, 18, 18, 16, 18],
    [3, 4, 5]
  );

  const openAidatsSheet = createTableSheet(
    ["Öğrenci", "Öğrenci Durumu", "Sınıf", "Veli", "Telefon", "E-posta", "Beklenen Aidat", "Ödenen Aidat", "Açık Tutar", "Ödeme Durumu"],
    openReportRows.map((row) => [
      safeExcelText(row.studentName),
      row.studentIsActive ? "Aktif" : "Pasif",
      safeExcelText(row.className),
      safeExcelText(row.guardianName),
      safeExcelText(row.guardianPhone),
      safeExcelText(row.guardianEmail),
      row.expectedAmount,
      row.paidAmount,
      row.outstandingAmount,
      paymentStatusLabel(row.expectedAmount, row.paidAmount),
    ]),
    [28, 16, 26, 28, 20, 32, 18, 18, 16, 18],
    [6, 7, 8]
  );

  const coursePaymentsSheet = createTableSheet(
    ["Ödeme Tarihi", "Öğrenci", "Aidat Ayı", "Ödeme Yöntemi", "Tutar", "Not"],
    coursePayments.map((payment) => [
      formatDate(payment.payment_date),
      safeExcelText(
        payment.student_id
          ? studentNameById.get(payment.student_id) ?? "Öğrenci bulunamadı"
          : "Öğrenci belirtilmemiş"
      ),
      formatDate(payment.for_month),
      paymentMethodLabel(payment.payment_method),
      fromCents(toCents(payment.amount)),
      safeExcelText(payment.note),
    ]),
    [16, 28, 16, 24, 16, 52],
    [4]
  );

 const otherIncomeSheet = createTableSheet(
  [
    "Dönem / Ay",
    "Ödeme Tarihi",
    "Ödeme Türü",
    "Kişi / Kurum Türü",
    "Kişi / Kurum",
    "Ödeme Yöntemi",
    "Tutar",
    "Not",
  ],
  otherIncome.map((payment) => {
    const payerInfo = getIncomePayerInfo({
      payment,
      memberById,
      donorById,
    });

    return [
      formatRelatedMonth(payment.for_month),
      formatDate(payment.payment_date),
      paymentTypeLabel(payment.payment_type),
      payerInfo.label,
      safeExcelText(payerInfo.name),
      paymentMethodLabel(payment.payment_method),
      fromCents(toCents(payment.amount)),
      safeExcelText(payment.note),
    ];
  }),
  [18, 16, 22, 18, 34, 24, 16, 52],
  [6]
);
  const expensesSheet = createTableSheet(
    ["Gider Tarihi", "Kategori", "Ödeme Yapılan", "Ödeme Yöntemi", "Belge No", "Not", "Tutar", "Durum", "İptal Tarihi", "İptal Nedeni"],
    expenses.map((expense) => [
      formatDate(expense.expense_date),
      safeExcelText(expense.expense_categories?.name ?? "Kategori belirtilmemiş"),
      safeExcelText(expense.payee_name),
      paymentMethodLabel(expense.payment_method),
      safeExcelText(expense.reference_number),
      safeExcelText(expense.note),
      fromCents(toCents(expense.amount)),
      expenseStatusLabel(expense.status),
      formatDate(expense.cancelled_at),
      safeExcelText(expense.cancellation_reason),
    ]),
    [16, 30, 30, 24, 20, 48, 16, 18, 16, 44],
    [6]
  );

  const expenseDistributionSheet = createTableSheet(
    ["Kategori", "Gider Kaydı", "Pay", "Tutar"],
    expenseCategoryRows.map((row) => [
      safeExcelText(row.categoryName),
      row.count,
      row.share,
      row.totalAmount,
    ]),
    [34, 16, 14, 18],
    [3],
    [2]
  );

  XLSX.utils.book_append_sheet(workbook, summarySheet, "Finans Özeti");
  XLSX.utils.book_append_sheet(workbook, allAidatsSheet, "Tüm Aidatlar");
  XLSX.utils.book_append_sheet(workbook, openAidatsSheet, "Açık Aidatlar");
  XLSX.utils.book_append_sheet(workbook, coursePaymentsSheet, "Aidat Ödemeleri");
  XLSX.utils.book_append_sheet(workbook, otherIncomeSheet, "Diğer Gelirler");
  XLSX.utils.book_append_sheet(workbook, expensesSheet, "Giderler");
  XLSX.utils.book_append_sheet(workbook, expenseDistributionSheet, "Gider Dağılımı");

  const workbookBuffer = XLSX.write(workbook, {
    bookType: "xlsx",
    type: "buffer",
    compression: true,
  });

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "finance_report_exported",
    entityType: "finance_report",
    summary: `Finans raporu Excel olarak dışa aktarıldı: ${formatMonth(selectedMonth)}.`,
    metadata: {
      report_month: selectedMonth,
      total_income: totalIncome,
      total_expense: totalExpense,
      net_balance: netBalance,
      expected_total: expectedTotal,
      received_course_fee_total: receivedCourseFeeTotal,
      open_balance_total: openBalanceTotal,
      other_income_total: otherIncomeTotal,
      expense_count: postedExpenses.length,
      cancelled_expense_count: cancelledExpenses.length,
      student_count: reportRows.length,
      open_student_count: openReportRows.length,
    },
  });

  const filename = `kubifo-finans-raporu-${selectedMonth}.xlsx`;

  return new NextResponse(new Uint8Array(workbookBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
