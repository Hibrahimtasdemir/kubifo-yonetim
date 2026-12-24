"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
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

// Hesap adı veritabanında tek dilde tutulduğu için iki dilde de anlaşılır.
const DEFAULT_ACCOUNTS = {
  cash: { name: "Kasa / Kasse", sortOrder: 0 },
  manual_bank: { name: "Banka / Bank", sortOrder: 1 },
} as const;

/**
 * Eksik kasa veya banka hesabını açar. Hesap pasifse yeni kayıt oluşturmaz,
 * mevcut hesabı başlangıç bakiyesiyle birlikte yeniden etkinleştirir.
 */
export async function createFinanceAccount(formData: FormData) {
  const currentUser = await requireAnyRole("admin");
  const isGerman = (await getLocale()) === "de";
  const code = getTextValue(formData, "accountCode");

  if (code !== "cash" && code !== "manual_bank") {
    redirectToCashBankPage(
      isGerman ? "Ungültige Kontoart." : "Geçersiz hesap türü."
    );
  }

  const failureMessage = isGerman
    ? "Das Konto konnte nicht angelegt werden. Bitte versuche es erneut."
    : "Hesap oluşturulamadı. Lütfen tekrar dene.";
  const successUrl =
    code === "cash"
      ? "/kasa-banka?success=cash-account-created"
      : "/kasa-banka?success=bank-account-created";

  const { data: existingAccount, error: lookupError } = await supabaseAdmin
    .from("finance_accounts")
    .select("id, name, is_active")
    .eq("code", code)
    .maybeSingle();

  if (lookupError) {
    console.error("[Finans hesabı kontrol edilemedi]", lookupError);
    redirectToCashBankPage(failureMessage);
  }

  if (existingAccount?.is_active) {
    redirect(successUrl);
  }

  const { data: account, error: saveError } = existingAccount
    ? await supabaseAdmin
        .from("finance_accounts")
        .update({
          is_active: true,
          updated_at: new Date().toISOString(),
          updated_by_user_id: currentUser.id,
        })
        .eq("id", existingAccount.id)
        .select("id, name")
        .single()
    : await supabaseAdmin
        .from("finance_accounts")
        .insert({
          code,
          name: DEFAULT_ACCOUNTS[code].name,
          sort_order: DEFAULT_ACCOUNTS[code].sortOrder,
          updated_by_user_id: currentUser.id,
        })
        .select("id, name")
        .single();

  // Aynı anda iki kez basılırsa ikinci istek benzersiz koda takılır; hesap vardır.
  if (saveError?.code === "23505") {
    redirect(successUrl);
  }

  if (saveError || !account) {
    console.error("[Finans hesabı oluşturulamadı]", saveError);
    redirectToCashBankPage(failureMessage);
  }

  try {
    await createAuditLog({
      actorUserId: currentUser.id,
      action: existingAccount
        ? "finance_account_reactivated"
        : "finance_account_created",
      entityType: "finance_account",
      entityId: account.id,
      summary: existingAccount
        ? `${account.name} hesabı yeniden etkinleştirildi.`
        : `${account.name} hesabı oluşturuldu.`,
      metadata: {
        account_id: account.id,
        account_code: code,
        account_name: account.name,
      },
    });
  } catch (auditError) {
    console.error("[Finans hesabı audit kaydı oluşturulamadı]", auditError);
  }

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/kasa-banka");
  revalidatePath("/finans-raporlari");
  revalidatePath("/islem-gecmisi");

  redirect(successUrl);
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