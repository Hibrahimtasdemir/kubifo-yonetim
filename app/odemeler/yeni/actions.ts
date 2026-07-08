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
  if (!monthValue) {
    return null;
  }

  if (!/^\d{4}-\d{2}$/.test(monthValue)) {
    return null;
  }

  return `${monthValue}-01`;
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T12:00:00`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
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
    membership_fee: "Üyelik aidatı",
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
  const associationMemberId = getTextValue(formData, "associationMemberId");
  const donorId = getTextValue(formData, "donorId");
  const payerName = getTextValue(formData, "payerName");
  const paymentType = getTextValue(formData, "paymentType");
  const paymentMethod = getTextValue(formData, "paymentMethod");
  const amountText = getTextValue(formData, "amount");
  const paymentDate = getTextValue(formData, "paymentDate");
  const forMonthText = getTextValue(formData, "forMonth");
  const note = getTextValue(formData, "note");

  const amount = Number(amountText.replace(",", "."));
  const forMonth = convertMonthToDate(forMonthText);
  const paymentTypesWithRelatedMonth = [
  "course_fee",
  "membership_fee",
  "donation",
];

const requiresRelatedMonth =
  paymentTypesWithRelatedMonth.includes(paymentType);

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
    !paymentDate ||
    !isValidDate(paymentDate)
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

 if (requiresRelatedMonth && !forMonth) {
  redirectToPaymentFormWithError(
    "Bu ödeme türü için hangi ay/döneme ait olduğunu seçmelisin."
  );
}

  if (paymentType === "membership_fee" && !associationMemberId) {
    redirectToPaymentFormWithError(
      "Üyelik aidatı için mutlaka bir üye seçmelisin."
    );
  }

  if (paymentType === "donation" && !donorId) {
    redirectToPaymentFormWithError(
      "Bağış kaydı için mutlaka bir bağışçı seçmelisin."
    );
  }

  if (paymentType === "other" && !payerName) {
    redirectToPaymentFormWithError(
      "Diğer ödeme türü için ödeyen kişi veya kurum adını yazmalısın."
    );
  }

  let studentName: string | null = null;
  let associationMemberName: string | null = null;
  let donorName: string | null = null;

  if (paymentType === "course_fee") {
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
      redirectToPaymentFormWithError("Seçilen öğrenci bulunamadı.");
    }

    if (!student.is_active) {
      redirectToPaymentFormWithError(
        "Pasif durumdaki öğrenci için yeni ödeme kaydı oluşturulamaz. Önce öğrenciyi yeniden aktif etmelisin."
      );
    }

    studentName = `${student.first_name} ${student.last_name}`.trim();
  }

  if (paymentType === "membership_fee") {
    const { data: member, error: memberError } = await supabaseAdmin
      .from("association_members")
      .select("id, first_name, last_name, member_number, status")
      .eq("id", associationMemberId)
      .eq("status", "active")
      .is("deleted_at", null)
      .maybeSingle();

    if (memberError) {
      console.error("[Üyelik aidatı üyesi alınamadı]", memberError);

      redirectToPaymentFormWithError(
        "Üye bilgisi alınamadı. Lütfen tekrar deneyin."
      );
    }

    if (!member) {
      redirectToPaymentFormWithError(
        "Seçilen üye bulunamadı veya aktif değil."
      );
    }

    associationMemberName = `${member.first_name} ${member.last_name}`.trim();
  }

  if (paymentType === "donation") {
    const { data: donor, error: donorError } = await supabaseAdmin
      .from("donors")
      .select("id, display_name, donor_type, is_active")
      .eq("id", donorId)
      .eq("is_active", true)
      .is("deleted_at", null)
      .maybeSingle();

    if (donorError) {
      console.error("[Bağışçı bilgisi alınamadı]", donorError);

      redirectToPaymentFormWithError(
        "Bağışçı bilgisi alınamadı. Lütfen tekrar deneyin."
      );
    }

    if (!donor) {
      redirectToPaymentFormWithError(
        "Seçilen bağışçı bulunamadı veya aktif değil."
      );
    }

    donorName = donor.display_name;
  }

  const studentIdForPayment = paymentType === "course_fee" ? studentId : null;

  const associationMemberIdForPayment =
    paymentType === "membership_fee" ? associationMemberId : null;

  const donorIdForPayment = paymentType === "donation" ? donorId : null;

  const payerNameForPayment =
    studentName || associationMemberName || donorName || payerName || null;

  const { data: createdPaymentId, error } = await supabaseAdmin.rpc(
    "create_payment",
    {
      p_student_id: studentIdForPayment,
      p_payment_type: paymentType,
      p_payment_method: paymentMethod,
      p_amount: amount,
      p_payment_date: paymentDate,
      p_for_month: requiresRelatedMonth ? forMonth : null,
      p_note: note || null,
      p_payer_name: payerNameForPayment,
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

  const createdPaymentIdText =
    typeof createdPaymentId === "string" ? createdPaymentId : null;

  if (
  createdPaymentIdText &&
  (associationMemberIdForPayment || donorIdForPayment)
) {
  const { error: paymentRelationUpdateError } = await supabaseAdmin
    .from("payments")
    .update({
      association_member_id: associationMemberIdForPayment,
      donor_id: donorIdForPayment,
      for_month: requiresRelatedMonth ? forMonth : null,
    })
    .eq("id", createdPaymentIdText);

    if (paymentRelationUpdateError) {
      console.error(
        "[Ödeme üye/bağışçı bağlantısı güncellenemedi]",
        paymentRelationUpdateError
      );

      redirectToPaymentFormWithError(
        "Ödeme kaydedildi ancak üye/bağışçı bağlantısı eklenemedi. Lütfen geliştirici konsolundaki hatayı kontrol edin."
      );
    }
  }

  const payerLabel =
    payerNameForPayment || "Belirtilmemiş ödeme sahibi";

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "payment_created",
    entityType: "payment",
    entityId: createdPaymentIdText,
    summary: `Yeni ödeme kaydedildi: ${payerLabel} · ${formatAmountForAudit(
      amount
    )}.`,
    metadata: {
      student_id: studentIdForPayment,
      association_member_id: associationMemberIdForPayment,
      donor_id: donorIdForPayment,
      payer_name: payerNameForPayment,
      payment_type: paymentType,
      payment_type_label: paymentTypeLabel(paymentType),
      payment_method: paymentMethod,
      payment_method_label: paymentMethodLabel(paymentMethod),
      amount,
      payment_date: paymentDate,
      for_month: requiresRelatedMonth ? forMonth : null,
    },
  });

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/ogrenciler");
  revalidatePath("/siniflar");
  revalidatePath("/odemeler");
  revalidatePath("/uyeler");
  revalidatePath("/bagiscilar");
  revalidatePath("/kasa-banka");
  revalidatePath("/finans-raporlari");
  revalidatePath("/islem-gecmisi");

  if (studentIdForPayment) {
    revalidatePath(`/ogrenciler/${studentIdForPayment}`);
  }

  redirect("/odemeler?success=1");
}