import { NextRequest, NextResponse } from "next/server";
import { getLocale } from "next-intl/server";
import * as XLSX from "xlsx";
import { createAuditLog } from "@/lib/audit";
import { requireAnyRole } from "@/lib/auth";
import {
  getCurrentYearInBerlin,
  getYearEndReport,
  normalizeReportDuration,
  normalizeReportYear,
  type YearEndExpense,
  type YearEndPayment,
} from "@/lib/finance/year-end-report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ExcelValue = string | number;

function formatDate(value: string | null) {
  if (!value) {
    return "";
  }

  const [year, month, day] = value.slice(0, 10).split("-");

  return year && month && day
    ? `${day}.${month}.${year}`
    : value;
}

function formatMonth(
  monthValue: string,
  locale: string
) {
  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      month: "long",
      year: "numeric",
    }
  ).format(
    new Date(`${monthValue}-01T12:00:00`)
  );
}

function safeExcelText(
  value: string | null | undefined
) {
  const text = value?.trim() ?? "";

  return /^[=+\-@]/.test(text)
    ? `'${text}`
    : text;
}

function paymentTypeLabel(
  paymentType: string,
  isGerman: boolean
) {
  const labels: Record<string, string> = {
    course_fee: isGerman
      ? "Bildungsbeitrag"
      : "Eğitim aidatı",
    membership_fee: isGerman
      ? "Mitgliedsbeitrag"
      : "Üyelik aidatı",
    donation: isGerman ? "Spende" : "Bağış",
    other: isGerman
      ? "Sonstige Einnahme"
      : "Diğer gelir",
  };

  return labels[paymentType] ?? paymentType;
}

function paymentMethodLabel(
  paymentMethod: string,
  isGerman: boolean
) {
  const labels: Record<string, string> = {
    cash: isGerman ? "Kasse / Bar" : "Kasa / Elden",
    manual_bank: isGerman ? "Bank" : "Banka",
  };

  return labels[paymentMethod] ?? paymentMethod;
}

function paymentStatusLabel(
  status: YearEndPayment["status"],
  isGerman: boolean
) {
  if (status === "posted") {
    return isGerman ? "Gültig" : "Geçerli";
  }

  return isGerman ? "Storniert" : "İptal edildi";
}

function expenseStatusLabel(
  status: YearEndExpense["status"],
  isGerman: boolean
) {
  if (status === "posted") {
    return isGerman ? "Gültig" : "Geçerli";
  }

  return isGerman ? "Storniert" : "İptal edildi";
}

function createTableSheet(
  headers: string[],
  rows: ExcelValue[][],
  columnWidths: number[],
  currencyColumnIndexes: number[] = [],
  percentColumnIndexes: number[] = []
) {
  const worksheet = XLSX.utils.aoa_to_sheet([
    headers,
    ...rows,
  ]);

  worksheet["!cols"] = columnWidths.map(
    (width) => ({ wch: width })
  );

  if (rows.length > 0) {
    worksheet["!autofilter"] = {
      ref: `A1:${XLSX.utils.encode_col(
        headers.length - 1
      )}${rows.length + 1}`,
    };
  }

  for (
    let rowIndex = 1;
    rowIndex <= rows.length;
    rowIndex += 1
  ) {
    currencyColumnIndexes.forEach(
      (columnIndex) => {
        const address = XLSX.utils.encode_cell({
          r: rowIndex,
          c: columnIndex,
        });

        if (worksheet[address]) {
          worksheet[address].z =
            '#,##0.00 "€"';
        }
      }
    );

    percentColumnIndexes.forEach(
      (columnIndex) => {
        const address = XLSX.utils.encode_cell({
          r: rowIndex,
          c: columnIndex,
        });

        if (worksheet[address]) {
          worksheet[address].z = "0.0%";
        }
      }
    );
  }

  return worksheet;
}

export async function GET(request: NextRequest) {
  const currentUser = await requireAnyRole(
    "admin",
    "finance"
  );

  const locale = await getLocale();
  const isGerman = locale === "de";
  const currentYear = getCurrentYearInBerlin();
  const duration = normalizeReportDuration(
    request.nextUrl.searchParams.get("duration")
  );

  const latestAllowedStartYear =
    currentYear - duration + 1;

  const requestedYear = normalizeReportYear(
    request.nextUrl.searchParams.get("year"),
    latestAllowedStartYear
  );

  const selectedYear = Math.min(
    requestedYear,
    latestAllowedStartYear
  );

  const report = await getYearEndReport({
    startYear: selectedYear,
    duration,
  });

  const workbook = XLSX.utils.book_new();

  const informationSheet = createTableSheet(
    [
      isGerman ? "Feld" : "Alan",
      isGerman ? "Wert" : "Değer",
    ],
    [
      [
        isGerman ? "Bericht" : "Rapor",
        isGerman
          ? "KUBIFO Jahresabrechnung"
          : "KUBIFO Yıl Sonu Finans Raporu",
      ],
      [
        isGerman ? "Zeitraum" : "Dönem",
        report.periodLabel,
      ],
      [
        isGerman ? "Von" : "Başlangıç",
        formatDate(report.startDate),
      ],
      [
        isGerman ? "Bis" : "Bitiş",
        formatDate(report.endDate),
      ],
      [
        isGerman
          ? "Berechnungsgrundlage"
          : "Hesaplama temeli",
        isGerman
          ? "Zahlungsdatum; nur gültige Buchungen in Summen"
          : "Ödeme tarihi; toplamlarda yalnızca geçerli kayıtlar",
      ],
      [
        isGerman ? "Hinweis" : "Uyarı",
        isGerman
          ? "Arbeitsunterlage; keine Steuerberatung und keine ELSTER-/Finanzamt-Übermittlung."
          : "Çalışma belgesidir; vergi danışmanlığı değildir ve ELSTER/Finanzamt aktarımı yapmaz.",
      ],
    ],
    [30, 90]
  );

  const yearSummarySheet = createTableSheet(
    [
      isGerman ? "Jahr" : "Yıl",
      isGerman ? "Einnahmen" : "Gelir",
      isGerman ? "Ausgaben" : "Gider",
      isGerman ? "Ergebnis" : "Sonuç",
      isGerman
        ? "Gültige Einnahmen"
        : "Geçerli gelir kaydı",
      isGerman
        ? "Gültige Ausgaben"
        : "Geçerli gider kaydı",
      isGerman
        ? "Stornierte Einnahmen"
        : "İptal gelir kaydı",
      isGerman
        ? "Stornierte Ausgaben"
        : "İptal gider kaydı",
    ],
    [
      ...report.yearSummaries.map((row) => [
        row.year,
        row.income,
        row.expense,
        row.net,
        row.postedPaymentCount,
        row.postedExpenseCount,
        row.cancelledPaymentCount,
        row.cancelledExpenseCount,
      ]),
      [
        isGerman ? "Gesamt" : "Toplam",
        report.totalIncome,
        report.totalExpense,
        report.netResult,
        report.postedPaymentCount,
        report.postedExpenseCount,
        report.cancelledPaymentCount,
        report.cancelledExpenseCount,
      ],
    ],
    [14, 18, 18, 18, 22, 22, 24, 24],
    [1, 2, 3]
  );

  const monthlySummarySheet = createTableSheet(
    [
      isGerman ? "Monat" : "Ay",
      isGerman ? "Einnahmen" : "Gelir",
      isGerman ? "Ausgaben" : "Gider",
      isGerman ? "Ergebnis" : "Sonuç",
      isGerman
        ? "Einnahmenbuchungen"
        : "Gelir kaydı",
      isGerman
        ? "Ausgabenbuchungen"
        : "Gider kaydı",
    ],
    report.monthlySummaries.map((row) => [
      formatMonth(row.month, locale),
      row.income,
      row.expense,
      row.net,
      row.postedPaymentCount,
      row.postedExpenseCount,
    ]),
    [24, 18, 18, 18, 22, 22],
    [1, 2, 3]
  );

  const incomeTypesSheet = createTableSheet(
    [
      isGerman ? "Einnahmeart" : "Gelir türü",
      isGerman ? "Anzahl" : "Kayıt sayısı",
      isGerman ? "Anteil" : "Oran",
      isGerman ? "Betrag" : "Tutar",
    ],
    report.incomeTypeSummaries.map((row) => [
      paymentTypeLabel(row.key, isGerman),
      row.count,
      row.share,
      row.amount,
    ]),
    [34, 16, 16, 20],
    [3],
    [2]
  );

  const expenseCategoriesSheet = createTableSheet(
    [
      isGerman
        ? "Ausgabenkategorie"
        : "Gider kategorisi",
      isGerman ? "Anzahl" : "Kayıt sayısı",
      isGerman ? "Anteil" : "Oran",
      isGerman ? "Betrag" : "Tutar",
    ],
    report.expenseCategorySummaries.map((row) => [
      row.key === "Uncategorized"
        ? isGerman
          ? "Ohne Kategorie"
          : "Kategorisiz"
        : safeExcelText(row.key),
      row.count,
      row.share,
      row.amount,
    ]),
    [38, 16, 16, 20],
    [3],
    [2]
  );

  const paymentMethodsSheet = createTableSheet(
    [
      isGerman ? "Zahlungsweg" : "Ödeme yöntemi",
      isGerman ? "Einnahmen" : "Gelir",
      isGerman ? "Ausgaben" : "Gider",
      isGerman ? "Ergebnis" : "Sonuç",
    ],
    report.paymentMethodSummaries.map((row) => [
      paymentMethodLabel(row.method, isGerman),
      row.income,
      row.expense,
      row.net,
    ]),
    [28, 18, 18, 18],
    [1, 2, 3]
  );

  const postedPayments = report.payments.filter(
    (payment) => payment.status === "posted"
  );

  const cancelledPayments = report.payments.filter(
    (payment) => payment.status === "cancelled"
  );

  const postedExpenses = report.expenses.filter(
    (expense) => expense.status === "posted"
  );

  const cancelledExpenses = report.expenses.filter(
    (expense) => expense.status === "cancelled"
  );

  const paymentHeaders = [
    isGerman ? "Belegnummer" : "Makbuz numarası",
    isGerman ? "Zahlungsdatum" : "Ödeme tarihi",
    isGerman ? "Zahlende Person" : "Ödeyen",
    isGerman ? "Einnahmeart" : "Gelir türü",
    isGerman ? "Zahlungsweg" : "Ödeme yöntemi",
    isGerman ? "Bezugsmonat" : "İlgili ay",
    isGerman ? "Status" : "Durum",
    isGerman ? "Betrag" : "Tutar",
    isGerman ? "Notiz" : "Not",
    isGerman ? "Stornodatum" : "İptal tarihi",
    isGerman ? "Stornogrund" : "İptal nedeni",
  ];

  const paymentRow = (
    payment: YearEndPayment
  ): ExcelValue[] => [
    safeExcelText(payment.receipt_number),
    formatDate(payment.payment_date),
    safeExcelText(payment.payer_name),
    paymentTypeLabel(
      payment.payment_type,
      isGerman
    ),
    paymentMethodLabel(
      payment.payment_method,
      isGerman
    ),
    formatDate(payment.for_month),
    paymentStatusLabel(payment.status, isGerman),
    Number(payment.amount),
    safeExcelText(payment.note),
    formatDate(payment.cancelled_at),
    safeExcelText(payment.cancellation_reason),
  ];

  const incomeDetailsSheet = createTableSheet(
    paymentHeaders,
    postedPayments.map(paymentRow),
    [24, 16, 34, 24, 22, 16, 16, 18, 42, 18, 42],
    [7]
  );

  const cancelledIncomeSheet = createTableSheet(
    paymentHeaders,
    cancelledPayments.map(paymentRow),
    [24, 16, 34, 24, 22, 16, 16, 18, 42, 18, 42],
    [7]
  );

  const expenseHeaders = [
    isGerman ? "Ausgabedatum" : "Gider tarihi",
    isGerman ? "Kategorie" : "Kategori",
    isGerman ? "Empfänger" : "Ödenen kişi/kurum",
    isGerman ? "Referenz" : "Referans",
    isGerman ? "Zahlungsweg" : "Ödeme yöntemi",
    isGerman ? "Status" : "Durum",
    isGerman ? "Betrag" : "Tutar",
    isGerman ? "Notiz" : "Not",
    isGerman ? "Stornodatum" : "İptal tarihi",
    isGerman ? "Stornogrund" : "İptal nedeni",
  ];

  const expenseRow = (
    expense: YearEndExpense
  ): ExcelValue[] => [
    formatDate(expense.expense_date),
    safeExcelText(
      expense.expense_categories?.name ??
        (isGerman ? "Ohne Kategorie" : "Kategorisiz")
    ),
    safeExcelText(expense.payee_name),
    safeExcelText(expense.reference_number),
    paymentMethodLabel(
      expense.payment_method,
      isGerman
    ),
    expenseStatusLabel(expense.status, isGerman),
    Number(expense.amount),
    safeExcelText(expense.note),
    formatDate(expense.cancelled_at),
    safeExcelText(expense.cancellation_reason),
  ];

  const expenseDetailsSheet = createTableSheet(
    expenseHeaders,
    postedExpenses.map(expenseRow),
    [16, 30, 34, 24, 22, 16, 18, 42, 18, 42],
    [6]
  );

  const cancelledExpenseSheet = createTableSheet(
    expenseHeaders,
    cancelledExpenses.map(expenseRow),
    [16, 30, 34, 24, 22, 16, 18, 42, 18, 42],
    [6]
  );

  XLSX.utils.book_append_sheet(
    workbook,
    informationSheet,
    isGerman ? "Hinweise" : "Bilgilendirme"
  );

  XLSX.utils.book_append_sheet(
    workbook,
    yearSummarySheet,
    isGerman ? "Jahresübersicht" : "Yıllık Özet"
  );

  XLSX.utils.book_append_sheet(
    workbook,
    monthlySummarySheet,
    isGerman ? "Monatsübersicht" : "Aylık Özet"
  );

  XLSX.utils.book_append_sheet(
    workbook,
    incomeTypesSheet,
    isGerman ? "Einnahmearten" : "Gelir Türleri"
  );

  XLSX.utils.book_append_sheet(
    workbook,
    expenseCategoriesSheet,
    isGerman
      ? "Ausgabenkategorien"
      : "Gider Kategorileri"
  );

  XLSX.utils.book_append_sheet(
    workbook,
    paymentMethodsSheet,
    isGerman ? "Zahlungswege" : "Ödeme Yöntemleri"
  );

  XLSX.utils.book_append_sheet(
    workbook,
    incomeDetailsSheet,
    isGerman ? "Einnahmen Details" : "Gelir Detayları"
  );

  XLSX.utils.book_append_sheet(
    workbook,
    expenseDetailsSheet,
    isGerman ? "Ausgaben Details" : "Gider Detayları"
  );

  XLSX.utils.book_append_sheet(
    workbook,
    cancelledIncomeSheet,
    isGerman
      ? "Stornierte Einnahmen"
      : "İptal Gelirler"
  );

  XLSX.utils.book_append_sheet(
    workbook,
    cancelledExpenseSheet,
    isGerman
      ? "Stornierte Ausgaben"
      : "İptal Giderler"
  );

  const workbookBuffer = XLSX.write(workbook, {
    bookType: "xlsx",
    type: "buffer",
    compression: true,
  });

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "finance_year_end_report_exported",
    entityType: "finance_year_end_report",
    summary: isGerman
      ? `Jahresabrechnung ${report.periodLabel} als Excel exportiert.`
      : `${report.periodLabel} yıl sonu finans raporu Excel olarak dışa aktarıldı.`,
    metadata: {
      report_start_year: report.startYear,
      report_end_year: report.endYear,
      report_duration: report.duration,
      total_income: report.totalIncome,
      total_expense: report.totalExpense,
      net_result: report.netResult,
      posted_payment_count:
        report.postedPaymentCount,
      posted_expense_count:
        report.postedExpenseCount,
      cancelled_payment_count:
        report.cancelledPaymentCount,
      cancelled_expense_count:
        report.cancelledExpenseCount,
    },
  });

  const filename =
    `kubifo-jahresabrechnung-${report.startYear}` +
    (report.duration === 2
      ? `-${report.endYear}`
      : "") +
    ".xlsx";

  return new NextResponse(
    new Uint8Array(workbookBuffer),
    {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    }
  );
}

