"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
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

function parseNonNegativeMoney(value: string) {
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

function formatEuro(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

export async function createAssociationMember(formData: FormData) {
  const currentUser = await requireAnyRole("admin", "finance");

  const memberNumber = getTextValue(formData, "memberNumber");
  const firstName = getTextValue(formData, "firstName");
  const lastName = getTextValue(formData, "lastName");
  const phone = getTextValue(formData, "phone");
  const email = getTextValue(formData, "email");
  const streetAddress = getTextValue(formData, "streetAddress");
  const postalCode = getTextValue(formData, "postalCode");
  const city = getTextValue(formData, "city");
  const joinedDate = getTextValue(formData, "joinedDate");
  const membershipFeeAmountText = getTextValue(
    formData,
    "membershipFeeAmount"
  );
  const membershipFeePeriod = getTextValue(formData, "membershipFeePeriod");
  const note = getTextValue(formData, "note");

  const membershipFeeAmount = parseNonNegativeMoney(
    membershipFeeAmountText || "0"
  );

  if (
    !firstName ||
    !lastName ||
    !joinedDate ||
    !isValidDate(joinedDate) ||
    membershipFeeAmount === null ||
    !["monthly", "yearly"].includes(membershipFeePeriod)
  ) {
    redirectToNewMemberForm(
      "Lütfen zorunlu alanları doğru şekilde doldurun."
    );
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
      membership_fee_amount: membershipFeeAmount,
      membership_fee_period: membershipFeePeriod,
      status: "active",
      note: note || null,
      created_by_user_id: currentUser.id,
    })
    .select("id")
    .single();

  if (error || !member) {
    console.error("[Üye oluşturma hatası]", error);

    redirectToNewMemberForm(
      "Üye kaydedilemedi. Üye numarası daha önce kullanılmış olabilir."
    );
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
      membership_fee_amount: membershipFeeAmount,
      membership_fee_period: membershipFeePeriod,
      membership_fee_amount_text: formatEuro(membershipFeeAmount),
    },
  });

  revalidatePath("/uyeler");
  revalidatePath("/islem-gecmisi");

  redirect("/uyeler?success=member-created");
}
export async function deleteAssociationMember(formData: FormData) {
  const currentUser = await requireAnyRole("admin", "finance");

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

  const { count: paymentCount, error: paymentCountError } = await supabaseAdmin
    .from("payments")
    .select("id", { count: "exact", head: true })
    .eq("association_member_id", memberId);

  if (paymentCountError) {
    console.error("[Üye ödeme bağlantısı kontrol edilemedi]", paymentCountError);

    redirect(
      `/uyeler/${memberId}/sil?error=${encodeURIComponent(
        "Üyenin ödeme bağlantıları kontrol edilemedi."
      )}`
    );
  }

  const hasPayments = (paymentCount ?? 0) > 0;

  if (hasPayments) {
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