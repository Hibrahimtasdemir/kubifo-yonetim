"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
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

function redirectToCancellationForm(
  paymentId: string,
  message: string
): never {
  redirect(
    `/odemeler/${paymentId}/iptal?error=${encodeURIComponent(
      message
    )}`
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

export async function cancelPaymentFromOverview(
  formData: FormData
) {
  const currentUser =
    await requireAnyRole(
      "admin",
      "finance"
    );
  const isGerman = (await getLocale()) === "de";

  const paymentId = getTextValue(
    formData,
    "paymentId"
  );

  const cancellationReason =
    getTextValue(
      formData,
      "cancellationReason"
    );

  const confirmCancellation =
    getTextValue(
      formData,
      "confirmCancellation"
    );

  if (!paymentId) {
    redirect("/odemeler");
  }

  if (
    cancellationReason.length < 10
  ) {
    redirectToCancellationForm(
      paymentId,
      isGerman
        ? "Der Stornierungsgrund muss mindestens 10 Zeichen lang sein."
        : "İptal sebebi en az 10 karakter olmalıdır."
    );
  }

  if (
    cancellationReason.length > 500
  ) {
    redirectToCancellationForm(
      paymentId,
      isGerman
        ? "Der Stornierungsgrund darf höchstens 500 Zeichen lang sein."
        : "İptal sebebi en fazla 500 karakter olabilir."
    );
  }

  if (confirmCancellation !== "yes") {
    redirectToCancellationForm(
      paymentId,
      isGerman
        ? "Bitte bestätige die Stornierung über das Kontrollkästchen."
        : "İptal işlemini onaylamak için kontrol kutusunu işaretlemelisin."
    );
  }

  const {
    data: payment,
    error: paymentError,
  } = await supabaseAdmin
    .from("payments")
    .select(
      "id, student_id, association_member_id, donor_id, payer_name, payment_type, payment_method, amount, payment_date, for_month, receipt_number, status"
    )
    .eq("id", paymentId)
    .maybeSingle();

  if (paymentError) {
    console.error(
      "[Ödeme iptal ön kontrol hatası]",
      paymentError
    );

    redirectToCancellationForm(
      paymentId,
      isGerman
        ? "Die Zahlung konnte nicht geladen werden. Bitte versuche es erneut."
        : "Ödeme bilgisi alınamadı. Lütfen tekrar dene."
    );
  }

  if (!payment) {
    redirect("/odemeler");
  }

  const paymentStatus =
    payment.status as PaymentStatus;

  if (paymentStatus === "cancelled") {
    redirect(
      `/odemeler/${paymentId}?alreadyCancelled=1`
    );
  }

  if (paymentStatus !== "posted") {
    redirectToCancellationForm(
      paymentId,
      isGerman
        ? "Diese Zahlung kann in ihrem aktuellen Status nicht storniert werden."
        : "Bu ödeme mevcut durumuyla iptal edilemez."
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
      "[Ödeme iptal işlemi başarısız]",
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
      .maybeSingle();

    if (latestPaymentError) {
      console.error(
        "[İptal sonrası ödeme durumu alınamadı]",
        latestPaymentError
      );
    }

    if (
      latestPayment?.status ===
      "cancelled"
    ) {
      redirect(
        `/odemeler/${paymentId}?alreadyCancelled=1`
      );
    }

    redirectToCancellationForm(
      paymentId,
      isGerman
        ? "Die Zahlung konnte nicht storniert werden. Bitte versuche es erneut."
        : "Ödeme iptal edilemedi. Lütfen tekrar dene."
    );
  }

  const payerLabel =
    payment.payer_name?.trim() ||
    "Belirtilmemiş ödeme sahibi";

  try {
    await createAuditLog({
      actorUserId: currentUser.id,
      action: "payment_cancelled",
      entityType: "payment",
      entityId: paymentId,
      summary: `Ödeme iptal edildi: ${payerLabel} · ${formatAmountForAudit(
        payment.amount
      )}.`,
      metadata: {
        student_id:
          payment.student_id,
        association_member_id:
          payment.association_member_id,
        donor_id: payment.donor_id,
        payer_name:
          payment.payer_name,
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
      "[Ödeme iptal audit kaydı oluşturulamadı]",
      auditError
    );
  }

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/odemeler");
  revalidatePath(
    `/odemeler/${paymentId}`
  );
  revalidatePath(
    `/odemeler/${paymentId}/iptal`
  );
  revalidatePath("/ogrenciler");
  revalidatePath("/siniflar");
  revalidatePath("/uyeler");
  revalidatePath("/bagiscilar");
  revalidatePath("/aidat-takip");
  revalidatePath("/kasa-banka");
  revalidatePath(
    "/finans-raporlari"
  );
  revalidatePath("/islem-gecmisi");

  if (payment.student_id) {
    revalidatePath(
      `/ogrenciler/${payment.student_id}`
    );
  }

  if (
    payment.association_member_id
  ) {
    revalidatePath(
      `/uyeler/${payment.association_member_id}`
    );
  }

  if (payment.donor_id) {
    revalidatePath(
      `/bagiscilar/${payment.donor_id}`
    );
  }

  redirect(
    `/odemeler/${paymentId}?cancelled=1`
  );
}