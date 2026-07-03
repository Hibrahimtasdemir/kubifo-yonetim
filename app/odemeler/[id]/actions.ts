"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

export async function cancelPaymentFromOverview(formData: FormData) {
  await requireAnyRole("admin", "finance");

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
    .select("id, student_id, status")
    .eq("id", paymentId)
    .maybeSingle();

  if (paymentError || !payment) {
    redirect("/odemeler");
  }

  if (payment.status === "cancelled") {
    redirect(`/odemeler/${paymentId}?alreadyCancelled=1`);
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

  revalidatePath("/");
  revalidatePath("/odemeler");
  revalidatePath("/ogrenciler");
  revalidatePath("/siniflar");

  if (payment.student_id) {
    revalidatePath(`/ogrenciler/${payment.student_id}`);
  }

  redirect(`/odemeler/${paymentId}?cancelled=1`);
}