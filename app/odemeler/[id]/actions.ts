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

function formatAmountForAudit(amount: number | string | null) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(Number(amount ?? 0));
}

function paymentTypeLabel(paymentType: string) {
  const labels: Record<string, string> = {
    course_fee: "Kurs aidatı",
    membership_fee: "Üyelik ödemesi",
    donation: "Bağış",
    other: "Diğer ödeme",
  };

  return labels[paymentType] ?? paymentType;
}

export async function cancelPaymentFromOverview(formData: FormData) {
  const currentUser = await requireAnyRole("admin", "finance");

  const paymentId = getTextValue(formData, "paymentId");
  const cancellationReason = getTextValue(
    formData,
    "cancellationReason"
  );

  if (!paymentId) {
    redirect("/odemeler");
  }

  if (!cancellationReason) {
    redirect(
      `/odemeler/${paymentId}/iptal?error=${encodeURIComponent(
        "İptal sebebini yazmalısın."
      )}`
    );
  }

  const { data: payment, error: paymentError } = await supabaseAdmin
    .from("payments")
    .select(
      "id, student_id, payer_name, payment_type, payment_method, amount, payment_date, for_month, receipt_number, status"
    )
    .eq("id", paymentId)
    .maybeSingle();

  if (paymentError || !payment) {
    console.error("[Ödeme iptal ön kontrol hatası]", paymentError);
    redirect("/odemeler");
  }

  if (payment.status === "cancelled") {
    redirect(`/odemeler/${paymentId}?alreadyCancelled=1`);
  }

  let studentName: string | null = null;

  if (payment.student_id) {
    const { data: student, error: studentError } = await supabaseAdmin
      .from("students")
      .select("first_name, last_name")
      .eq("id", payment.student_id)
      .maybeSingle();

    if (studentError) {
      console.error("[Ödeme sahibi öğrenci alınamadı]", studentError);
    }

    if (student) {
      studentName = `${student.first_name} ${student.last_name}`.trim();
    }
  }

  const { error } = await supabaseAdmin.rpc("cancel_payment", {
    p_payment_id: paymentId,
    p_cancellation_reason: cancellationReason,
  });

  if (error) {
    console.error("Ödeme iptal edilirken hata oluştu:", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });

    redirect(
      `/odemeler/${paymentId}/iptal?error=${encodeURIComponent(
        "Ödeme iptal edilemedi. Lütfen tekrar deneyin."
      )}`
    );
  }

  const payerLabel =
    studentName || payment.payer_name?.trim() || "Belirtilmemiş ödeme sahibi";

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "payment_cancelled",
    entityType: "payment",
    entityId: paymentId,
    summary: `Ödeme iptal edildi: ${payerLabel} · ${formatAmountForAudit(
      payment.amount
    )}.`,
    metadata: {
      student_id: payment.student_id,
      payer_name: payment.payer_name,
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
  revalidatePath("/odemeler");
  revalidatePath("/ogrenciler");
  revalidatePath("/siniflar");
  revalidatePath("/islem-gecmisi");

  if (payment.student_id) {
    revalidatePath(`/ogrenciler/${payment.student_id}`);
  }

  redirect(`/odemeler/${paymentId}?cancelled=1`);
}