"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";

type PaymentType =
  | "course_fee"
  | "membership_fee"
  | "donation"
  | "other";

type PaymentMethod =
  | "cash"
  | "manual_bank";

const validPaymentTypes: PaymentType[] = [
  "course_fee",
  "membership_fee",
  "donation",
  "other",
];

const validPaymentMethods: PaymentMethod[] = [
  "cash",
  "manual_bank",
];

function getTextValue(
  formData: FormData,
  fieldName: string
) {
  const value = formData.get(fieldName);

  return typeof value === "string"
    ? value.trim()
    : "";
}

function redirectToPaymentFormWithError(
  message: string
): never {
  redirect(
    `/odemeler/yeni?error=${encodeURIComponent(
      message
    )}`
  );
}

function isPaymentType(
  value: string
): value is PaymentType {
  return validPaymentTypes.includes(
    value as PaymentType
  );
}

function isPaymentMethod(
  value: string
): value is PaymentMethod {
  return validPaymentMethods.includes(
    value as PaymentMethod
  );
}

function convertMonthToDate(
  monthValue: string
) {
  if (
    !/^\d{4}-(0[1-9]|1[0-2])$/.test(
      monthValue
    )
  ) {
    return null;
  }

  return `${monthValue}-01`;
}

function isValidDate(value: string) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = new Date(
    `${value}T12:00:00`
  );

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) ===
      value
  );
}

function parseAmount(value: string) {
  const normalizedValue = value
    .replace(/\s/g, "")
    .replace(",", ".");

  const amount = Number(normalizedValue);

  return Number.isFinite(amount)
    ? Math.round(amount * 100) / 100
    : Number.NaN;
}

function formatAmountForAudit(
  amount: number
) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

function paymentTypeLabel(
  paymentType: PaymentType
) {
  const labels: Record<
    PaymentType,
    string
  > = {
    course_fee: "Eğitim aidatı",
    membership_fee: "Üyelik aidatı",
    donation: "Spende / Bağış",
    other: "Diğer gelir",
  };

  return labels[paymentType];
}

function paymentMethodLabel(
  paymentMethod: PaymentMethod
) {
  const labels: Record<
    PaymentMethod,
    string
  > = {
    cash: "Elden",
    manual_bank: "Manuel Banka",
  };

  return labels[paymentMethod];
}

export async function createGeneralPayment(
  formData: FormData
) {
  const currentUser =
    await requireAnyRole(
      "admin",
      "finance"
    );

  const studentId = getTextValue(
    formData,
    "studentId"
  );

  const associationMemberId =
    getTextValue(
      formData,
      "associationMemberId"
    );

  const donorId = getTextValue(
    formData,
    "donorId"
  );

  const payerName = getTextValue(
    formData,
    "payerName"
  );

  const paymentTypeText =
    getTextValue(
      formData,
      "paymentType"
    );

  const paymentMethodText =
    getTextValue(
      formData,
      "paymentMethod"
    );

  const amountText = getTextValue(
    formData,
    "amount"
  );

  const paymentDate = getTextValue(
    formData,
    "paymentDate"
  );

  const forMonthText = getTextValue(
    formData,
    "forMonth"
  );

  const note = getTextValue(
    formData,
    "note"
  );

  if (!isPaymentType(paymentTypeText)) {
    redirectToPaymentFormWithError(
      "Geçerli bir ödeme türü seçmelisin."
    );
  }

  if (!isPaymentMethod(paymentMethodText)) {
    redirectToPaymentFormWithError(
      "Geçerli bir ödeme yöntemi seçmelisin."
    );
  }

  const paymentType = paymentTypeText;
  const paymentMethod =
    paymentMethodText;
  const amount = parseAmount(amountText);

  const requiresRelatedMonth =
    paymentType === "course_fee" ||
    paymentType === "membership_fee" ||
    paymentType === "donation";

  const forMonth = requiresRelatedMonth
    ? convertMonthToDate(forMonthText)
    : null;

  if (
    !amountText ||
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    redirectToPaymentFormWithError(
      "Ödeme tutarı sıfırdan büyük olmalıdır."
    );
  }

  if (
    !paymentDate ||
    !isValidDate(paymentDate)
  ) {
    redirectToPaymentFormWithError(
      "Geçerli bir ödeme tarihi seçmelisin."
    );
  }

  if (
    requiresRelatedMonth &&
    !forMonth
  ) {
    redirectToPaymentFormWithError(
      "Bu ödeme türü için geçerli bir ay veya dönem seçmelisin."
    );
  }

  if (
    paymentType === "course_fee" &&
    !studentId
  ) {
    redirectToPaymentFormWithError(
      "Eğitim aidatı için mutlaka bir öğrenci seçmelisin."
    );
  }

  if (
    paymentType ===
      "membership_fee" &&
    !associationMemberId
  ) {
    redirectToPaymentFormWithError(
      "Üyelik aidatı için mutlaka bir üye seçmelisin."
    );
  }

  if (
    paymentType === "donation" &&
    !donorId
  ) {
    redirectToPaymentFormWithError(
      "Bağış kaydı için mutlaka bir bağışçı seçmelisin."
    );
  }

  if (
    paymentType === "other" &&
    !payerName
  ) {
    redirectToPaymentFormWithError(
      "Diğer gelir için ödeyen kişi veya kurum adını yazmalısın."
    );
  }

  let studentName: string | null =
    null;

  let associationMemberName:
    | string
    | null = null;

  let donorName: string | null =
    null;

  if (paymentType === "course_fee") {
    const {
      data: student,
      error: studentError,
    } = await supabaseAdmin
      .from("students")
      .select(
        "id, first_name, last_name, is_active"
      )
      .eq("id", studentId)
      .maybeSingle();

    if (studentError) {
      console.error(
        "[Ödeme öğrencisi alınamadı]",
        studentError
      );

      redirectToPaymentFormWithError(
        "Öğrenci bilgisi alınamadı. Lütfen tekrar dene."
      );
    }

    if (!student) {
      redirectToPaymentFormWithError(
        "Seçilen öğrenci bulunamadı."
      );
    }

    if (!student.is_active) {
  redirectToPaymentFormWithError(
    "Pasif öğrenci için yeni ödeme oluşturulamaz. Önce öğrenciyi yeniden aktif etmelisin."
  );
}

const {
  data: activeEnrollment,
  error: activeEnrollmentError,
} = await supabaseAdmin
  .from("enrollments")
  .select("start_date, monthly_fee")
  .eq(
    "student_id",
    studentId
  )
  .eq("is_active", true)
  .maybeSingle();

if (activeEnrollmentError) {
  console.error(
    "[Aktif öğrenci kaydı alınamadı]",
    activeEnrollmentError
  );

  redirectToPaymentFormWithError(
    "Öğrencinin aktif eğitim kaydı kontrol edilemedi. Lütfen tekrar dene."
  );
}

if (
  !activeEnrollment ||
  !activeEnrollment.start_date
) {
  redirectToPaymentFormWithError(
    "Öğrencinin aktif eğitim kaydı bulunamadı. Eğitim aidatı kaydedilemez."
  );
}

const feeStartMonth =
  `${activeEnrollment.start_date.slice(
    0,
    7
  )}-01`;

if (
  forMonth &&
  forMonth < feeStartMonth
) {
  redirectToPaymentFormWithError(
    "Seçilen ay, öğrencinin eğitim aidatı başlangıç ayından önce olamaz."
  );
}
if (forMonth) {
  const {
    data: existingPayments,
    error: existingPaymentsError,
  } = await supabaseAdmin
    .from("payments")
    .select("amount")
    .eq("student_id", studentId)
    .eq("payment_type", "course_fee")
    .eq("for_month", forMonth)
    .eq("status", "posted");

  if (existingPaymentsError) {
    console.error(
      "[Mevcut aidat ödemeleri alınamadı]",
      existingPaymentsError
    );

    redirectToPaymentFormWithError(
      "Öğrencinin mevcut aidat ödemeleri kontrol edilemedi. Lütfen tekrar dene."
    );
  }

  const monthlyFee = Number(
    activeEnrollment.monthly_fee ?? 0
  );

  const alreadyPaid = (
    existingPayments ?? []
  ).reduce(
    (total, payment) =>
      total + Number(payment.amount ?? 0),
    0
  );

  const remainingAmount =
    Math.round(
      Math.max(
        monthlyFee - alreadyPaid,
        0
      ) * 100
    ) / 100;

  if (remainingAmount <= 0) {
    redirectToPaymentFormWithError(
      "Bu öğrencinin seçilen ay eğitim aidatı zaten tamamen ödenmiş."
    );
  }

  if (amount > remainingAmount) {
    redirectToPaymentFormWithError(
      `Seçilen ay için kalan aidat ${formatAmountForAudit(
        remainingAmount
      )}. Daha yüksek tutar kaydedilemez.`
    );
  }
}

studentName =
  `${student.first_name} ${student.last_name}`.trim();
  }

  if (
    paymentType ===
    "membership_fee"
  ) {
    const {
      data: member,
      error: memberError,
    } = await supabaseAdmin
      .from("association_members")
      .select(
        "id, first_name, last_name, member_number, status"
      )
      .eq("id", associationMemberId)
      .eq("status", "active")
      .is("deleted_at", null)
      .maybeSingle();

    if (memberError) {
      console.error(
        "[Üyelik aidatı üyesi alınamadı]",
        memberError
      );

      redirectToPaymentFormWithError(
        "Üye bilgisi alınamadı. Lütfen tekrar dene."
      );
    }

    if (!member) {
      redirectToPaymentFormWithError(
        "Seçilen üye bulunamadı veya aktif değil."
      );
    }

    associationMemberName =
      `${member.first_name} ${member.last_name}`.trim();
  }

  if (paymentType === "donation") {
    const {
      data: donor,
      error: donorError,
    } = await supabaseAdmin
      .from("donors")
      .select(
        "id, display_name, donor_type, is_active"
      )
      .eq("id", donorId)
      .eq("is_active", true)
      .is("deleted_at", null)
      .maybeSingle();

    if (donorError) {
      console.error(
        "[Bağışçı bilgisi alınamadı]",
        donorError
      );

      redirectToPaymentFormWithError(
        "Bağışçı bilgisi alınamadı. Lütfen tekrar dene."
      );
    }

    if (!donor) {
      redirectToPaymentFormWithError(
        "Seçilen bağışçı bulunamadı veya aktif değil."
      );
    }

    donorName = donor.display_name;
  }

  const studentIdForPayment =
    paymentType === "course_fee"
      ? studentId
      : null;

  const associationMemberIdForPayment =
    paymentType ===
    "membership_fee"
      ? associationMemberId
      : null;

  const donorIdForPayment =
    paymentType === "donation"
      ? donorId
      : null;

  const payerNameForPayment =
    studentName ||
    associationMemberName ||
    donorName ||
    payerName ||
    null;

  const {
    data: createdPaymentId,
    error: paymentCreateError,
  } = await supabaseAdmin.rpc(
    "create_general_payment",
    {
      p_student_id:
        studentIdForPayment,
      p_association_member_id:
        associationMemberIdForPayment,
      p_donor_id:
        donorIdForPayment,
      p_payment_type: paymentType,
      p_payment_method:
        paymentMethod,
      p_amount: amount,
      p_payment_date: paymentDate,
      p_for_month:
        requiresRelatedMonth
          ? forMonth
          : null,
      p_note: note || null,
      p_payer_name:
        paymentType === "other"
          ? payerName
          : null,
    }
  );

  if (paymentCreateError) {
    console.error(
      "[Genel ödeme kaydı oluşturulamadı]",
      {
        code: paymentCreateError.code,
        message:
          paymentCreateError.message,
        details:
          paymentCreateError.details,
        hint: paymentCreateError.hint,
      }
    );

    redirectToPaymentFormWithError(
      "Ödeme kaydedilemedi. Bilgileri kontrol edip tekrar dene."
    );
  }

  const createdPaymentIdText =
    typeof createdPaymentId ===
    "string"
      ? createdPaymentId
      : null;

  if (!createdPaymentIdText) {
    console.error(
      "[Genel ödeme RPC geçerli bir kayıt kimliği döndürmedi]",
      createdPaymentId
    );

    redirectToPaymentFormWithError(
      "Ödeme oluşturuldu ancak kayıt kimliği alınamadı. Lütfen sistem yöneticisine bildir."
    );
  }

  const payerLabel =
    payerNameForPayment ||
    "Belirtilmemiş ödeme sahibi";

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "payment_created",
    entityType: "payment",
    entityId: createdPaymentIdText,
    summary: `Yeni ödeme kaydedildi: ${payerLabel} · ${formatAmountForAudit(
      amount
    )}.`,
    metadata: {
      student_id:
        studentIdForPayment,
      association_member_id:
        associationMemberIdForPayment,
      donor_id: donorIdForPayment,
      payer_name:
        payerNameForPayment,
      payment_type: paymentType,
      payment_type_label:
        paymentTypeLabel(paymentType),
      payment_method:
        paymentMethod,
      payment_method_label:
        paymentMethodLabel(
          paymentMethod
        ),
      amount,
      payment_date: paymentDate,
      for_month:
        requiresRelatedMonth
          ? forMonth
          : null,
    },
  });

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/ogrenciler");
  revalidatePath("/siniflar");
  revalidatePath("/odemeler");
  revalidatePath(
    `/odemeler/${createdPaymentIdText}`
  );
  revalidatePath("/uyeler");
  revalidatePath("/bagiscilar");
  revalidatePath("/aidat-takip");
  revalidatePath("/kasa-banka");
  revalidatePath(
    "/finans-raporlari"
  );
  revalidatePath("/islem-gecmisi");

  if (studentIdForPayment) {
    revalidatePath(
      `/ogrenciler/${studentIdForPayment}`
    );
  }

  if (
    associationMemberIdForPayment
  ) {
    revalidatePath(
      `/uyeler/${associationMemberIdForPayment}`
    );
  }

  if (donorIdForPayment) {
    revalidatePath(
      `/bagiscilar/${donorIdForPayment}`
    );
  }

  redirect(
    "/odemeler?success=payment-created"
  );
}