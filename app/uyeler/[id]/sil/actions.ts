"use server";

import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

function getStringValue(formData: FormData, key: string) {
  const value = formData.get(key);

  return typeof value === "string" ? value.trim() : "";
}

function redirectWithError(memberId: string, message: string) {
  redirect(`/uyeler/${memberId}/sil?error=${encodeURIComponent(message)}`);
}

export async function deleteMemberPermanently(formData: FormData) {
  await requireAnyRole("admin", "finance");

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
      .select("id")
      .eq("id", memberId)
      .is("deleted_at", null)
      .maybeSingle(),

    supabaseAdmin
      .from("payments")
      .select("id", { count: "exact", head: true })
      .eq("association_member_id", memberId),
  ]);

  if (memberResponse.error || !memberResponse.data) {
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

  const deleteResponse = await supabaseAdmin
    .from("association_members")
    .delete()
    .eq("id", memberId)
    .is("deleted_at", null);

  if (deleteResponse.error) {
    console.error("[Üye tamamen silinemedi]", {
      message: deleteResponse.error.message,
      code: deleteResponse.error.code,
    });

    redirect("/uyeler?error=member-delete-failed");
  }

  redirect("/uyeler?success=member-deleted");
}

export async function archiveMemberInstead(formData: FormData) {
  await requireAnyRole("admin", "finance");

  const memberId = getStringValue(formData, "memberId");
  const deletionReason = getStringValue(formData, "deletionReason");

  if (!memberId) {
    redirect("/uyeler");
  }

  if (!deletionReason) {
    redirectWithError(memberId, "Arşivleme / silme nedeni boş bırakılamaz.");
  }

  const [memberResponse, paymentsResponse] = await Promise.all([
    supabaseAdmin
      .from("association_members")
      .select("id")
      .eq("id", memberId)
      .is("deleted_at", null)
      .maybeSingle(),

    supabaseAdmin
      .from("payments")
      .select("id", { count: "exact", head: true })
      .eq("association_member_id", memberId),
  ]);

  if (memberResponse.error || !memberResponse.data) {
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

  const archiveResponse = await supabaseAdmin
    .from("association_members")
    .update({
      status: "inactive",
      deleted_at: new Date().toISOString(),
      first_name: "Silinmiş",
      last_name: "Üye",
      phone: null,
      email: null,
      city: null,
      member_number: null,
    })
    .eq("id", memberId)
    .is("deleted_at", null);

  if (archiveResponse.error) {
    console.error("[Üye arşive alınamadı]", {
      message: archiveResponse.error.message,
      code: archiveResponse.error.code,
    });

    redirect("/uyeler?error=member-archive-failed");
  }

  redirect("/uyeler?success=member-archived");
}