import * as XLSX from "xlsx";
import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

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
  studentName: string;
  classId: string | null;
  className: string;
  courseName: string;
  monthlyFee: number;
  paidAmount: number;
  outstandingAmount: number;
  status: FeeStatus;
};

function toNumber(value: number | string | null | undefined) {
  const numberValue = Number(value ?? 0);

  return Number.isFinite(numberValue) ? numberValue : 0;
}

function getCurrentMonthStart() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");

  return `${year}-${month}-01`;
}

function isValidMonth(value: string | null) {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

function normalizeMonth(value: string | null) {
  if (!isValidMonth(value)) {
    return getCurrentMonthStart();
  }

  return `${value}-01`;
}

function isFeeStatus(value: string | null): value is FeeStatus {
  return value === "paid" || value === "partial" || value === "unpaid";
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

function safeExcelText(value: string | null | undefined) {
  const text = value?.trim() ?? "";

  return /^[=+\-@]/.test(text) ? `'${text}` : text;
}

function formatMonthLabel(dateValue: string) {
  const [year, month] = dateValue.split("-");

  return new Intl.DateTimeFormat("tr-TR", {
    month: "long",
    year: "numeric",
  }).format(new Date(Number(year), Number(month) - 1, 1));
}

function createWorksheet(rows: FeeRow[], selectedMonth: string) {
  const totalMonthlyFee = rows.reduce(
    (total, row) => total + row.monthlyFee,
    0
  );

  const totalPaidAmount = rows.reduce(
    (total, row) => total + row.paidAmount,
    0
  );

  const totalOutstandingAmount = rows.reduce(
    (total, row) => total + row.outstandingAmount,
    0
  );

  const worksheetData = [
    ["KUBIFO Aidat Takip Raporu"],
    [`Dönem: ${formatMonthLabel(selectedMonth)}`],
    [`Listelenen öğrenci sayısı: ${rows.length}`],
    [],
    [
      "Öğrenci",
      "Sınıf",
      "Kurs",
      "Aylık Aidat",
      "Ödenen",
      "Açık Tutar",
      "Durum",
    ],
    ...rows.map((row) => [
      safeExcelText(row.studentName),
      safeExcelText(row.className),
      safeExcelText(row.courseName),
      row.monthlyFee,
      row.paidAmount,
      row.outstandingAmount,
      statusLabel(row.status),
    ]),
    [],
    [
      "TOPLAM",
      "",
      "",
      totalMonthlyFee,
      totalPaidAmount,
      totalOutstandingAmount,
      "",
    ],
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(worksheetData);

  worksheet["!cols"] = [
    { wch: 28 },
    { wch: 22 },
    { wch: 22 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 16 },
  ];

  const dataStartRow = 6;
  const totalRowNumber = worksheetData.length;

  for (let rowNumber = dataStartRow; rowNumber <= totalRowNumber; rowNumber += 1) {
    ["D", "E", "F"].forEach((column) => {
      const cellAddress = `${column}${rowNumber}`;
      const cell = worksheet[cellAddress];

      if (cell) {
        cell.z = '#,##0.00 "€"';
      }
    });
  }

  worksheet["!autofilter"] = {
    ref: `A5:G${Math.max(5, rows.length + 5)}`,
  };

  worksheet["!freeze"] = {
    xSplit: 0,
    ySplit: 5,
  };

  return worksheet;
}

export async function GET(request: Request) {
  await requireAnyRole("admin", "finance");

  const { searchParams } = new URL(request.url);

  const selectedMonth = normalizeMonth(searchParams.get("month"));
  const selectedStatus = isFeeStatus(searchParams.get("status"))
    ? searchParams.get("status")
    : "";

  const selectedClassId = searchParams.get("classId") ?? "";
  const searchQuery = searchParams.get("q")?.trim() ?? "";
  const normalizedSearchQuery = searchQuery.toLocaleLowerCase("tr-TR");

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

  if (enrollmentsResponse.error || paymentsResponse.error) {
    console.error("[Aidat takip Excel hatası]", {
      enrollmentsError: enrollmentsResponse.error,
      paymentsError: paymentsResponse.error,
    });

    return NextResponse.json(
      {
        error: "Aidat takip Excel çıktısı oluşturulamadı.",
      },
      {
        status: 500,
      }
    );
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

  const rows: FeeRow[] = enrollments
    .flatMap((enrollment) => {
      if (!enrollment.students) {
        return [];
      }

      const enrollmentStartMonth = `${enrollment.start_date.slice(0, 7)}-01`;

      if (enrollmentStartMonth > selectedMonth) {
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
          studentName:
            `${enrollment.students.first_name} ${enrollment.students.last_name}`.trim(),
          classId: enrollment.class_id,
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
    .filter((row) => (selectedClassId ? row.classId === selectedClassId : true))
    .filter((row) =>
      normalizedSearchQuery
        ? row.studentName
            .toLocaleLowerCase("tr-TR")
            .includes(normalizedSearchQuery)
        : true
    )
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

  const workbook = XLSX.utils.book_new();
  const worksheet = createWorksheet(rows, selectedMonth);

  XLSX.utils.book_append_sheet(workbook, worksheet, "Aidat Takip");

  const excelBuffer = XLSX.write(workbook, {
    bookType: "xlsx",
    type: "buffer",
  }) as Buffer;

  const fileName = `aidat-takip-${selectedMonth.slice(0, 7)}.xlsx`;

  return new Response(new Uint8Array(excelBuffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}
