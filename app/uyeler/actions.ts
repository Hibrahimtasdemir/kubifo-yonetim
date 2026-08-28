"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { isSepaEncryptionConfigured } from "@/lib/env/server";
import {
  getMinimumMembershipFee,
  getPresetMembershipFeeAmount,
  isMembershipFeePeriod,
  isMembershipSupportLevel,
  membershipFeePeriodLabel,
  membershipSupportLevelLabel,
} from "@/lib/membership/support-levels";
import {
  assertValidBic,
  encryptIban,
  generateMandateReference,
} from "@/lib/security/sepa";
import { supabaseAdmin } from "@/lib/supabase/admin";

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

function redirectToNewMemberForm(message: string): never {
  redirect(`/uyeler/yeni?error=${encodeURIComponent(message)}`);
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

function getTodayInBerlin() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

function parseMoney(value: string) {
  const normalizedValue = value.trim().replace(",", ".");

  if (!/^\d+(\.\d{1,2})?$/.test(normalizedValue)) {
    return null;
  }

  const amount = Number(normalizedValue);

  if (!Number.isFinite(amount) || amount < 0) {
    return null;
  }

  return Math.round(amount * 100) / 100;
}

function parseCollectionDay(value: string) {
  const day = Number(value);

  if (
    !Number.isInteger(day) ||
    day < 1 ||
    day > 28
  ) {
    return null;
  }

  return day;
}

function formatEuro(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

function resolveMembershipFeePlan(formData: FormData) {
  const supportLevelText = getTextValue(
    formData,
    "membershipSupportLevel"
  );
  const feePeriodText = getTextValue(
    formData,
    "membershipFeePeriod"
  );
  const feeAmountText = getTextValue(
    formData,
    "membershipFeeAmount"
  );

  if (
    !isMembershipSupportLevel(supportLevelText) ||
    !isMembershipFeePeriod(feePeriodText)
  ) {
    return null;
  }

  const presetAmount = getPresetMembershipFeeAmount(
    supportLevelText,
    feePeriodText
  );

  const amount =
    presetAmount ?? parseMoney(feeAmountText);

  if (amount === null) {
    return null;
  }

  const minimumAmount =
    getMinimumMembershipFee(feePeriodText);

  if (amount < minimumAmount) {
    return null;
  }

  return {
    supportLevel: supportLevelText,
    period: feePeriodText,
    amount,
  };
}

export async function createAssociationMember(formData: FormData) {
  const currentUser = await requirePermission(
    "association.members.manage"
  );

  const memberNumber = getTextValue(formData, "memberNumber");
  const firstName = getTextValue(formData, "firstName");
  const lastName = getTextValue(formData, "lastName");
  const phone = getTextValue(formData, "phone");
  const email = getTextValue(formData, "email");
  const streetAddress = getTextValue(formData, "streetAddress");
  const postalCode = getTextValue(formData, "postalCode");
  const city = getTextValue(formData, "city");
  const joinedDate = getTextValue(formData, "joinedDate");
  const note = getTextValue(formData, "note");

  const useSepa = formData.get("useSepa") === "on";
  const sepaAccountHolder = getTextValue(
    formData,
    "sepaAccountHolder"
  );
  const sepaIban = getTextValue(
    formData,
    "sepaIban"
  );
  const sepaBic = getTextValue(
    formData,
    "sepaBic"
  );
  const sepaBankName = getTextValue(
    formData,
    "sepaBankName"
  );
  const sepaMandatePlace = getTextValue(
    formData,
    "sepaMandatePlace"
  );
  const sepaMandateDate = getTextValue(
    formData,
    "sepaMandateDate"
  );
  const sepaCollectionDayText = getTextValue(
    formData,
    "sepaCollectionDay"
  );
  const sepaConsent =
    formData.get("sepaConsent") === "on";

  const feePlan = resolveMembershipFeePlan(formData);

  if (
    !firstName ||
    !lastName ||
    !joinedDate ||
    !isValidDate(joinedDate) ||
    !feePlan
  ) {
    redirectToNewMemberForm(
      "Lütfen zorunlu alanları ve aidat planını doğru şekilde doldurun."
    );
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    redirectToNewMemberForm(
      "Geçerli bir e-posta adresi girin."
    );
  }

  let encryptedIbanData:
    | ReturnType<typeof encryptIban>
    | null = null;
  let normalizedBic: string | null = null;
  let mandateReference: string | null = null;
  let collectionDay: number | null = null;

  if (useSepa) {
    collectionDay = parseCollectionDay(
      sepaCollectionDayText
    );

    if (
      !sepaAccountHolder ||
      !sepaIban ||
      !sepaMandatePlace ||
      !sepaMandateDate ||
      !isValidDate(sepaMandateDate) ||
      sepaMandateDate > getTodayInBerlin() ||
      !collectionDay ||
      !sepaConsent
    ) {
      redirectToNewMemberForm(
        "SEPA kullanılacaksa banka bilgileri, talimat tarihi, tahsilat günü ve onay eksiksiz girilmelidir."
      );
    }

    try {
      normalizedBic = assertValidBic(
        sepaBic || null
      );
      encryptedIbanData = encryptIban(
        sepaIban
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "";

      if (message.includes("BIC")) {
        redirectToNewMemberForm(
          "BIC formatı geçerli değil."
        );
      }

      if (
        message.includes("IBAN") &&
        !message.includes("SEPA_ENCRYPTION_KEY")
      ) {
        redirectToNewMemberForm(
          "IBAN formatı geçerli değil."
        );
      }

      console.error(
        "[Üye SEPA banka bilgisi şifrelenemedi]",
        {
          errorName:
            error instanceof Error
              ? error.name
              : "UnknownError",
          encryptionKeyConfigured:
            isSepaEncryptionConfigured(),
        }
      );

      redirectToNewMemberForm(
        "Banka bilgisi güvenli biçimde şifrelenemedi. SEPA_ENCRYPTION_KEY ayarını kontrol edin."
      );
    }
  }

  const { data: member, error } = await supabaseAdmin
    .from("association_members")
    .insert({
      member_number: memberNumber || null,
      first_name: firstName,
      last_name: lastName,
      phone: phone || null,
      email: email || null,
      street_address: streetAddress || null,
      postal_code: postalCode || null,
      city: city || null,
      joined_date: joinedDate,
      membership_support_level: feePlan.supportLevel,
      membership_fee_amount: feePlan.amount,
      membership_fee_period: feePlan.period,
      status: "active",
      note: note || null,
      created_by_user_id: currentUser.id,
    })
    .select("id")
    .single();

  if (error || !member) {
    console.error("[Üye oluşturma hatası]", {
      message: error?.message,
      code: error?.code,
      details: error?.details,
      hint: error?.hint,
    });

    if (error?.code === "23514") {
      redirectToNewMemberForm(
        "Aidat planı izin verilen üyelik kurallarına uymuyor."
      );
    }

    redirectToNewMemberForm(
      "Üye kaydedilemedi. Üye numarası daha önce kullanılmış olabilir."
    );
  }

  if (
    useSepa &&
    encryptedIbanData &&
    collectionDay
  ) {
    try {
      mandateReference =
        generateMandateReference(
          member.id,
          sepaMandateDate
        );
    } catch (error) {
      console.error(
        "[Üye SEPA mandat referansı üretilemedi]",
        error
      );

      await supabaseAdmin
        .from("association_members")
        .delete()
        .eq("id", member.id);

      redirectToNewMemberForm(
        "SEPA mandat referansı oluşturulamadı."
      );
    }

    const { error: sepaError } =
      await supabaseAdmin
        .from(
          "association_member_sepa_mandates"
        )
        .insert({
          association_member_id: member.id,
          mandate_reference:
            mandateReference,
          account_holder:
            sepaAccountHolder,
          iban_encrypted:
            encryptedIbanData.encryptedIban,
          iban_last4:
            encryptedIbanData.ibanLast4,
          iban_country_code:
            encryptedIbanData.ibanCountryCode,
          iban_hash:
            encryptedIbanData.ibanHash,
          bic: normalizedBic,
          bank_name:
            sepaBankName || null,
          mandate_place:
            sepaMandatePlace,
          mandate_signed_date:
            sepaMandateDate,
          collection_day:
            collectionDay,
          authorization_version:
            "KUBIFO_MEMBER_SEPA_V1",
          is_active: true,
          created_by_user_id:
            currentUser.id,
        });

    if (sepaError) {
      console.error(
        "[Üye SEPA kaydı oluşturulamadı]",
        {
          code: sepaError.code,
          message: sepaError.message,
          details: sepaError.details,
          hint: sepaError.hint,
        }
      );

      // Yeni oluşturulan üyenin yarım kayıt olarak kalmasını engelle.
      await supabaseAdmin
        .from("association_members")
        .delete()
        .eq("id", member.id);

      redirectToNewMemberForm(
        "Üye banka bilgisi kaydedilemedi. Üye kaydı geri alındı."
      );
    }
  }

  const fullName = `${firstName} ${lastName}`.trim();

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "association_member_created",
    entityType: "association_member",
    entityId: member.id,
    summary: `Yeni üye kaydedildi: ${fullName}.`,
    metadata: {
      member_number: memberNumber || null,
      full_name: fullName,
      joined_date: joinedDate,
      membership_support_level: feePlan.supportLevel,
      membership_support_level_text:
        membershipSupportLevelLabel(feePlan.supportLevel),
      membership_fee_amount: feePlan.amount,
      membership_fee_period: feePlan.period,
      membership_fee_period_text:
        membershipFeePeriodLabel(feePlan.period),
      membership_fee_amount_text: formatEuro(feePlan.amount),
      sepa_enabled: useSepa,
      mandate_reference:
        mandateReference,
      iban_last4:
        encryptedIbanData?.ibanLast4 ?? null,
      iban_country_code:
        encryptedIbanData?.ibanCountryCode ?? null,
    },
  });

  revalidatePath("/uyeler");
  revalidatePath(`/uyeler/${member.id}`);
  revalidatePath("/islem-gecmisi");

  redirect(`/uyeler/${member.id}`);
}

export async function deleteAssociationMember(formData: FormData) {
  const currentUser = await requirePermission(
    "association.members.manage"
  );

  const memberId = getTextValue(formData, "memberId");
  const deletionReason = getTextValue(formData, "deletionReason");

  if (!memberId || !deletionReason) {
    redirect(
      `/uyeler/${memberId}/sil?error=${encodeURIComponent(
        "Silme nedeni zorunludur."
      )}`
    );
  }

  const { data: member, error: memberError } = await supabaseAdmin
    .from("association_members")
    .select("id, status")
    .eq("id", memberId)
    .is("deleted_at", null)
    .maybeSingle();

  if (memberError || !member) {
    console.error("[Silinecek üye alınamadı]", memberError);

    redirect("/uyeler?error=member-not-found");
  }

  const { count: paymentCount, error: paymentCountError } =
    await supabaseAdmin
      .from("payments")
      .select("id", { count: "exact", head: true })
      .eq("association_member_id", memberId);

  if (paymentCountError) {
    console.error(
      "[Üye ödeme bağlantısı kontrol edilemedi]",
      paymentCountError
    );

    redirect(
      `/uyeler/${memberId}/sil?error=${encodeURIComponent(
        "Üyenin ödeme bağlantıları kontrol edilemedi."
      )}`
    );
  }

  const hasPayments = (paymentCount ?? 0) > 0;

  if (hasPayments) {
    // Kişisel veri silme talebinde şifreli IBAN dahil banka verisi de silinir.
    const { error: sepaDeleteError } =
      await supabaseAdmin
        .from(
          "association_member_sepa_mandates"
        )
        .delete()
        .eq(
          "association_member_id",
          memberId
        );

    if (sepaDeleteError) {
      console.error(
        "[Üye SEPA verisi silinemedi]",
        sepaDeleteError
      );

      redirect(
        `/uyeler/${memberId}/sil?error=${encodeURIComponent(
          "Üyenin banka bilgileri silinemedi."
        )}`
      );
    }

    const { error: updateError } = await supabaseAdmin
      .from("association_members")
      .update({
        member_number: null,
        first_name: "Silinmiş",
        last_name: "Üye",
        phone: null,
        email: null,
        street_address: null,
        postal_code: null,
        city: null,
        membership_support_level: "custom",
        membership_fee_amount: 0,
        status: "inactive",
        inactive_at: new Date().toISOString().slice(0, 10),
        inactive_reason: "Kişisel veri silme talebi",
        note: null,
        deleted_at: new Date().toISOString(),
        deletion_reason: deletionReason,
        deleted_by_user_id: currentUser.id,
        personal_data_erased: true,
      })
      .eq("id", memberId);

    if (updateError) {
      console.error("[Üye anonimleştirilemedi]", updateError);

      redirect(
        `/uyeler/${memberId}/sil?error=${encodeURIComponent(
          "Üye kaydı silinemedi."
        )}`
      );
    }

    await createAuditLog({
      actorUserId: currentUser.id,
      action: "association_member_deleted",
      entityType: "association_member",
      entityId: memberId,
      summary:
        "Üye kaydı ödeme geçmişi nedeniyle anonimleştirilerek silindi.",
      metadata: {
        deletion_mode: "anonymized",
        had_payments: true,
        deletion_reason: deletionReason,
        sepa_personal_data_deleted: true,
      },
    });
  } else {
    const { error: deleteError } = await supabaseAdmin
      .from("association_members")
      .delete()
      .eq("id", memberId);

    if (deleteError) {
      console.error("[Üye kaydı silinemedi]", deleteError);

      redirect(
        `/uyeler/${memberId}/sil?error=${encodeURIComponent(
          "Üye kaydı silinemedi."
        )}`
      );
    }

    await createAuditLog({
      actorUserId: currentUser.id,
      action: "association_member_deleted",
      entityType: "association_member",
      entityId: memberId,
      summary: "Üye kaydı tamamen silindi.",
      metadata: {
        deletion_mode: "hard_delete",
        had_payments: false,
        deletion_reason: deletionReason,
      },
    });
  }

  revalidatePath("/uyeler");
  revalidatePath("/islem-gecmisi");

  redirect("/uyeler?success=member-deleted");
}