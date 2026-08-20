import "server-only";

import type { AppUser } from "@/lib/auth";
import { guardianOwnsStudent } from "@/lib/guardian/access";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type ParentPaymentStatus =
  | "posted"
  | "cancelled";

export type ParentPaymentType =
  | "course_fee"
  | "membership_fee"
  | "donation"
  | "other"
  | string;

export type ParentPaymentMethod =
  | "cash"
  | "manual_bank"
  | string;

type EnrollmentRow = {
  monthly_fee: number | string;
  start_date: string;
  courses: {
    name: string;
  } | null;
  classes: {
    name: string;
  } | null;
};

type PaymentRow = {
  id: string;
  payment_type: ParentPaymentType;
  payment_method: ParentPaymentMethod;
  amount: number | string;
  payment_date: string;
  for_month: string | null;
  receipt_number: string;
  status: ParentPaymentStatus;
};

export type ParentPaymentItem = {
  id: string;
  paymentType: ParentPaymentType;
  paymentMethod: ParentPaymentMethod;
  amount: number;
  paymentDate: string;
  forMonth: string | null;
  receiptNumber: string;
  status: ParentPaymentStatus;
};

export type ParentChildFinanceData =
  | {
      status: "no-enrollment";
    }
  | {
      status: "load-error";
    }
  | {
      status: "ready";
      currentMonth: string;
      monthlyFee: number;
      paidThisMonth: number;
      outstandingThisMonth: number;
      paymentState: "paid" | "partial" | "outstanding";
      courseName: string | null;
      className: string | null;
      recentPayments: ParentPaymentItem[];
    };

function toNumber(
  value: number | string | null | undefined,
) {
  const parsed = Number(value ?? 0);

  return Number.isFinite(parsed) ? parsed : 0;
}

function getCurrentMonthStartInBerlin() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find(
    (part) => part.type === "year",
  )?.value;

  const month = parts.find(
    (part) => part.type === "month",
  )?.value;

  return `${year}-${month}-01`;
}

export async function getParentChildFinanceData(
  user: AppUser,
  studentId: string,
): Promise<ParentChildFinanceData> {
  const ownsStudent = await guardianOwnsStudent(
    user,
    studentId,
  );

  if (!ownsStudent) {
    return {
      status: "load-error",
    };
  }

  const [
    enrollmentResponse,
    paymentsResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("enrollments")
      .select(
        "monthly_fee, start_date, courses(name), classes(name)",
      )
      .eq("student_id", studentId)
      .eq("is_active", true)
      .order("start_date", {
        ascending: false,
      })
      .limit(1)
      .maybeSingle(),
    supabaseAdmin
      .from("payments")
      .select(
        "id, payment_type, payment_method, amount, payment_date, for_month, receipt_number, status",
      )
      .eq("student_id", studentId)
      .order("payment_date", {
        ascending: false,
      })
      .limit(6),
  ]);

  if (
    enrollmentResponse.error ||
    paymentsResponse.error
  ) {
    console.error(
      "[Veli çocuk finans özeti alınamadı]",
      {
        guardianId: user.guardianId,
        studentId,
        enrollmentError:
          enrollmentResponse.error,
        paymentsError:
          paymentsResponse.error,
      },
    );

    return {
      status: "load-error",
    };
  }

  if (!enrollmentResponse.data) {
    return {
      status: "no-enrollment",
    };
  }

  const enrollment =
    enrollmentResponse.data as unknown as EnrollmentRow;

  const payments =
    (paymentsResponse.data ?? []) as PaymentRow[];

  const currentMonth =
    getCurrentMonthStartInBerlin();

  const monthlyFee = toNumber(
    enrollment.monthly_fee,
  );

  const postedPayments = payments.filter(
    (payment) => payment.status === "posted",
  );

  const paidThisMonth = postedPayments
    .filter(
      (payment) =>
        payment.payment_type === "course_fee" &&
        payment.for_month === currentMonth,
    )
    .reduce(
      (total, payment) =>
        total + toNumber(payment.amount),
      0,
    );

  const outstandingThisMonth = Math.max(
    monthlyFee - paidThisMonth,
    0,
  );

  const paymentState:
    | "paid"
    | "partial"
    | "outstanding" =
    paidThisMonth >= monthlyFee
      ? "paid"
      : paidThisMonth > 0
        ? "partial"
        : "outstanding";

  return {
    status: "ready",
    currentMonth,
    monthlyFee,
    paidThisMonth,
    outstandingThisMonth,
    paymentState,
    courseName: enrollment.courses?.name ?? null,
    className: enrollment.classes?.name ?? null,
    recentPayments: payments.map(
      (payment) => ({
        id: payment.id,
        paymentType: payment.payment_type,
        paymentMethod: payment.payment_method,
        amount: toNumber(payment.amount),
        paymentDate: payment.payment_date,
        forMonth: payment.for_month,
        receiptNumber: payment.receipt_number,
        status: payment.status,
      }),
    ),
  };
}