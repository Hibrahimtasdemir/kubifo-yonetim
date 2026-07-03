"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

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

export async function cancelPayment(formData: FormData) {
  await requireAnyRole("admin", "finance");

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

  const { error } = await supabaseAdmin.rpc("cancel_payment", {
    p_payment_id: paymentId,
    p_cancellation_reason: cancellationReason,
  });

  if (error) {
    console.error("Ödeme iptali sırasında hata oluştu:", error);

    redirectToCancellationPage(
      studentId,
      paymentId,
      "Ödeme iptal edilemedi. Lütfen tekrar deneyin."
    );
  }

  revalidatePath("/");
  revalidatePath("/ogrenciler");
  revalidatePath("/odemeler");
  revalidatePath(`/ogrenciler/${studentId}`);

  redirect(`/ogrenciler/${studentId}?paymentCancelled=1`);
}