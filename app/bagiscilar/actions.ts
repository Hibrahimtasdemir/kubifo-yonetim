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

function redirectToNewDonorForm(message: string): never {
  redirect(`/bagiscilar/yeni?error=${encodeURIComponent(message)}`);
}

export async function createDonor(formData: FormData) {
  const currentUser = await requireAnyRole("admin", "finance");

  const donorType = getTextValue(formData, "donorType");
  const displayName = getTextValue(formData, "displayName");
  const contactPersonName = getTextValue(formData, "contactPersonName");
  const phone = getTextValue(formData, "phone");
  const email = getTextValue(formData, "email");
  const streetAddress = getTextValue(formData, "streetAddress");
  const postalCode = getTextValue(formData, "postalCode");
  const city = getTextValue(formData, "city");
  const note = getTextValue(formData, "note");

  if (!["person", "organization"].includes(donorType) || !displayName) {
    redirectToNewDonorForm(
      "Lütfen bağışçı türünü ve görünen adı doğru girin."
    );
  }

  const { data: donor, error } = await supabaseAdmin
    .from("donors")
    .insert({
      donor_type: donorType,
      display_name: displayName,
      contact_person_name: contactPersonName || null,
      phone: phone || null,
      email: email || null,
      street_address: streetAddress || null,
      postal_code: postalCode || null,
      city: city || null,
      is_active: true,
      note: note || null,
      created_by_user_id: currentUser.id,
    })
    .select("id")
    .single();

  if (error || !donor) {
    console.error("[Bağışçı oluşturma hatası]", error);

    redirectToNewDonorForm("Bağışçı kaydedilemedi.");
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "donor_created",
    entityType: "donor",
    entityId: donor.id,
    summary: `Yeni bağışçı kaydedildi: ${displayName}.`,
    metadata: {
      donor_type: donorType,
      display_name: displayName,
      contact_person_name: contactPersonName || null,
    },
  });

  revalidatePath("/bagiscilar");
  revalidatePath("/islem-gecmisi");

  redirect("/bagiscilar?success=donor-created");
}
export async function deleteDonor(formData: FormData) {
  const currentUser = await requireAnyRole("admin", "finance");

  const donorId = getTextValue(formData, "donorId");
  const deletionReason = getTextValue(formData, "deletionReason");

  if (!donorId || !deletionReason) {
    redirect(
      `/bagiscilar/${donorId}/sil?error=${encodeURIComponent(
        "Silme nedeni zorunludur."
      )}`
    );
  }

  const { data: donor, error: donorError } = await supabaseAdmin
    .from("donors")
    .select("id, is_active")
    .eq("id", donorId)
    .is("deleted_at", null)
    .maybeSingle();

  if (donorError || !donor) {
    console.error("[Silinecek bağışçı alınamadı]", donorError);

    redirect("/bagiscilar?error=donor-not-found");
  }

  const { count: paymentCount, error: paymentCountError } = await supabaseAdmin
    .from("payments")
    .select("id", { count: "exact", head: true })
    .eq("donor_id", donorId);

  if (paymentCountError) {
    console.error(
      "[Bağışçı ödeme bağlantısı kontrol edilemedi]",
      paymentCountError
    );

    redirect(
      `/bagiscilar/${donorId}/sil?error=${encodeURIComponent(
        "Bağışçının ödeme bağlantıları kontrol edilemedi."
      )}`
    );
  }

  const hasPayments = (paymentCount ?? 0) > 0;

  if (hasPayments) {
    const { error: updateError } = await supabaseAdmin
      .from("donors")
      .update({
        donor_type: "person",
        display_name: "Silinmiş Bağışçı",
        contact_person_name: null,
        phone: null,
        email: null,
        street_address: null,
        postal_code: null,
        city: null,
        is_active: false,
        note: null,
        deleted_at: new Date().toISOString(),
        deletion_reason: deletionReason,
        deleted_by_user_id: currentUser.id,
        personal_data_erased: true,
      })
      .eq("id", donorId);

    if (updateError) {
      console.error("[Bağışçı anonimleştirilemedi]", updateError);

      redirect(
        `/bagiscilar/${donorId}/sil?error=${encodeURIComponent(
          "Bağışçı kaydı silinemedi."
        )}`
      );
    }

    await createAuditLog({
      actorUserId: currentUser.id,
      action: "donor_deleted",
      entityType: "donor",
      entityId: donorId,
      summary:
        "Bağışçı kaydı ödeme geçmişi nedeniyle anonimleştirilerek silindi.",
      metadata: {
        deletion_mode: "anonymized",
        had_payments: true,
        deletion_reason: deletionReason,
      },
    });
  } else {
    const { error: deleteError } = await supabaseAdmin
      .from("donors")
      .delete()
      .eq("id", donorId);

    if (deleteError) {
      console.error("[Bağışçı kaydı silinemedi]", deleteError);

      redirect(
        `/bagiscilar/${donorId}/sil?error=${encodeURIComponent(
          "Bağışçı kaydı silinemedi."
        )}`
      );
    }

    await createAuditLog({
      actorUserId: currentUser.id,
      action: "donor_deleted",
      entityType: "donor",
      entityId: donorId,
      summary: "Bağışçı kaydı tamamen silindi.",
      metadata: {
        deletion_mode: "hard_delete",
        had_payments: false,
        deletion_reason: deletionReason,
      },
    });
  }

  revalidatePath("/bagiscilar");
  revalidatePath("/islem-gecmisi");

  redirect("/bagiscilar?success=donor-deleted");
}