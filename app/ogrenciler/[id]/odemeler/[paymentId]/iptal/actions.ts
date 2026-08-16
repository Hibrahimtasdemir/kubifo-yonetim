"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";

type PaymentStatus = "posted" | "cancelled";

function getTextValue(
  formData: FormData,
  fieldName: string
) {
  const value = formData.get(fieldName);

  return typeof value === "string"
    ? value.trim()
    : "";
}

function redirectToCancellationPage(
  studentId: string,
  paymentId: string,
  message: string
): never {
  redirect(
    `/ogrenciler/${studentId}/odemeler/${paymentId}/iptal?error=${encodeURIComponent(
      message
    )}`
  );
}

function redirectToAlreadyCancelledPage(
  studentId: string,
  paymentId: string
): never {
  redirect(
    `/ogrenciler/${studentId}/odemeler/${paymentId}/iptal`
  );
}

function formatAmountForAudit(
  amount: number | string | null
) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(Number(amount ?? 0));
}

export async function cancelPayment(
  formData: FormData
) {
  const [currentUser, t] =
    await Promise.all([
      requireAnyRole(
        "admin",
        "finance"
      ),
      getTranslations(
        "Students.paymentCancel"
      ),
    ]);

  const studentId = getTextValue(
    formData,
    "studentId"
  );

  const paymentId = getTextValue(
    formData,
    "paymentId"
  );

  const cancellationReason =
    getTextValue(
      formData,
      "cancellationReason"
    );

  if (!studentId || !paymentId) {
    redirect("/odemeler");
  }

  if (
    cancellationReason.length < 10 ||
    cancellationReason.length > 500
  ) {
    redirectToCancellationPage(
      studentId,
      paymentId,
      t(
        "serverErrors.invalidReasonLength"
      )
    );
  }

  const [
    {
      data: payment,
      error: paymentError,
    },
    {
      data: student,
      error: studentError,
    },
  ] = await Promise.all([
    supabaseAdmin
      .from("payments")
      .select(
        "id, student_id, payer_name, payment_type, payment_method, amount, payment_date, for_month, receipt_number, status"
      )
      .eq("id", paymentId)
      .maybeSingle(),

    supabaseAdmin
      .from("students")
      .select(
        "id, first_name, last_name"
      )
      .eq("id", studentId)
      .maybeSingle(),
  ]);

  if (
    paymentError ||
    !payment
  ) {
    console.error(
      "[Öğrenci ödeme iptal ön kontrol hatası]",
      paymentError
    );

    redirectToCancellationPage(
      studentId,
      paymentId,
      t(
        "serverErrors.paymentNotFound"
      )
    );
  }

  if (
    studentError ||
    !student
  ) {
    console.error(
      "[Öğrenci ödeme sahibi alınamadı]",
      studentError
    );

    redirectToCancellationPage(
      studentId,
      paymentId,
      t(
        "serverErrors.studentNotFound"
      )
    );
  }

  if (
    payment.student_id !==
    studentId
  ) {
    redirectToCancellationPage(
      studentId,
      paymentId,
      t(
        "serverErrors.paymentDoesNotBelongToStudent"
      )
    );
  }

  const paymentStatus =
    payment.status as PaymentStatus;

  if (
    paymentStatus ===
    "cancelled"
  ) {
    redirectToAlreadyCancelledPage(
      studentId,
      paymentId
    );
  }

  if (paymentStatus !== "posted") {
    redirectToCancellationPage(
      studentId,
      paymentId,
      t(
        "serverErrors.cancelFailed"
      )
    );
  }

  const { error: cancellationError } =
    await supabaseAdmin.rpc(
      "cancel_payment",
      {
        p_payment_id: paymentId,
        p_cancellation_reason:
          cancellationReason,
      }
    );

  if (cancellationError) {
    console.error(
      "[Öğrenci ödeme iptal hatası]",
      {
        code: cancellationError.code,
        message:
          cancellationError.message,
        details:
          cancellationError.details,
        hint: cancellationError.hint,
      }
    );

    const {
      data: latestPayment,
      error: latestPaymentError,
    } = await supabaseAdmin
      .from("payments")
      .select("status")
      .eq("id", paymentId)
      .eq("student_id", studentId)
      .maybeSingle();

    if (latestPaymentError) {
      console.error(
        "[İptal sonrası öğrenci ödeme durumu alınamadı]",
        latestPaymentError
      );
    }

    if (
      latestPayment?.status ===
      "cancelled"
    ) {
      redirectToAlreadyCancelledPage(
        studentId,
        paymentId
      );
    }

    redirectToCancellationPage(
      studentId,
      paymentId,
      t(
        "serverErrors.cancelFailed"
      )
    );
  }

  try {
    await createAuditLog({
      actorUserId: currentUser.id,
      action: "payment_cancelled",
      entityType: "payment",
      entityId: paymentId,
      summary: `Öğrenci ödemesi iptal edildi: ${student.first_name} ${
        student.last_name
      } · ${formatAmountForAudit(
        payment.amount
      )}.`,
      metadata: {
        student_id: studentId,
        payment_type:
          payment.payment_type,
        payment_method:
          payment.payment_method,
        amount: payment.amount,
        payment_date:
          payment.payment_date,
        for_month:
          payment.for_month,
        receipt_number:
          payment.receipt_number,
        cancellation_reason:
          cancellationReason,
      },
    });
  } catch (auditError) {
    console.error(
      "[Öğrenci ödeme iptal audit kaydı oluşturulamadı]",
      auditError
    );
  }

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/ogrenciler");
  revalidatePath("/odemeler");
  revalidatePath(
    `/odemeler/${paymentId}`
  );
  revalidatePath(
    `/ogrenciler/${studentId}`
  );
  revalidatePath(
    `/ogrenciler/${studentId}/odemeler/${paymentId}/iptal`
  );
  revalidatePath("/aidat-takip");
  revalidatePath("/kasa-banka");
  revalidatePath(
    "/finans-raporlari"
  );
  revalidatePath(
    "/islem-gecmisi"
  );

  redirect(
    `/ogrenciler/${studentId}?success=payment-cancelled`
  );
}