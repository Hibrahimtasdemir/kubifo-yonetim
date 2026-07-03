"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

function redirectToPaymentFormWithError(message: string): never {
  redirect(`/odemeler/yeni?error=${encodeURIComponent(message)}`);
}

function convertMonthToDate(monthValue: string) {
  if (!/^\d{4}-\d{2}$/.test(monthValue)) {
    return null;
  }

  return `${monthValue}-01`;
}

export async function createGeneralPayment(formData: FormData) {
  await requireAnyRole("admin", "finance");

  const studentId = getTextValue(formData, "studentId");
  const payerName = getTextValue(formData, "payerName");
  const paymentType = getTextValue(formData, "paymentType");
  const paymentMethod = getTextValue(formData, "paymentMethod");
  const amountText = getTextValue(formData, "amount");
  const paymentDate = getTextValue(formData, "paymentDate");
  const forMonthText = getTextValue(formData, "forMonth");
  const note = getTextValue(formData, "note");

  const amount = Number(amountText.replace(",", "."));
  const forMonth = convertMonthToDate(forMonthText);

  const validPaymentTypes = [
    "course_fee",
    "membership_fee",
    "donation",
    "other",
  ];

  const validPaymentMethods = ["cash", "manual_bank"];

  if (
    !paymentType ||
    !validPaymentTypes.includes(paymentType) ||
    !paymentMethod ||
    !validPaymentMethods.includes(paymentMethod) ||
    !amountText ||
    Number.isNaN(amount) ||
    amount <= 0 ||
    !paymentDate
  ) {
    redirectToPaymentFormWithError(
      "Lütfen tüm zorunlu alanları doğru şekilde doldurun."
    );
  }

  if (paymentType === "course_fee" && !studentId) {
    redirectToPaymentFormWithError(
      "Kurs aidatı için mutlaka bir öğrenci seçmelisin."
    );
  }

  if (paymentType === "course_fee" && !forMonth) {
    redirectToPaymentFormWithError(
      "Kurs aidatı için hangi aya ait olduğunu seçmelisin."
    );
  }

  if (paymentType !== "course_fee" && !payerName) {
    redirectToPaymentFormWithError(
      "Mitgliedschaft, bağış veya diğer ödeme türleri için ödeyen kişinin adını yazmalısın."
    );
  }

  const { error } = await supabaseAdmin.rpc("create_payment", {
    p_student_id: studentId || null,
    p_payment_type: paymentType,
    p_payment_method: paymentMethod,
    p_amount: amount,
    p_payment_date: paymentDate,
    p_for_month: paymentType === "course_fee" ? forMonth : null,
    p_note: note || null,
    p_payer_name: payerName || null,
  });

  if (error) {
    console.error("Genel ödeme kaydı sırasında hata oluştu:", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });

    redirectToPaymentFormWithError(
      "Ödeme kaydedilemedi. Bilgileri kontrol edip tekrar deneyin."
    );
  }

  revalidatePath("/");
  revalidatePath("/ogrenciler");
  revalidatePath("/siniflar");
  revalidatePath("/odemeler");

  if (studentId) {
    revalidatePath(`/ogrenciler/${studentId}`);
  }

  redirect("/odemeler?success=1");
}