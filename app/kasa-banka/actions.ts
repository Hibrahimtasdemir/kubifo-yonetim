"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { supabaseAdmin } from "@/lib/supabase/admin";

type FinanceAccount = {
  id: string;
  code: "cash" | "manual_bank";
  name: string;
};

function getTextValue(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  return typeof value === "string" ? value.trim() : "";
}

function redirectToCashBankPage(message: string): never {
  redirect(`/kasa-banka?error=${encodeURIComponent(message)}`);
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

function parseMoney(value: string) {
  const rawValue = value.trim();

  if (!rawValue) {
    return null;
  }

  const normalizedValue = rawValue.includes(",")
    ? rawValue.replace(/\./g, "").replace(",", ".")
    : rawValue;

  if (!/^-?\d+(\.\d{1,2})?$/.test(normalizedValue)) {
    return null;
  }

  const amount = Number(normalizedValue);

  if (!Number.isFinite(amount)) {
    return null;
  }

  return Math.round(amount * 100) / 100;
}

function formatEuro(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(Math.round(amount * 100) / 100);
}

export async function saveOpeningBalance(formData: FormData) {
  const currentUser = await requireAnyRole("admin", "finance");

  const accountId = getTextValue(formData, "accountId");
  const balanceDate = getTextValue(formData, "balanceDate");
  const amountText = getTextValue(formData, "amount");
  const note = getTextValue(formData, "note");

  const amount = parseMoney(amountText);

  if (
    !accountId ||
    !balanceDate ||
    !isValidDate(balanceDate) ||
    amount === null
  ) {
    redirectToCashBankPage(
      "Lütfen başlangıç tarihi ve tutar alanlarını doğru doldurun."
    );
  }

  if (note.length > 500) {
    redirectToCashBankPage(
      "Başlangıç bakiyesi notu en fazla 500 karakter olabilir."
    );
  }

  const { data: accountData, error: accountError } = await supabaseAdmin
    .from("finance_accounts")
    .select("id, code, name")
    .eq("id", accountId)
    .eq("is_active", true)
    .maybeSingle();

  const account = accountData as FinanceAccount | null;

  if (accountError || !account) {
    console.error("[Finans hesabı alınamadı]", accountError);

    redirectToCashBankPage("Seçilen kasa veya banka hesabı bulunamadı.");
  }

  if (account.code === "cash" && amount < 0) {
    redirectToCashBankPage("Kasa başlangıç bakiyesi negatif olamaz.");
  }

  const { data: savedBalanceId, error: saveError } = await supabaseAdmin.rpc(
    "save_finance_opening_balance",
    {
      p_account_id: accountId,
      p_balance_date: balanceDate,
      p_amount: amount,
      p_note: note || null,
      p_actor_user_id: currentUser.id,
    }
  );

  if (
    saveError ||
    typeof savedBalanceId !== "string" ||
    !savedBalanceId
  ) {
    console.error("[Başlangıç bakiyesi kaydedilemedi]", {
      message: saveError?.message,
      code: saveError?.code,
      details: saveError?.details,
      hint: saveError?.hint,
      balanceSaved: Boolean(savedBalanceId),
    });

    redirectToCashBankPage(
      "Başlangıç bakiyesi kaydedilemedi. Lütfen tekrar deneyin."
    );
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "finance_opening_balance_saved",
    entityType: "finance_opening_balance",
    entityId: savedBalanceId,
    summary: `${account.name} başlangıç bakiyesi kaydedildi: ${formatEuro(
      amount
    )}.`,
    metadata: {
      account_id: account.id,
      account_code: account.code,
      account_name: account.name,
      balance_date: balanceDate,
      amount,
      has_note: Boolean(note),
    },
  });

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/kasa-banka");
  revalidatePath("/finans-raporlari");
  revalidatePath("/islem-gecmisi");

  redirect("/kasa-banka?success=opening-balance-saved");
}