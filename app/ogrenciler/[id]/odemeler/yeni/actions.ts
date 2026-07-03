"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

function redirectToPaymentFormWithError(
  studentId: string,
  message: string
): never {
  redirect(
    `/ogrenciler/${studentId}/odemeler/yeni?error=${encodeURIComponent(message)}`
  );
}

function convertMonthToDate(monthValue: string) {
  if (!/^\d{4}-\d{2}$/.test(monthValue)) {
    return null;
  }

  return `${monthValue}-01`;
}

export async function createStudentPayment(formData: FormData) {
  await requireAnyRole("admin", "finance");

  const studentId = getTextValue(formData, "studentId");
  const paymentType = getTextValue(formData, "paymentType");
  const paymentMethod = getTextValue(formData, "paymentMethod");
  const amountText = getTextValue(formData, "amount");
  const paymentDate = getTextValue(formData, "paymentDate");
  const forMonthText = getTextValue(formData, "forMonth");
  const note = getTextValue(formData, "note");

  const amount = Number(amountText.replace(",", "."));
  const forMonth = convertMonthToDate(forMonthText);

  if (
    !studentId ||
    !paymentType ||
    !paymentMethod ||
    !amountText ||
    Number.isNaN(amount) ||
    amount <= 0 ||
    !paymentDate
  ) {
    redirectToPaymentFormWithError(
      studentId,
      "Lütfen tüm zorunlu alanları doğru şekilde doldurun."
    );
  }

  if (paymentType === "course_fee" && !forMonth) {
    redirectToPaymentFormWithError(
      studentId,
      "Kurs aidatı için hangi aya ait olduğunu seçmelisin."
    );
  }

  const { error } = await supabaseAdmin.rpc("create_payment", {
    p_student_id: studentId,
    p_payment_type: paymentType,
    p_payment_method: paymentMethod,
    p_amount: amount,
    p_payment_date: paymentDate,
    p_for_month: forMonth,
    p_note: note || null,
    p_payer_name: "",
  });

  if (error) {
    console.error("Ödeme kaydı sırasında hata oluştu:", error);

    redirectToPaymentFormWithError(
      studentId,
      "Ödeme kaydedilemedi. Bilgileri kontrol edip tekrar deneyin."
    );
  }

  revalidatePath("/");
  revalidatePath("/ogrenciler");
  revalidatePath("/odemeler");
  revalidatePath(`/ogrenciler/${studentId}`);

  redirect(`/ogrenciler/${studentId}?paymentSuccess=1`);
}