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

function redirectToPaymentFormWithError(message: string): never {
  redirect(`/odemeler/yeni?error=${encodeURIComponent(message)}`);
}

function convertMonthToDate(monthValue: string) {
  if (!/^\d{4}-\d{2}$/.test(monthValue)) {
    return null;
  }

  return `${monthValue}-01`;
}

function formatAmountForAudit(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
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

function paymentMethodLabel(paymentMethod: string) {
  const labels: Record<string, string> = {
    cash: "Elden ödeme",
    manual_bank: "Banka havalesi",
  };

  return labels[paymentMethod] ?? paymentMethod;
}

export async function createGeneralPayment(formData: FormData) {
  const currentUser = await requireAnyRole("admin", "finance");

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
    !Number.isFinite(amount) ||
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

  let studentName: string | null = null;

  if (studentId) {
    const { data: student, error: studentError } = await supabaseAdmin
      .from("students")
      .select("id, first_name, last_name, is_active")
      .eq("id", studentId)
      .maybeSingle();

    if (studentError) {
      console.error("[Ödeme öğrencisi alınamadı]", studentError);

      redirectToPaymentFormWithError(
        "Öğrenci bilgisi alınamadı. Lütfen tekrar deneyin."
      );
    }

    if (!student) {
      redirectToPaymentFormWithError(
        "Seçilen öğrenci bulunamadı."
      );
    }

    if (!student.is_active) {
      redirectToPaymentFormWithError(
        "Pasif durumdaki öğrenci için yeni ödeme kaydı oluşturulamaz. Önce öğrenciyi yeniden aktif etmelisin."
      );
    }

    studentName = `${student.first_name} ${student.last_name}`.trim();
  }

  const { data: createdPaymentId, error } = await supabaseAdmin.rpc(
    "create_payment",
    {
      p_student_id: studentId || null,
      p_payment_type: paymentType,
      p_payment_method: paymentMethod,
      p_amount: amount,
      p_payment_date: paymentDate,
      p_for_month: paymentType === "course_fee" ? forMonth : null,
      p_note: note || null,
      p_payer_name: payerName || null,
    }
  );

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

  const payerLabel =
    studentName || payerName || "Belirtilmemiş ödeme sahibi";

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "payment_created",
    entityType: "payment",
    entityId:
      typeof createdPaymentId === "string" ? createdPaymentId : null,
    summary: `Yeni ödeme kaydedildi: ${payerLabel} · ${formatAmountForAudit(
      amount
    )}.`,
    metadata: {
      student_id: studentId || null,
      payer_name: payerName || null,
      payment_type: paymentType,
      payment_type_label: paymentTypeLabel(paymentType),
      payment_method: paymentMethod,
      payment_method_label: paymentMethodLabel(paymentMethod),
      amount,
      payment_date: paymentDate,
      for_month: paymentType === "course_fee" ? forMonth : null,
    },
  });

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/ogrenciler");
  revalidatePath("/siniflar");
  revalidatePath("/odemeler");
  revalidatePath("/finans-raporlari");
  revalidatePath("/islem-gecmisi");

  if (studentId) {
    revalidatePath(`/ogrenciler/${studentId}`);
  }

  redirect("/odemeler?success=1");
}