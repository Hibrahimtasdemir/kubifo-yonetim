"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";

function getTextValue(
  formData: FormData,
  fieldName: string
) {
  const value = formData.get(fieldName);

  return typeof value === "string"
    ? value.trim()
    : "";
}

function redirectToPaymentFormWithError(
  studentId: string,
  message: string
): never {
  redirect(
    `/ogrenciler/${studentId}/odemeler/yeni?error=${encodeURIComponent(
      message
    )}`
  );
}

function convertMonthToDate(
  monthValue: string
) {
  if (!/^\d{4}-\d{2}$/.test(monthValue)) {
    return null;
  }

  return `${monthValue}-01`;
}

function formatAmountForAudit(
  amount: number
) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

function paymentTypeLabel(
  paymentType: string
) {
  const labels: Record<string, string> = {
    course_fee: "Eğitim aidatı",
    membership_fee: "Üyelik ödemesi",
    donation: "Bağış",
    other: "Diğer ödeme",
  };

  return labels[paymentType] ??
    paymentType;
}

function paymentMethodLabel(
  paymentMethod: string
) {
  const labels: Record<string, string> = {
    cash: "Elden ödeme",
    manual_bank: "Banka havalesi",
  };

  return labels[paymentMethod] ??
    paymentMethod;
}

export async function createStudentPayment(
  formData: FormData
) {
  const [currentUser, t] =
    await Promise.all([
      requireAnyRole(
        "admin",
        "finance"
      ),
      getTranslations(
        "Students.paymentNew"
      ),
    ]);

  const studentId = getTextValue(
    formData,
    "studentId"
  );

  const paymentType = getTextValue(
    formData,
    "paymentType"
  );

  const paymentMethod = getTextValue(
    formData,
    "paymentMethod"
  );

  const amountText = getTextValue(
    formData,
    "amount"
  );

  const paymentDate = getTextValue(
    formData,
    "paymentDate"
  );

  const forMonthText = getTextValue(
    formData,
    "forMonth"
  );

  const note = getTextValue(
    formData,
    "note"
  );

  const amount = Number(
    amountText.replace(",", ".")
  );

  const forMonth =
    convertMonthToDate(forMonthText);

  const validPaymentTypes = [
    "course_fee",
    "membership_fee",
    "donation",
    "other",
  ];

  const validPaymentMethods = [
    "cash",
    "manual_bank",
  ];

  if (
    !studentId ||
    !paymentType ||
    !validPaymentTypes.includes(
      paymentType
    ) ||
    !paymentMethod ||
    !validPaymentMethods.includes(
      paymentMethod
    ) ||
    !amountText ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !paymentDate
  ) {
    redirectToPaymentFormWithError(
      studentId,
      t(
        "serverErrors.invalidRequiredFields"
      )
    );
  }

  if (
    paymentType === "course_fee" &&
    !forMonth
  ) {
    redirectToPaymentFormWithError(
      studentId,
      t(
        "serverErrors.forMonthRequired"
      )
    );
  }

  const {
    data: student,
    error: studentError,
  } = await supabaseAdmin
    .from("students")
    .select(
      "id, first_name, last_name, is_active"
    )
    .eq("id", studentId)
    .maybeSingle();

  if (
    studentError ||
    !student
  ) {
    console.error(
      "[Ödeme öğrencisi alınamadı]",
      studentError
    );

    redirectToPaymentFormWithError(
      studentId,
      t(
        "serverErrors.studentNotFound"
      )
    );
  }

  if (!student.is_active) {
    redirectToPaymentFormWithError(
      studentId,
      t(
        "serverErrors.inactiveStudent"
      )
    );
  }

  const {
    data: createdPaymentId,
    error,
  } = await supabaseAdmin.rpc(
    "create_payment",
    {
      p_student_id: studentId,
      p_payment_type:
        paymentType,
      p_payment_method:
        paymentMethod,
      p_amount: amount,
      p_payment_date:
        paymentDate,
      p_for_month:
        paymentType === "course_fee"
          ? forMonth
          : null,
      p_note: note || null,
      p_payer_name: "",
    }
  );

  if (error) {
    console.error(
      "Ödeme kaydı sırasında hata oluştu:",
      {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      }
    );

    redirectToPaymentFormWithError(
      studentId,
      t(
        "serverErrors.createFailed"
      )
    );
  }

  const studentName =
    `${student.first_name} ${student.last_name}`.trim();

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "payment_created",
    entityType: "payment",
    entityId:
      typeof createdPaymentId === "string"
        ? createdPaymentId
        : null,
    summary: `Öğrenci ödemesi kaydedildi: ${studentName} · ${formatAmountForAudit(
      amount
    )}.`,
    metadata: {
      student_id: studentId,
      payment_type:
        paymentType,
      payment_type_label:
        paymentTypeLabel(
          paymentType
        ),
      payment_method:
        paymentMethod,
      payment_method_label:
        paymentMethodLabel(
          paymentMethod
        ),
      amount,
      payment_date:
        paymentDate,
      for_month:
        paymentType === "course_fee"
          ? forMonth
          : null,
    },
  });

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/ogrenciler");
  revalidatePath("/odemeler");
  revalidatePath(
    "/finans-raporlari"
  );
  revalidatePath(
    `/ogrenciler/${studentId}`
  );
  revalidatePath(
    "/islem-gecmisi"
  );

  redirect(
    `/ogrenciler/${studentId}?success=payment-created`
  );
}