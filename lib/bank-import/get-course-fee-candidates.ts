import "server-only";

import { requireBankAccess } from "@/lib/bank-import/require-bank-access";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { fetchAllPages } from "@/lib/finance/fetch-all-pages";
import type { FeeCandidate } from "./match-course-fee";

type StudentRow = {
  id: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
  profile_data_erased: boolean;
};

type EnrollmentRow = {
  student_id: string;
  monthly_fee: number | string;
  start_date: string;
};

type GuardianRow = {
  id: string;
  first_name: string;
  last_name: string;
  profile_data_erased: boolean;
};

type StudentGuardianRow = {
  student_id: string;
  guardian_id: string;
};

type PaymentRow = {
  student_id: string | null;
  amount: number | string;
};

function cents(value: number | string): number {
  const numberValue = Number(value);
  const result = Math.round(numberValue * 100);

  if (
    !Number.isFinite(numberValue) ||
    !Number.isSafeInteger(result) ||
    Math.abs(numberValue * 100 - result) > 0.000001
  ) {
    throw new Error("Invalid course fee amount.");
  }

  return result;
}

function firstDayOfMonth(value: string): string {
  return `${value.slice(0, 7)}-01`;
}

export async function getCourseFeeCandidates(
  forMonth: string
): Promise<FeeCandidate[]> {
  await requireBankAccess();

  if (!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(forMonth)) {
    throw new Error("Invalid fee month.");
  }

  const [students, enrollments, guardians, links, payments] =
    await Promise.all([
      fetchAllPages<StudentRow>({
        label: "bank-import students",
        fetchPage: async (from, to) => {
          const { data, error } = await supabaseAdmin
            .from("students")
            .select(
              "id, first_name, last_name, is_active, profile_data_erased"
            )
            .eq("is_active", true)
            .range(from, to)
            .order("id");

          return { data, error };
        },
      }),

      fetchAllPages<EnrollmentRow>({
        label: "bank-import enrollments",
        fetchPage: async (from, to) => {
          const { data, error } = await supabaseAdmin
            .from("enrollments")
            .select("student_id, monthly_fee, start_date")
            .eq("is_active", true)
            .range(from, to)
            .order("id");

          return { data, error };
        },
      }),

      fetchAllPages<GuardianRow>({
        label: "bank-import guardians",
        fetchPage: async (from, to) => {
          const { data, error } = await supabaseAdmin
            .from("guardians")
            .select(
              "id, first_name, last_name, profile_data_erased"
            )
            .eq("profile_data_erased", false)
            .range(from, to)
            .order("id");

          return { data, error };
        },
      }),

      fetchAllPages<StudentGuardianRow>({
        label: "bank-import student guardians",
        fetchPage: async (from, to) => {
          const { data, error } = await supabaseAdmin
            .from("student_guardians")
            .select("student_id, guardian_id")
            .range(from, to)
            .order("student_id")
            .order("guardian_id");

          return { data, error };
        },
      }),

      fetchAllPages<PaymentRow>({
        label: "bank-import course payments",
        fetchPage: async (from, to) => {
          const { data, error } = await supabaseAdmin
            .from("payments")
            .select("student_id, amount")
            .eq("payment_type", "course_fee")
            .eq("status", "posted")
            .eq("for_month", forMonth)
            .range(from, to)
            .order("id");

          return { data, error };
        },
      }),
    ]);

  const studentById = new Map(
    students
      .filter(
        (student) =>
          student.is_active &&
          !student.profile_data_erased
      )
      .map((student) => [student.id, student])
  );

  const guardianById = new Map(
    guardians
      .filter((guardian) => !guardian.profile_data_erased)
      .map((guardian) => [
        guardian.id,
        `${guardian.first_name} ${guardian.last_name}`.trim(),
      ])
  );

  const guardianNamesByStudent = new Map<string, Set<string>>();

  for (const link of links) {
    const name = guardianById.get(link.guardian_id);

    if (!name) continue;

    const names =
      guardianNamesByStudent.get(link.student_id) ??
      new Set<string>();

    names.add(name);
    guardianNamesByStudent.set(link.student_id, names);
  }

  const paidByStudent = new Map<string, number>();

  for (const payment of payments) {
    if (!payment.student_id) continue;

    paidByStudent.set(
      payment.student_id,
      (paidByStudent.get(payment.student_id) ?? 0) +
        cents(payment.amount)
    );
  }

  const enrollmentCountByStudent = new Map<string, number>();

  for (const enrollment of enrollments) {
    enrollmentCountByStudent.set(
      enrollment.student_id,
      (enrollmentCountByStudent.get(enrollment.student_id) ?? 0) + 1
    );
  }

  const candidates: FeeCandidate[] = [];

  for (const enrollment of enrollments) {
    const student = studentById.get(enrollment.student_id);

    if (!student) continue;

    // Multiple active enrollments are ambiguous: never auto-suggest.
    if (enrollmentCountByStudent.get(student.id) !== 1) {
      continue;
    }

    const feeStartMonth = firstDayOfMonth(enrollment.start_date);

    if (feeStartMonth > forMonth) continue;

    const monthlyCents = cents(enrollment.monthly_fee);
    const paidCents = paidByStudent.get(student.id) ?? 0;
    const remainingCents = Math.max(monthlyCents - paidCents, 0);

    if (remainingCents <= 0) continue;

    candidates.push({
      studentId: student.id,
      studentName:
        `${student.first_name} ${student.last_name}`.trim(),
      guardianNames: [
        ...(guardianNamesByStudent.get(student.id) ?? []),
      ],
      remainingCents,
      feeStartMonth,
      isActive: true,
    });
  }

  return candidates;
}