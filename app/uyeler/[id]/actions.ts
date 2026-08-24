"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAuditLog } from "@/lib/audit";
import { requireAnyRole } from "@/lib/auth";
import {
  assertValidBic,
  decryptIban,
  encryptIban,
  generateMandateReference,
} from "@/lib/security/sepa";
import { supabaseAdmin } from "@/lib/supabase/admin";

function getTextValue(
  formData: FormData,
  fieldName: string,
) {
  const value = formData.get(fieldName);

  return typeof value === "string"
    ? value.trim()
    : "";
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(
    `${value}T12:00:00`,
  );

  return !Number.isNaN(date.getTime());
}

function getTodayInBerlin() {
  const parts = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "Europe/Berlin",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    },
  ).formatToParts(new Date());

  const year = parts.find(
    (part) => part.type === "year",
  )?.value;
  const month = parts.find(
    (part) => part.type === "month",
  )?.value;
  const day = parts.find(
    (part) => part.type === "day",
  )?.value;

  return `${year}-${month}-${day}`;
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

function redirectToSepaPage(
  memberId: string,
  error: string,
): never {
  redirect(
    `/uyeler/${memberId}/sepa?error=${encodeURIComponent(error)}`,
  );
}

export async function revealAssociationMemberIban(
  associationMemberId: string,
) {
  const currentUser = await requireAnyRole(
    "admin",
    "finance",
  );

  if (!associationMemberId) {
    return {
      ok: false as const,
      code: "invalid-member-id",
    };
  }

  const { data: mandate, error } =
    await supabaseAdmin
      .from(
        "association_member_sepa_mandates",
      )
      .select(
        "id, mandate_reference, iban_encrypted, is_active",
      )
      .eq(
        "association_member_id",
        associationMemberId,
      )
      .eq("is_active", true)
      .maybeSingle();

  if (error) {
    console.error(
      "[Üye IBAN bilgisi alınamadı]",
      {
        code: error.code,
        message: error.message,
      },
    );

    return {
      ok: false as const,
      code: "load-failed",
    };
  }

  if (!mandate) {
    return {
      ok: false as const,
      code: "not-found",
    };
  }

  try {
    const iban = decryptIban(
      mandate.iban_encrypted,
    );

    await createAuditLog({
      actorUserId: currentUser.id,
      action:
        "association_member_iban_revealed",
      entityType: "association_member",
      entityId: associationMemberId,
      summary:
        "Üye IBAN bilgisi yetkili kullanıcı tarafından görüntülendi.",
      metadata: {
        mandate_id: mandate.id,
        mandate_reference:
          mandate.mandate_reference,
      },
    });

    return {
      ok: true as const,
      iban,
    };
  } catch (error) {
    console.error(
      "[Üye IBAN çözülemedi]",
      {
        errorName:
          error instanceof Error
            ? error.name
            : "UnknownError",
        encryptionKeyConfigured: Boolean(
          process.env.SEPA_ENCRYPTION_KEY?.trim(),
        ),
      },
    );

    return {
      ok: false as const,
      code: "decrypt-failed",
    };
  }
}

export async function replaceAssociationMemberSepaMandate(
  formData: FormData,
) {
  const currentUser = await requireAnyRole(
    "admin",
    "finance",
  );

  const memberId = getTextValue(
    formData,
    "memberId",
  );
  const accountHolder = getTextValue(
    formData,
    "accountHolder",
  );
  const iban = getTextValue(
    formData,
    "iban",
  );
  const bic = getTextValue(
    formData,
    "bic",
  );
  const bankName = getTextValue(
    formData,
    "bankName",
  );
  const mandatePlace = getTextValue(
    formData,
    "mandatePlace",
  );
  const mandateSignedDate = getTextValue(
    formData,
    "mandateSignedDate",
  );
  const collectionDayText = getTextValue(
    formData,
    "collectionDay",
  );
  const consent =
    formData.get("consent") === "on";

  if (!memberId) {
    redirect("/uyeler");
  }

  const collectionDay =
    parseCollectionDay(
      collectionDayText,
    );

  if (
    !accountHolder ||
    !iban ||
    !mandatePlace ||
    !mandateSignedDate ||
    !isValidDate(mandateSignedDate) ||
    mandateSignedDate >
      getTodayInBerlin() ||
    !collectionDay ||
    !consent
  ) {
    redirectToSepaPage(
      memberId,
      "Zorunlu SEPA alanlarını eksiksiz ve doğru doldurun.",
    );
  }

  const { data: member, error: memberError } =
    await supabaseAdmin
      .from("association_members")
      .select("id, first_name, last_name")
      .eq("id", memberId)
      .is("deleted_at", null)
      .maybeSingle();

  if (memberError || !member) {
    redirectToSepaPage(
      memberId,
      "Üye kaydı bulunamadı.",
    );
  }

  const { data: previousMandate } =
    await supabaseAdmin
      .from(
        "association_member_sepa_mandates",
      )
      .select(
        "id, mandate_reference, iban_last4, iban_country_code",
      )
      .eq(
        "association_member_id",
        memberId,
      )
      .eq("is_active", true)
      .maybeSingle();

  let encryptedIbanData:
    | ReturnType<typeof encryptIban>
    | null = null;
  let normalizedBic: string | null = null;
  let mandateReference = "";

  try {
    normalizedBic =
      assertValidBic(bic || null);
    encryptedIbanData =
      encryptIban(iban);
    mandateReference =
      generateMandateReference(
        memberId,
        mandateSignedDate,
      );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "";

    if (
      message.includes("IBAN") &&
      !message.includes(
        "SEPA_ENCRYPTION_KEY",
      )
    ) {
      redirectToSepaPage(
        memberId,
        "IBAN formatı geçerli değil.",
      );
    }

    if (message.includes("BIC")) {
      redirectToSepaPage(
        memberId,
        "BIC formatı geçerli değil.",
      );
    }

    console.error(
      "[Üye SEPA bilgisi hazırlanamadı]",
      {
        errorName:
          error instanceof Error
            ? error.name
            : "UnknownError",
      },
    );

    redirectToSepaPage(
      memberId,
      "SEPA bilgisi güvenli biçimde hazırlanamadı.",
    );
  }

  const { data: newMandateId, error } =
    await supabaseAdmin.rpc(
      "replace_association_member_sepa_mandate",
      {
        p_association_member_id:
          memberId,
        p_mandate_reference:
          mandateReference,
        p_account_holder:
          accountHolder,
        p_iban_encrypted:
          encryptedIbanData.encryptedIban,
        p_iban_last4:
          encryptedIbanData.ibanLast4,
        p_iban_country_code:
          encryptedIbanData.ibanCountryCode,
        p_iban_hash:
          encryptedIbanData.ibanHash,
        p_bic: normalizedBic,
        p_bank_name:
          bankName || null,
        p_mandate_place:
          mandatePlace,
        p_mandate_signed_date:
          mandateSignedDate,
        p_collection_day:
          collectionDay,
        p_authorization_version:
          "KUBIFO_MEMBER_SEPA_V1",
        p_created_by_user_id:
          currentUser.id,
      },
    );

  if (error || !newMandateId) {
    console.error(
      "[Üye SEPA mandatı değiştirilemedi]",
      {
        code: error?.code,
        message: error?.message,
        details: error?.details,
        hint: error?.hint,
      },
    );

    redirectToSepaPage(
      memberId,
      "Yeni SEPA mandatı kaydedilemedi. Eski mandat değişmeden bırakıldı.",
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action:
      "association_member_sepa_replaced",
    entityType: "association_member",
    entityId: memberId,
    summary:
      "Üyenin SEPA banka bilgileri yeni mandat ile güncellendi.",
    metadata: {
      previous_mandate_id:
        previousMandate?.id ?? null,
      previous_mandate_reference:
        previousMandate?.mandate_reference ??
        null,
      previous_iban_last4:
        previousMandate?.iban_last4 ??
        null,
      new_mandate_id:
        newMandateId,
      new_mandate_reference:
        mandateReference,
      new_iban_last4:
        encryptedIbanData.ibanLast4,
      new_iban_country_code:
        encryptedIbanData.ibanCountryCode,
    },
  });

  revalidatePath(
    `/uyeler/${memberId}`,
  );
  revalidatePath(
    `/uyeler/${memberId}/sepa`,
  );
  revalidatePath("/islem-gecmisi");

  redirect(
    `/uyeler/${memberId}/sepa?success=updated`,
  );
}