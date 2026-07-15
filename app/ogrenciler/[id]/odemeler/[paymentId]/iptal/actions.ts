"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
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

function formatAmountForAudit(amount: number | string | null) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(Number(amount ?? 0));
}

export async function cancelPayment(formData: FormData) {
  const currentUser = await requireAnyRole("admin", "finance");

  const studentId = getTextValue(formData, "studentId");
  const paymentId = getTextValue(formData, "paymentId");
  const cancellationReason = getTextValue(formData, "cancellationReason");

  if (!studentId || !paymentId || !cancellationReason) {
    redirectToCancellationPage(
      studentId,
      paymentId,
      "Lütfen iptal sebebini girin."
    );
  }

  const [{ data: payment, error: paymentError }, { data: student, error: studentError }] =
    await Promise.all([
      supabaseAdmin
        .from("payments")
        .select(
          "id, student_id, payer_name, payment_type, payment_method, amount, payment_date, for_month, receipt_number, status"
        )
        .eq("id", paymentId)
        .maybeSingle(),

      supabaseAdmin
        .from("students")
        .select("id, first_name, last_name")
        .eq("id", studentId)
        .maybeSingle(),
    ]);

  if (paymentError || !payment) {
    console.error("[Öğrenci ödeme iptal ön kontrol hatası]", paymentError);

    redirectToCancellationPage(
      studentId,
      paymentId,
      "Ödeme kaydı bulunamadı."
    );
  }

  if (studentError || !student) {
    console.error("[Öğrenci ödeme sahibi alınamadı]", studentError);

    redirectToCancellationPage(
      studentId,
      paymentId,
      "Öğrenci kaydı bulunamadı."
    );
  }

  if (payment.student_id !== studentId) {
    redirectToCancellationPage(
      studentId,
      paymentId,
      "Bu ödeme seçili öğrenciye ait değil."
    );
  }

  if (payment.status === "cancelled") {
    redirectToCancellationPage(
      studentId,
      paymentId,
      "Bu ödeme zaten iptal edilmiş."
    );
  }

  const { error } = await supabaseAdmin.rpc("cancel_payment", {
    p_payment_id: paymentId,
    p_cancellation_reason: cancellationReason,
  });

  if (error) {
    console.error("[Öğrenci ödeme iptal hatası]", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });

    redirectToCancellationPage(
      studentId,
      paymentId,
      "Ödeme iptal edilemedi. Lütfen tekrar deneyin."
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "payment_cancelled",
    entityType: "payment",
    entityId: paymentId,
    summary: `Öğrenci ödemesi iptal edildi: ${student.first_name} ${
      student.last_name
    } · ${formatAmountForAudit(payment.amount)}.`,
    metadata: {
      student_id: studentId,
      payment_type: payment.payment_type,
      payment_method: payment.payment_method,
      amount: payment.amount,
      payment_date: payment.payment_date,
      for_month: payment.for_month,
      receipt_number: payment.receipt_number,
      cancellation_reason: cancellationReason,
    },
  });

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/ogrenciler");
  revalidatePath("/odemeler");
  revalidatePath("/finans-raporlari");
  revalidatePath(`/ogrenciler/${studentId}`);
  revalidatePath("/islem-gecmisi");

  redirect(`/ogrenciler/${studentId}?success=payment-cancelled`);
}