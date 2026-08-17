"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAuditLog } from "@/lib/audit";
import { requirePermission } from "@/lib/auth";
import {
  getMinimumMembershipFee,
  getPresetMembershipFeeAmount,
  isMembershipFeePeriod,
  isMembershipSupportLevel,
  membershipFeePeriodLabel,
  membershipSupportLevelLabel,
} from "@/lib/membership/support-levels";
import { supabaseAdmin } from "@/lib/supabase/admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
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

  const amount = presetAmount ?? parseMoney(feeAmountText);

  if (amount === null) {
    return null;
  }

  if (amount < getMinimumMembershipFee(feePeriodText)) {
    return null;
  }

  return {
    supportLevel: supportLevelText,
    period: feePeriodText,
    amount,
  };
}

function redirectToEditPage(
  memberId: string,
  message: string
): never {
  redirect(
    `/uyeler/${memberId}/aidat-duzenle?error=${encodeURIComponent(
      message
    )}`
  );
}

export async function updateAssociationMemberFeePlan(
  formData: FormData
) {
  const currentUser = await requirePermission(
    "association.members.manage"
  );

  const memberId = getTextValue(formData, "memberId");

  if (!UUID_PATTERN.test(memberId)) {
    redirect("/uyeler?error=member-not-found");
  }

  const feePlan = resolveMembershipFeePlan(formData);

  if (!feePlan) {
    redirectToEditPage(
      memberId,
      "Geçerli bir aidat ve destek seviyesi seçin."
    );
  }

  const { data: existingMember, error: existingError } =
    await supabaseAdmin
      .from("association_members")
      .select(
        "id, first_name, last_name, status, membership_support_level, membership_fee_amount, membership_fee_period"
      )
      .eq("id", memberId)
      .is("deleted_at", null)
      .maybeSingle();

  if (existingError || !existingMember) {
    console.error("[Aidat planı üyesi alınamadı]", {
      message: existingError?.message,
      code: existingError?.code,
    });

    redirect("/uyeler?error=member-not-found");
  }

  if (existingMember.status !== "active") {
    redirectToEditPage(
      memberId,
      "Pasif üyenin aidat planı değiştirilemez."
    );
  }

  const { data: updatedMember, error: updateError } =
    await supabaseAdmin
      .from("association_members")
      .update({
        membership_support_level: feePlan.supportLevel,
        membership_fee_amount: feePlan.amount,
        membership_fee_period: feePlan.period,
      })
      .eq("id", memberId)
      .eq("status", "active")
      .is("deleted_at", null)
      .select("id")
      .maybeSingle();

  if (updateError || !updatedMember) {
    console.error("[Üye aidat planı güncellenemedi]", {
      message: updateError?.message,
      code: updateError?.code,
      details: updateError?.details,
      hint: updateError?.hint,
    });

    redirectToEditPage(
      memberId,
      "Aidat planı güncellenemedi. Lütfen tekrar deneyin."
    );
  }

  const fullName =
    `${existingMember.first_name} ${existingMember.last_name}`.trim();

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "association_member_fee_plan_updated",
    entityType: "association_member",
    entityId: memberId,
    summary: `Üye aidat planı güncellendi: ${fullName}.`,
    metadata: {
      previous: {
        membership_support_level:
          existingMember.membership_support_level,
        membership_fee_amount:
          Number(existingMember.membership_fee_amount),
        membership_fee_period:
          existingMember.membership_fee_period,
      },
      current: {
        membership_support_level: feePlan.supportLevel,
        membership_support_level_text:
          membershipSupportLevelLabel(feePlan.supportLevel),
        membership_fee_amount: feePlan.amount,
        membership_fee_period: feePlan.period,
        membership_fee_period_text:
          membershipFeePeriodLabel(feePlan.period),
      },
    },
  });

  revalidatePath("/uyeler");
  revalidatePath(`/uyeler/${memberId}`);
  revalidatePath("/islem-gecmisi");

  redirect(`/uyeler/${memberId}`);
}