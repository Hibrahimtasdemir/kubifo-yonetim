"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { supabaseAdmin } from "@/lib/supabase/admin";

function getStringValue(formData: FormData, key: string) {
  const value = formData.get(key);

  return typeof value === "string" ? value.trim() : "";
}

function redirectWithError(memberId: string, message: string): never {
  redirect(`/uyeler/${memberId}/sil?error=${encodeURIComponent(message)}`);
}

function revalidateMemberDeletionPaths(memberId: string) {
  revalidatePath("/uyeler");
  revalidatePath(`/uyeler/${memberId}`);
  revalidatePath("/odemeler");
  revalidatePath("/aidat-takip");
  revalidatePath("/finans-raporlari");
  revalidatePath("/islem-gecmisi");
}

export async function deleteMemberPermanently(formData: FormData) {
  const currentUser = await requireAnyRole("admin", "finance");

  const memberId = getStringValue(formData, "memberId");
  const confirmed = formData.get("confirmDelete") === "on";

  if (!memberId) {
    redirect("/uyeler");
  }

  if (!confirmed) {
    redirectWithError(
      memberId,
      "Üyeyi tamamen silmek için onay kutusunu işaretlemelisin."
    );
  }

  const [memberResponse, paymentsResponse] = await Promise.all([
    supabaseAdmin
      .from("association_members")
      .select("id, first_name, last_name")
      .eq("id", memberId)
      .is("deleted_at", null)
      .maybeSingle(),

    supabaseAdmin
      .from("payments")
      .select("id", { count: "exact", head: true })
      .eq("association_member_id", memberId),
  ]);

  if (memberResponse.error || !memberResponse.data) {
    if (memberResponse.error) {
      console.error("[Silinecek üye alınamadı]", memberResponse.error);
    }

    redirect("/uyeler?error=member-not-found");
  }

  if (paymentsResponse.error) {
    console.error("[Üye ödeme kontrolü yapılamadı]", {
      paymentsError: paymentsResponse.error,
    });

    redirectWithError(
      memberId,
      "Üyenin ödeme geçmişi kontrol edilemedi. Lütfen tekrar dene."
    );
  }

  const paymentCount = paymentsResponse.count ?? 0;

  if (paymentCount > 0) {
    redirectWithError(
      memberId,
      "Bu üyeye bağlı ödeme geçmişi olduğu için tamamen silinemez. Bunun yerine arşive alınmalıdır."
    );
  }

  const memberName =
    `${memberResponse.data.first_name} ${memberResponse.data.last_name}`.trim();

  const { data: deletedMember, error: deleteError } = await supabaseAdmin
    .from("association_members")
    .delete()
    .eq("id", memberId)
    .is("deleted_at", null)
    .select("id")
    .maybeSingle();

  if (deleteError || !deletedMember) {
    console.error("[Üye tamamen silinemedi]", {
      message: deleteError?.message,
      code: deleteError?.code,
      memberFound: Boolean(deletedMember),
    });

    redirect("/uyeler?error=member-delete-failed");
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "association_member_deleted",
    entityType: "association_member",
    entityId: memberId,
    summary: `Üye kaydı tamamen silindi: ${memberName}.`,
    metadata: {
      deletion_mode: "hard_delete",
      had_payments: false,
    },
  });

  revalidateMemberDeletionPaths(memberId);

  redirect("/uyeler?success=member-deleted");
}

export async function archiveMemberInstead(formData: FormData) {
  const currentUser = await requireAnyRole("admin", "finance");

  const memberId = getStringValue(formData, "memberId");
  const deletionReason = getStringValue(formData, "deletionReason");

  if (!memberId) {
    redirect("/uyeler");
  }

  if (!deletionReason) {
    redirectWithError(
      memberId,
      "Arşivleme / silme nedeni boş bırakılamaz."
    );
  }

  const [memberResponse, paymentsResponse] = await Promise.all([
    supabaseAdmin
      .from("association_members")
      .select("id, first_name, last_name")
      .eq("id", memberId)
      .is("deleted_at", null)
      .maybeSingle(),

    supabaseAdmin
      .from("payments")
      .select("id", { count: "exact", head: true })
      .eq("association_member_id", memberId),
  ]);

  if (memberResponse.error || !memberResponse.data) {
    if (memberResponse.error) {
      console.error("[Arşivlenecek üye alınamadı]", memberResponse.error);
    }

    redirect("/uyeler?error=member-not-found");
  }

  if (paymentsResponse.error) {
    console.error("[Üye ödeme kontrolü yapılamadı]", {
      paymentsError: paymentsResponse.error,
    });

    redirectWithError(
      memberId,
      "Üyenin ödeme geçmişi kontrol edilemedi. Lütfen tekrar dene."
    );
  }

  const paymentCount = paymentsResponse.count ?? 0;

  if (paymentCount === 0) {
    redirectWithError(
      memberId,
      "Bu üyeye bağlı ödeme geçmişi yok. Bu kayıt tamamen silinebilir."
    );
  }

  const memberName =
    `${memberResponse.data.first_name} ${memberResponse.data.last_name}`.trim();

  const now = new Date();
  const today = now.toISOString().slice(0, 10);

  const { data: archivedMember, error: archiveError } = await supabaseAdmin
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
      inactive_at: today,
      inactive_reason: "Kişisel veri silme talebi",
      note: null,
      deleted_at: now.toISOString(),
      deletion_reason: deletionReason,
      deleted_by_user_id: currentUser.id,
      personal_data_erased: true,
    })
    .eq("id", memberId)
    .is("deleted_at", null)
    .select("id")
    .maybeSingle();

  if (archiveError || !archivedMember) {
    console.error("[Üye arşive alınamadı]", {
      message: archiveError?.message,
      code: archiveError?.code,
      memberFound: Boolean(archivedMember),
    });

    redirect("/uyeler?error=member-archive-failed");
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "association_member_deleted",
    entityType: "association_member",
    entityId: memberId,
    summary: `Üye kaydı ödeme geçmişi nedeniyle anonimleştirilerek arşive alındı: ${memberName}.`,
    metadata: {
      deletion_mode: "anonymized",
      had_payments: true,
      payment_count: paymentCount,
      deletion_reason: deletionReason,
      personal_data_erased: true,
    },
  });

  revalidateMemberDeletionPaths(memberId);

  redirect("/uyeler?success=member-archived");
}