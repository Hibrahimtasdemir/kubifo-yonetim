import Link from "next/link";
import { getLocale } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createFinanceAccount, saveOpeningBalance } from "./actions";
import PageHeader from "@/components/ui/PageHeader";
import ToastNotification from "@/components/ui/ToastNotification";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";
import SubmitButton from "@/components/ui/SubmitButton";
import { getAccountBalances } from "@/lib/finance/get-account-balances";

type AccountCode = "cash" | "manual_bank";

type FinanceAccount = {
  id: string;
  code: AccountCode;
  name: string;
  description: string | null;
  sort_order: number;
};

type OpeningBalance = {
  id: string;
  account_id: string;
  balance_date: string;
  amount: number | string;
  note: string | null;
};

type AccountBalanceRow = {
  account: FinanceAccount;
  openingBalance: OpeningBalance | null;
  openingAmount: number;
  totalIncome: number;
  totalExpense: number;
  monthlyIncome: number;
  monthlyExpense: number;
  monthlyNet: number;
  currentBalance: number | null;
};

type CashBankPageProps = {
  searchParams: Promise<{
    month?: string;
    success?: string;
    error?: string;
  }>;
};

const secondaryActionClass =
  "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-3 text-center text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50";

const controlClass =
  "min-h-12 w-full rounded-xl border border-slate-300 bg-white/95 px-4 py-3 text-slate-950 shadow-sm outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10";

function getBerlinDateParts() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  return {
    year:
      parts.find((part) => part.type === "year")?.value ??
      String(now.getFullYear()),
    month:
      parts.find((part) => part.type === "month")?.value ??
      String(now.getMonth() + 1).padStart(2, "0"),
    day:
      parts.find((part) => part.type === "day")?.value ??
      String(now.getDate()).padStart(2, "0"),
  };
}

function getTodayInBerlin() {
  const { year, month, day } = getBerlinDateParts();
  return `${year}-${month}-${day}`;
}

function getCurrentMonth() {
  const { year, month } = getBerlinDateParts();
  return `${year}-${month}`;
}

function isValidMonth(value: string | undefined): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
  );
}

function getMonthBounds(monthValue: string) {
  const [yearText, monthText] = monthValue.split("-");
  const year = Number(yearText);
  const month = Number(monthText);

  const firstDay = new Date(Date.UTC(year, month - 1, 1));
  const lastDay = new Date(Date.UTC(year, month, 0));

  return {
    monthStart: firstDay.toISOString().slice(0, 10),
    monthEnd: lastDay.toISOString().slice(0, 10),
  };
}

function formatMonth(monthValue: string, locale: string) {
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    month: "long",
    year: "numeric",
  }).format(new Date(`${monthValue}-01T12:00:00`));
}

function formatDate(
  value: string | null,
  locale: string,
  isGerman: boolean
) {
  if (!value) {
    return isGerman ? "Nicht definiert" : "Tanımlanmadı";
  }

  const date = new Date(`${value.slice(0, 10)}T12:00:00`);

  if (Number.isNaN(date.getTime())) {
    return isGerman ? "Nicht definiert" : "Tanımlanmadı";
  }

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    dateStyle: "medium",
  }).format(date);
}

function toNumber(value: number | string | null | undefined) {
  const numberValue = Number(value ?? 0);
  return Number.isFinite(numberValue) ? numberValue : 0;
}

function toCents(value: number | string | null | undefined) {
  return Math.round(toNumber(value) * 100);
}

function fromCents(value: number) {
  return value / 100;
}

function formatEuro(amount: number | string) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(fromCents(toCents(amount)));
}

function formatBalance(
  amount: number | null | undefined,
  isGerman: boolean
) {
  if (amount == null) {
    return isGerman ? "Nicht definiert" : "Tanımlanmadı";
  }

  return formatEuro(amount);
}

function notCalculableLabel(isGerman: boolean) {
  return isGerman ? "Nicht berechenbar" : "Hesaplanamıyor";
}

/**
 * Hareketler ancak başlangıç bakiyesinden sonra sayıldığı için, başlangıç
 * tanımlı değilse 0 € yerine hesaplanamadığı açıkça yazılır.
 */
function formatMovement(
  amount: number,
  isCalculable: boolean,
  isGerman: boolean,
  sign = ""
) {
  return isCalculable
    ? `${sign}${formatEuro(amount)}`
    : notCalculableLabel(isGerman);
}

function accountMovementLabel(code: AccountCode, isGerman: boolean) {
  return code === "cash"
    ? isGerman
      ? "Barbewegungen"
      : "Elden hareketler"
    : isGerman
      ? "Manuelle Bankbewegungen"
      : "Manuel banka hareketleri";
}

function accountTone(code: AccountCode) {
  return code === "cash" ? ("success" as const) : ("info" as const);
}

function accountAccentClasses(code: AccountCode) {
  if (code === "cash") {
    return {
      eyebrow: "text-emerald-700",
      icon: "border border-emerald-300 bg-emerald-100 text-emerald-700",
      soft: "border-emerald-300 bg-emerald-50",
      bar: "bg-emerald-500",
    };
  }

  return {
    eyebrow: "text-[#264253]",
    icon: "border border-[#264253]/30 bg-[#edf4f7] text-[#264253]",
    soft: "border-[#264253]/25 bg-[#edf4f7]",
    bar: "bg-[#264253]",
  };
}

function percentageOfTotal(amount: number, total: number) {
  if (total <= 0 || amount <= 0) {
    return 0;
  }

  return Math.min((amount / total) * 100, 100);
}

export default async function CashBankPage({
  searchParams,
}: CashBankPageProps) {
  const currentUser = await requireAnyRole("admin", "finance");
  const isAdmin = currentUser.roles.includes("admin");

  const locale = await getLocale();
  const isGerman = locale === "de";
  const { month, success, error: formError } = await searchParams;

  const selectedMonth = isValidMonth(month) ? month : getCurrentMonth();
  const { monthStart, monthEnd } = getMonthBounds(selectedMonth);
const today = getTodayInBerlin();

// FIN-01B.4A — Ortak PostgreSQL bakiye hesaplama katmanı.
// Bu aşamada eski ekran hesaplamaları henüz değiştirilmez.
const rpcAccountBalances = await getAccountBalances({
  asOfDate: today,
  monthStart,
  monthEnd,
});

if (
  rpcAccountBalances.some(
    (account) =>
      account.account_code !== "cash" &&
      account.account_code !== "manual_bank"
  )
) {
  throw new Error(
    "FIN-01: Unexpected finance account code"
  );
}

  const [accountsResponse, openingBalancesResponse] = await Promise.all([
    supabaseAdmin
      .from("finance_accounts")
      .select("id, code, name, description, sort_order")
      .eq("is_active", true)
      .order("sort_order")
      .order("name"),
    supabaseAdmin
      .from("finance_opening_balances")
      .select("id, account_id, balance_date, amount, note"),
  ]);

  const databaseError =
    accountsResponse.error || openingBalancesResponse.error;

  if (databaseError) {
    console.error("[FIN-01: Finance metadata error]", databaseError);
    throw new Error("FIN-01: Finance account metadata could not be loaded");
  }

  const accounts = (accountsResponse.data ?? []) as FinanceAccount[];
  const openingBalances =
    (openingBalancesResponse.data ?? []) as OpeningBalance[];

  const openingByAccountId = new Map(
    openingBalances.map((opening) => [opening.account_id, opening])
  );

  const rpcByAccountId = new Map(
    rpcAccountBalances.map((balance) => [
      balance.account_id,
      balance,
    ])
  );

  if (
    rpcByAccountId.size !== rpcAccountBalances.length ||
    rpcByAccountId.size !== accounts.length
  ) {
    throw new Error("FIN-01: Finance account count mismatch");
  }

  const accountRows: AccountBalanceRow[] = accounts.map((account) => {
    const balance = rpcByAccountId.get(account.id);

    if (!balance || balance.account_code !== account.code) {
      throw new Error("FIN-01: Finance account balance mismatch");
    }

    const openingBalance = openingByAccountId.get(account.id) ?? null;

    const openingAmount = toNumber(balance.opening_amount);
    const totalIncome = toNumber(balance.total_income);
    const totalExpense = toNumber(balance.total_expense);
    const monthlyIncome = toNumber(balance.monthly_income);
    const monthlyExpense = toNumber(balance.monthly_expense);

    const monthlyNet = fromCents(
      toCents(monthlyIncome) - toCents(monthlyExpense)
    );

    const currentBalance =
      balance.current_balance === null
        ? null
        : toNumber(balance.current_balance);

    return {
      account,
      openingBalance,
      openingAmount,
      totalIncome,
      totalExpense,
      monthlyIncome,
      monthlyExpense,
      monthlyNet,
      currentBalance,
    };
  });

  const cashRow = accountRows.find((row) => row.account.code === "cash");
  const bankRow = accountRows.find(
    (row) => row.account.code === "manual_bank"
  );

  const isCashAccountMissing = !cashRow;
  const isBankAccountMissing = !bankRow;
  const missingAccountCount =
    Number(isCashAccountMissing) + Number(isBankAccountMissing);

  // Toplamlar iki hesabı birlikte kapsar; Dashboard da aynı kuralı kullanır.
  const totalRecordedBalance =
    missingAccountCount === 0 &&
    accountRows.every((row) => row.currentBalance !== null)
      ? fromCents(
          accountRows.reduce(
            (total, row) => total + toCents(row.currentBalance),
            0
          )
        )
      : null;

  const monthlyIncomeTotal = fromCents(
    accountRows.reduce(
      (total, row) => total + toCents(row.monthlyIncome),
      0
    )
  );

  const monthlyExpenseTotal = fromCents(
    accountRows.reduce(
      (total, row) => total + toCents(row.monthlyExpense),
      0
    )
  );

  const monthlyNetTotal = fromCents(
    toCents(monthlyIncomeTotal) - toCents(monthlyExpenseTotal)
  );
  const areMonthlyTotalsCalculable =
    missingAccountCount === 0 &&
    accountRows.every((row) => row.currentBalance !== null);

  const configuredAccountCount = accountRows.filter(
    (row) => row.openingBalance
  ).length;
  const negativeBalanceCount = accountRows.filter(
    (row) => row.currentBalance !== null && row.currentBalance < 0
  ).length;
  const missingOpeningBalanceCount =
    accountRows.length - configuredAccountCount;
const hasFinanceAccounts = accountRows.length > 0;

const accountMissingLabel = isGerman ? "Konto fehlt" : "Hesap yok";

const cashBalanceLabel = cashRow
  ? formatBalance(cashRow.currentBalance, isGerman)
  : accountMissingLabel;

const bankBalanceLabel = bankRow
  ? formatBalance(bankRow.currentBalance, isGerman)
  : accountMissingLabel;

const totalBalanceLabel =
  totalRecordedBalance === null
    ? notCalculableLabel(isGerman)
    : formatEuro(totalRecordedBalance);

  const summaryCards = [
    {
      title: isGerman ? "KASSENBESTAND" : "KASA BAKİYESİ",
      value: cashBalanceLabel,
      description: isGerman
        ? "Erfasster Bestand aus Bareinnahmen und Barausgaben"
        : "Elden gelir ve giderlere göre kayıtlı bakiye",
      tone:
  cashRow?.currentBalance == null
    ? "slate"
    : cashRow.currentBalance >= 0
      ? "emerald"
      : "red",
    },
    {
      title: isGerman ? "BANKSALDO" : "BANKA BAKİYESİ",
      value: bankBalanceLabel,
      description: isGerman
        ? "Erfasster Saldo aus manuellen Bankbewegungen"
        : "Manuel banka hareketlerine göre kayıtlı bakiye",
      tone:
  bankRow?.currentBalance == null
    ? "slate"
    : bankRow.currentBalance >= 0
      ? "brand"
      : "red",
    },
    {
      title: isGerman
        ? "GESAMTER ERFASSTER BESTAND"
        : "TOPLAM KAYITLI BAKİYE",
      value: totalBalanceLabel,
      description: isGerman
        ? "Summe aus Kassen- und Bankkonten"
        : "Kasa ve banka hesaplarının toplamı",
      tone:
  totalRecordedBalance === null
    ? "slate"
    : totalRecordedBalance >= 0
      ? "brand"
      : "red",
    },
    {
      title: isGerman
        ? "NETTOBEWEGUNG DES ZEITRAUMS"
        : "DÖNEM NET HAREKETİ",
      value: formatMovement(
        monthlyNetTotal,
        areMonthlyTotalsCalculable,
        isGerman
      ),
      description: `${formatMonth(selectedMonth, locale)} ${
        isGerman ? "Einnahmen − Ausgaben" : "gelir − gider"
      }`,
      tone: !areMonthlyTotalsCalculable
        ? "slate"
        : monthlyNetTotal >= 0
          ? "violet"
          : "amber",
    },
  ] as const;

  const maximumMonthlyMovement = Math.max(
    ...accountRows.flatMap((row) => [row.monthlyIncome, row.monthlyExpense]),
    0
  );

  return (
    <main className="min-h-screen bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1320px]">
        <PageHeader
          eyebrow={isGerman ? "FINANZVERWALTUNG" : "FİNANS YÖNETİMİ"}
          title={isGerman ? "Kasse und Bank" : "Kasa ve Banka"}
          description={
            isGerman
              ? "Kassen- und manuelle Banksalden anhand der in der Anwendung erfassten gültigen Einnahmen und Ausgaben verfolgen."
              : "Uygulamaya kaydedilen geçerli gelir ve gider hareketlerine göre kasa ile manuel banka bakiyelerini takip et."
          }
          actions={
            <>
              <Link
                href={`/finans-raporlari?month=${selectedMonth}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-5 py-3 text-center text-sm font-black text-white shadow-sm transition hover:-translate-y-0.5 hover:from-[#1d3542] hover:to-[#264253] motion-reduce:transform-none"
              >
                {isGerman ? "Finanzbericht" : "Finans Raporu"}
              </Link>

              <Link href="/odemeler" className={secondaryActionClass}>
                {isGerman ? "Zahlungen" : "Ödemeler"}
              </Link>

              <Link
                href={`/giderler?month=${selectedMonth}`}
                className={secondaryActionClass}
              >
                {isGerman ? "Ausgaben" : "Giderler"}
              </Link>
            </>
          }
        />

        {(success === "cash-account-created" ||
          success === "bank-account-created") && (
          <ToastNotification
            type="success"
            title={
              success === "cash-account-created"
                ? isGerman
                  ? "Kassenkonto ist jetzt aktiv."
                  : "Kasa hesabı artık aktif."
                : isGerman
                  ? "Bankkonto ist jetzt aktiv."
                  : "Banka hesabı artık aktif."
            }
            description={
              isGerman
                ? "Prüfe als Nächstes den Anfangsbestand in den Kontodetails."
                : "Şimdi hesap detaylarından başlangıç bakiyesini kontrol et."
            }
          />
        )}

        {success === "opening-balance-saved" && (
          <ToastNotification
            type="success"
            title={
              isGerman
                ? "Anfangsbestand wurde gespeichert."
                : "Başlangıç bakiyesi kaydedildi."
            }
            description={
              isGerman
                ? "Gültige Einnahmen und Ausgaben nach dem gewählten Datum werden automatisch berücksichtigt."
                : "Seçilen tarihten sonraki geçerli gelir ve giderler hesaba otomatik katılır."
            }
          />
        )}

        {formError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-800 shadow-sm"
          >
            <p className="font-black">
              {isGerman
                ? "Vorgang konnte nicht abgeschlossen werden."
                : "İşlem tamamlanamadı."}
            </p>
            <p className="mt-1 break-words text-sm leading-6">{formError}</p>
          </div>
        )}

        {databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-800 shadow-sm"
          >
            <p className="font-black">
              {isGerman
                ? "Kassen- und Bankdaten konnten nicht geladen werden."
                : "Kasa ve banka verileri alınamadı."}
            </p>
            <p className="mt-1 text-sm leading-6">
              {isGerman
                ? "Bitte prüfe die Fehlermeldung im Terminal."
                : "Terminaldeki hata mesajını kontrol et."}
            </p>
          </div>
        )}
{!hasFinanceAccounts && (
  <div
    role="status"
    className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900 shadow-sm"
  >
    <p className="font-black">
      {isGerman
        ? "Keine Finanzkonten eingerichtet"
        : "Finans hesapları henüz oluşturulmadı"}
    </p>
    <p className="mt-1 text-sm leading-6">
      {isGerman
        ? "Bitte richte zunächst ein Kassen- oder Bankkonto ein. Ohne Finanzkonten können keine Kontosalden berechnet werden."
        : "Kasa veya banka hesabı tanımlanmadığı için hesap bakiyeleri hesaplanamıyor. Kayıtlı gelir ve giderleriniz silinmedi."}
    </p>
    <div className="flex flex-wrap gap-x-3">
      {isAdmin && (
        <form action={createFinanceAccount} className="mt-3">
          <input type="hidden" name="accountCode" value="cash" />
          <SubmitButton
            pendingText={isGerman ? "Wird angelegt..." : "Oluşturuluyor..."}
          >
            {isGerman ? "Kassenkonto anlegen" : "Kasa hesabı oluştur"}
          </SubmitButton>
        </form>
      )}
      {isAdmin && (
        <form action={createFinanceAccount} className="mt-3">
          <input type="hidden" name="accountCode" value="manual_bank" />
          <SubmitButton
            pendingText={isGerman ? "Wird angelegt..." : "Oluşturuluyor..."}
          >
            {isGerman ? "Bankkonto anlegen" : "Banka hesabı oluştur"}
          </SubmitButton>
        </form>
      )}
    </div>
  </div>
)}
        {((hasFinanceAccounts && missingAccountCount > 0) ||
          missingOpeningBalanceCount > 0 ||
          negativeBalanceCount > 0) && (
          <div className="mb-6 grid gap-3 md:grid-cols-2">
            {hasFinanceAccounts && isCashAccountMissing && (
              <div
                role="status"
                className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900 shadow-sm"
              >
                <p className="font-black">
                  {isGerman ? "Kassenkonto fehlt" : "Kasa hesabı eksik"}
                </p>
                <p className="mt-1 text-sm leading-6">
                  {isGerman
                    ? "Bareinnahmen und Barausgaben sind auf dieser Seite nicht enthalten. Die Einträge sind nicht gelöscht; du findest sie unter Zahlungen und Ausgaben."
                    : "Elden gelir ve giderler bu sayfaya dâhil değil. Kayıtlar silinmedi; Ödemeler ve Giderler sayfalarında görünür."}
                </p>
                {!isAdmin && (
                  <p className="mt-1 text-sm leading-6">
                    {isGerman
                      ? "Eine Person mit Administratorrolle kann das Konto hier anlegen."
                      : "Hesabı yönetici rolündeki bir kişi bu sayfadan oluşturabilir."}
                  </p>
                )}
                {isAdmin && (
                  <form action={createFinanceAccount} className="mt-3">
                    <input type="hidden" name="accountCode" value="cash" />
                    <SubmitButton
                      pendingText={isGerman ? "Wird angelegt..." : "Oluşturuluyor..."}
                    >
                      {isGerman ? "Kassenkonto anlegen" : "Kasa hesabı oluştur"}
                    </SubmitButton>
                  </form>
                )}
              </div>
            )}

            {hasFinanceAccounts && isBankAccountMissing && (
              <div
                role="status"
                className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900 shadow-sm"
              >
                <p className="font-black">
                  {isGerman ? "Bankkonto fehlt" : "Banka hesabı eksik"}
                </p>
                <p className="mt-1 text-sm leading-6">
                  {isGerman
                    ? "Manuelle Bankbewegungen sind auf dieser Seite nicht enthalten. Die Einträge sind nicht gelöscht; du findest sie unter Zahlungen und Ausgaben."
                    : "Manuel banka hareketleri bu sayfaya dâhil değil. Kayıtlar silinmedi; Ödemeler ve Giderler sayfalarında görünür."}
                </p>
                {!isAdmin && (
                  <p className="mt-1 text-sm leading-6">
                    {isGerman
                      ? "Eine Person mit Administratorrolle kann das Konto hier anlegen."
                      : "Hesabı yönetici rolündeki bir kişi bu sayfadan oluşturabilir."}
                  </p>
                )}
                {isAdmin && (
                  <form action={createFinanceAccount} className="mt-3">
                    <input type="hidden" name="accountCode" value="manual_bank" />
                    <SubmitButton
                      pendingText={isGerman ? "Wird angelegt..." : "Oluşturuluyor..."}
                    >
                      {isGerman ? "Bankkonto anlegen" : "Banka hesabı oluştur"}
                    </SubmitButton>
                  </form>
                )}
              </div>
            )}

            {missingOpeningBalanceCount > 0 && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900 shadow-sm">
                <p className="font-black">
                  {isGerman ? "Anfangsbestand fehlt" : "Başlangıç bakiyesi eksik"}
                </p>
                <p className="mt-1 text-sm leading-6">
                  {isGerman
                    ? `Konten ohne Anfangsbestand: ${missingOpeningBalanceCount}. Bis dahin können Saldo und Bewegungen nicht berechnet werden. Du kannst ihn unten in den Kontodetails eintragen.`
                    : `${missingOpeningBalanceCount} hesap için başlangıç bakiyesi tanımlanmadı. Tanımlanana kadar bakiye ve hareketler hesaplanamaz. Aşağıdaki hesap detaylarından girebilirsin.`}
                </p>
              </div>
            )}

            {negativeBalanceCount > 0 && (
              <div className="rounded-2xl border border-red-300 bg-red-50 p-4 text-red-800 shadow-sm">
                <p className="font-black">
                  {isGerman
                    ? "Warnung: negativer Saldo"
                    : "Negatif bakiye uyarısı"}
                </p>
                <p className="mt-1 text-sm leading-6">
                  {negativeBalanceCount}{" "}
                  {isGerman
                    ? "Konten weisen einen negativen erfassten Saldo auf."
                    : "hesabın kayıtlı bakiyesi negatif görünüyor."}
                </p>
              </div>
            )}
          </div>
        )}

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map((card) => (
            <StatCard
              key={card.title}
              title={card.title}
              value={card.value}
              description={card.description}
              tone={card.tone}
            />
          ))}
        </section>

        <SectionCard
          className="mb-6"
          eyebrow={isGerman ? "ZEITRAUMAUSWAHL" : "DÖNEM SEÇİMİ"}
          title={
            isGerman
              ? "Monatliche Bewegungsübersicht"
              : "Aylık hareket görünümü"
          }
          description={
            isGerman
              ? "Der ausgewählte Monat ändert nur die Einnahmen-, Ausgaben- und Nettobewegungsübersicht des Zeitraums. Der aktuelle Saldo wird vom Anfangsdatum bis heute berechnet."
              : "Seçilen ay yalnızca dönem gelir, gider ve net hareket özetlerini değiştirir. Güncel bakiye başlangıç tarihinden bugüne hesaplanır."
          }
          actions={
            <StatusPill tone="info">
              {formatMonth(selectedMonth, locale)}
            </StatusPill>
          }
        >
          <form
            method="get"
            className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="min-w-0 flex-1">
              <label
                htmlFor="month"
                className="mb-2 block text-sm font-black text-slate-700"
              >
                {isGerman ? "Bewegungszeitraum" : "Hareket dönemi"}
              </label>
              <input
                id="month"
                name="month"
                type="month"
                defaultValue={selectedMonth}
                className={controlClass}
              />
            </div>

            <button
              type="submit"
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-6 py-3 text-sm font-black text-white shadow-sm transition hover:-translate-y-0.5 hover:from-[#1d3542] hover:to-[#264253] motion-reduce:transform-none"
            >
              {isGerman ? "Zeitraum anzeigen" : "Dönemi Göster"}
            </button>
          </form>
        </SectionCard>

        <SectionCard
          className="mb-6"
          eyebrow={isGerman ? "ZEITRAUMBEWEGUNGEN" : "DÖNEM HAREKETLERİ"}
          title={`${formatMonth(selectedMonth, locale)} ${
            isGerman ? "Kontenübersicht" : "Hesap Dağılımı"
          }`}
          description={
            isGerman
              ? "Einnahmen, Ausgaben und Nettobewegungen der Kassen- und Bankkonten im ausgewählten Zeitraum vergleichen."
              : "Kasa ve banka hesaplarının seçilen dönemdeki gelir, gider ve net hareketlerini karşılaştır."
          }
          actions={
            <>
              <StatusPill tone="success">
                {isGerman ? "Einnahmen" : "Gelir"}:{" "}
                {formatMovement(
                  monthlyIncomeTotal,
                  areMonthlyTotalsCalculable,
                  isGerman
                )}
              </StatusPill>
              <StatusPill tone="danger">
                {isGerman ? "Ausgaben" : "Gider"}:{" "}
                {formatMovement(
                  monthlyExpenseTotal,
                  areMonthlyTotalsCalculable,
                  isGerman
                )}
              </StatusPill>
              <StatusPill
                tone={
                  areMonthlyTotalsCalculable && monthlyNetTotal >= 0
                    ? "violet"
                    : "warning"
                }
              >
                {isGerman ? "Netto" : "Net"}:{" "}
                {formatMovement(
                  monthlyNetTotal,
                  areMonthlyTotalsCalculable,
                  isGerman
                )}
              </StatusPill>
            </>
          }
        >
          {accountRows.length > 0 ? (
            <div className="grid min-w-0 gap-4 lg:grid-cols-2 lg:items-start">
              {accountRows.map((row) => {
                const accent = accountAccentClasses(row.account.code);
                const isCalculable = row.currentBalance !== null;
                const incomeWidth = percentageOfTotal(
                  row.monthlyIncome,
                  maximumMonthlyMovement
                );
                const expenseWidth = percentageOfTotal(
                  row.monthlyExpense,
                  maximumMonthlyMovement
                );

                return (
                  <article
                    key={row.account.id}
                    className="min-w-0 self-start rounded-2xl border border-slate-300 bg-white p-4 shadow-sm sm:p-5"
                  >
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p
                          className={`break-words text-xs font-black tracking-[0.14em] ${accent.eyebrow}`}
                        >
                          {accountMovementLabel(
                            row.account.code,
                            isGerman
                          ).toLocaleUpperCase(isGerman ? "de-DE" : "tr-TR")}
                        </p>
                        <h3 className="mt-2 break-words text-xl font-black text-slate-950">
                          {row.account.name}
                        </h3>
                      </div>

                      {isCalculable && (
                        <StatusPill
                          tone={
                            row.monthlyNet >= 0
                              ? accountTone(row.account.code)
                              : "warning"
                          }
                          className="shrink-0"
                        >
                          {isGerman ? "Netto" : "Net"}:{" "}
                          {formatMovement(row.monthlyNet, isCalculable, isGerman)}
                        </StatusPill>
                      )}
                    </div>

                    <div className="mt-5 space-y-4">
                      <div>
                        <div className="flex min-w-0 items-center justify-between gap-3 text-sm">
                          <span className="font-semibold text-slate-600">
                            {isGerman ? "Einnahmen" : "Gelir"}
                          </span>
                          <span className="break-words text-right font-black tabular-nums text-emerald-700">
                            {formatMovement(row.monthlyIncome, isCalculable, isGerman, "+ ")}
                          </span>
                        </div>
                        {isCalculable && (
                          <div
                            className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100"
                            role="progressbar"
                            aria-label={`${row.account.name} ${
                              isGerman ? "Zeitraumeinnahmen" : "dönem geliri"
                            }`}
                            aria-valuemin={0}
                            aria-valuemax={maximumMonthlyMovement}
                            aria-valuenow={row.monthlyIncome}
                          >
                            <div
                              className={`h-full rounded-full ${accent.bar}`}
                              style={{ width: `${incomeWidth}%` }}
                            />
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="flex min-w-0 items-center justify-between gap-3 text-sm">
                          <span className="font-semibold text-slate-600">
                            {isGerman ? "Ausgaben" : "Gider"}
                          </span>
                          <span className="break-words text-right font-black tabular-nums text-red-700">
                            {formatMovement(row.monthlyExpense, isCalculable, isGerman, "− ")}
                          </span>
                        </div>
                        {isCalculable && (
                          <div
                            className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100"
                            role="progressbar"
                            aria-label={`${row.account.name} ${
                              isGerman ? "Zeitraumausgaben" : "dönem gideri"
                            }`}
                            aria-valuemin={0}
                            aria-valuemax={maximumMonthlyMovement}
                            aria-valuenow={row.monthlyExpense}
                          >
                            <div
                              className="h-full rounded-full bg-red-500"
                              style={{ width: `${expenseWidth}%` }}
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    {row.openingBalance &&
                      row.openingBalance.balance_date >= monthStart && (
                        <p className="mt-4 text-xs leading-5 text-slate-500">
                          {isGerman
                            ? `Enthält nur Bewegungen nach dem Anfangsdatum (${formatDate(row.openingBalance.balance_date, locale, isGerman)}).`
                            : `Yalnızca başlangıç tarihinden (${formatDate(row.openingBalance.balance_date, locale, isGerman)}) sonraki hareketler dâhildir.`}
                        </p>
                      )}

                    <div className="mt-5 flex min-w-0 flex-col gap-3 rounded-xl border border-slate-300 bg-slate-50 p-4 sm:flex-row sm:items-end sm:justify-between">
                      <div className="min-w-0">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          {isGerman
                            ? "Aktueller erfasster Saldo"
                            : "Güncel kayıtlı bakiye"}
                        </p>
                        <p
                          className={`mt-2 break-words text-2xl font-black tabular-nums ${
                            row.currentBalance === null ? "text-amber-700" : row.currentBalance >= 0
                              ? "text-slate-950"
                              : "text-red-700"
                          }`}
                        >
                          {formatBalance(row.currentBalance, isGerman)}
                        </p>
                      </div>

                      <StatusPill
                        tone={row.currentBalance === null ? "warning" : row.currentBalance >= 0 ? "success" : "danger"}
                      >
                        {row.currentBalance === null ? (isGerman ? "Nicht definiert" : "Tanımlanmadı") : row.currentBalance >= 0
                          ? isGerman
                            ? "Positiver Saldo"
                            : "Pozitif bakiye"
                          : isGerman
                            ? "Negativer Saldo"
                            : "Negatif bakiye"}
                      </StatusPill>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title={
                isGerman ? "Kein Finanzkonto gefunden" : "Finans hesabı bulunamadı"
              }
              description={
                isGerman
                  ? "Da kein aktives Kassen- oder Bankkonto vorhanden ist, können die Zeitraumbewegungen nicht angezeigt werden."
                  : "Aktif kasa veya banka hesabı bulunmadığı için dönem hareketleri gösterilemiyor."
              }
            />
          )}
        </SectionCard>

        <SectionCard
          eyebrow={isGerman ? "KONTODETAILS" : "HESAP DETAYLARI"}
          title={isGerman ? "Kassen- und Bankkonten" : "Kasa ve Banka Hesapları"}
          description={
            isGerman
              ? "Der Anfangsbestand gilt als Tagesendbestand des gewählten Datums. Das System berücksichtigt nur gültige Bewegungen nach diesem Datum."
              : "Başlangıç bakiyesi seçilen tarihin gün sonu bakiyesi kabul edilir. Sistem yalnızca bu tarihten sonraki geçerli hareketleri bakiyeye ekler."
          }
          actions={
            <>
              <StatusPill
                tone={
                  configuredAccountCount === accountRows.length &&
                  accountRows.length > 0
                    ? "success"
                    : "warning"
                }
              >
                {isGerman ? "Anfangsbestand" : "Başlangıç bakiyesi"}:{" "}
                {configuredAccountCount}/{accountRows.length}
              </StatusPill>

              {negativeBalanceCount > 0 && (
                <StatusPill tone="danger">
                  {isGerman ? "Negative Konten" : "Negatif hesap"}:{" "}
                  {negativeBalanceCount}
                </StatusPill>
              )}
            </>
          }
        >
          {accountRows.length > 0 ? (
            <div className="grid min-w-0 gap-5 xl:grid-cols-2 xl:items-start">
              {accountRows.map((row) => {
                const accent = accountAccentClasses(row.account.code);
                const isCalculable = row.currentBalance !== null;

                return (
                  <article
                    key={row.account.id}
                    className="min-w-0 self-start overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm"
                  >
                    <div className={`border-b p-4 sm:p-5 ${accent.soft}`}>
                      <div className="flex min-w-0 items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p
                            className={`break-words text-xs font-black tracking-[0.14em] ${accent.eyebrow}`}
                          >
                            {accountMovementLabel(
                              row.account.code,
                              isGerman
                            ).toLocaleUpperCase(isGerman ? "de-DE" : "tr-TR")}
                          </p>
                          <h3 className="mt-2 break-words text-xl font-black text-slate-950 sm:text-2xl">
                            {row.account.name}
                          </h3>
                          {row.account.description && (
                            <p className="mt-2 break-words text-sm leading-6 text-slate-600">
                              {row.account.description}
                            </p>
                          )}
                        </div>

                        <span
                          aria-hidden="true"
                          className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-lg font-black shadow-sm ${accent.icon}`}
                        >
                          €
                        </span>
                      </div>

                      <div className="mt-5 flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                        <div className="min-w-0">
                          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            {isGerman
                              ? "Aktueller erfasster Saldo"
                              : "Güncel kayıtlı bakiye"}
                          </p>
                          <p
                            className={`mt-2 break-words text-3xl font-black tabular-nums ${
                              row.currentBalance === null ? "text-amber-700" : row.currentBalance >= 0
                                ? "text-slate-950"
                                : "text-red-700"
                            }`}
                          >
                            {formatBalance(row.currentBalance, isGerman)}
                          </p>
                        </div>

                        <StatusPill
                          tone={row.openingBalance ? "success" : "warning"}
                        >
                          {row.openingBalance
                            ? `${isGerman ? "Anfang" : "Başlangıç"}: ${formatDate(
                                row.openingBalance.balance_date,
                                locale,
                                isGerman
                              )}`
                            : isGerman
                              ? "Anfangsbestand nicht definiert"
                              : "Başlangıç tanımsız"}
                        </StatusPill>
                      </div>
                    </div>

                    <div className="p-4 sm:p-5">
                      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                        <div className="min-w-0 rounded-xl border border-slate-300 bg-slate-50 p-4">
                          <p className="text-xs font-black tracking-wider text-slate-500">
                            {isGerman ? "ANFANGSBESTAND" : "BAŞLANGIÇ BAKİYESİ"}
                          </p>
                          <p className="mt-2 break-words text-xl font-black tabular-nums text-slate-900">
                            {row.openingBalance
                              ? formatEuro(row.openingAmount)
                              : formatBalance(null, isGerman)}
                          </p>
                          {row.openingBalance && (
                            <p className="mt-2 text-xs text-slate-500">
                              {formatDate(
                                row.openingBalance.balance_date,
                                locale,
                                isGerman
                              )}
                            </p>
                          )}
                        </div>

                        <div className="min-w-0 rounded-xl border border-[#264253]/25 bg-[#edf4f7] p-4">
                          <p className="text-xs font-black tracking-wider text-[#264253]">
                            {isGerman
                              ? "GESAMTE NETTOBEWEGUNG"
                              : "TOPLAM NET HAREKET"}
                          </p>
                          <p
                            className={`mt-2 break-words text-xl font-black tabular-nums ${
                              row.totalIncome - row.totalExpense >= 0
                                ? "text-[#264253]"
                                : "text-red-700"
                            }`}
                          >
                            {formatMovement(
                              row.totalIncome - row.totalExpense,
                              isCalculable,
                              isGerman
                            )}
                          </p>
                          <p className="mt-2 text-xs text-[#264253]">
                            {isGerman
                              ? "Seit dem Anfangsdatum bis heute"
                              : "Başlangıç tarihinden bugüne"}
                          </p>
                        </div>

                        <div className="min-w-0 rounded-xl border border-emerald-300 bg-emerald-50 p-4">
                          <p className="text-xs font-black tracking-wider text-emerald-700">
                            {isGerman
                              ? "NACHFOLGENDE EINNAHMEN"
                              : "SONRAKİ GELİRLER"}
                          </p>
                          <p className="mt-2 break-words text-xl font-black tabular-nums text-emerald-800">
                            {formatMovement(row.totalIncome, isCalculable, isGerman, "+ ")}
                          </p>
                        </div>

                        <div className="min-w-0 rounded-xl border border-red-300 bg-red-50 p-4">
                          <p className="text-xs font-black tracking-wider text-red-700">
                            {isGerman
                              ? "NACHFOLGENDE AUSGABEN"
                              : "SONRAKİ GİDERLER"}
                          </p>
                          <p className="mt-2 break-words text-xl font-black tabular-nums text-red-800">
                            {formatMovement(row.totalExpense, isCalculable, isGerman, "− ")}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 min-w-0 rounded-xl border border-slate-300 bg-white p-4">
                        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          <p className="break-words text-xs font-black tracking-[0.14em] text-[#264253]">
                            {formatMonth(selectedMonth, locale).toLocaleUpperCase(isGerman ? "de-DE" : "tr-TR")}{" "}
                            {isGerman ? "ZEITRAUM" : "DÖNEMİ"}
                          </p>
                          <StatusPill
                            tone={
                              isCalculable && row.monthlyNet >= 0
                                ? "violet"
                                : "warning"
                            }
                          >
                            {isGerman ? "Netto" : "Net"}:{" "}
                        {formatMovement(row.monthlyNet, isCalculable, isGerman)}
                          </StatusPill>
                        </div>

                        <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-3">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-500">
                              {isGerman ? "Einnahmen" : "Gelir"}
                            </p>
                            <p className="mt-1 break-words text-lg font-black tabular-nums text-emerald-700">
                              {formatMovement(row.monthlyIncome, isCalculable, isGerman, "+ ")}
                            </p>
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-500">
                              {isGerman ? "Ausgaben" : "Gider"}
                            </p>
                            <p className="mt-1 break-words text-lg font-black tabular-nums text-red-700">
                              {formatMovement(row.monthlyExpense, isCalculable, isGerman, "− ")}
                            </p>
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-500">
                              {isGerman ? "Nettobewegung" : "Net hareket"}
                            </p>
                            <p
                              className={`mt-1 break-words text-lg font-black tabular-nums ${
                                row.monthlyNet >= 0
                                  ? "text-[#264253]"
                                  : "text-amber-700"
                              }`}
                            >
                              {formatMovement(
                                row.monthlyNet,
                                isCalculable,
                                isGerman
                              )}
                            </p>
                          </div>
                        </div>
                      </div>

                      {row.openingBalance?.note && (
                        <div className="mt-4 min-w-0 rounded-xl border border-amber-300 bg-amber-50 p-4">
                          <p className="text-xs font-black tracking-wider text-amber-700">
                            {isGerman
                              ? "NOTIZ ZUM ANFANGSBESTAND"
                              : "BAŞLANGIÇ NOTU"}
                          </p>
                          <p className="mt-2 break-words text-sm leading-6 text-amber-900">
                            {row.openingBalance.note}
                          </p>
                        </div>
                      )}

                      <details className="group mt-5 min-w-0 overflow-hidden rounded-xl border border-slate-300 bg-white">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 bg-slate-50 px-4 py-4 transition hover:bg-slate-100">
                          <div className="min-w-0">
                            <p className="break-words font-black text-slate-900">
                              {row.openingBalance
                                ? isGerman
                                  ? "Anfangsbestand aktualisieren"
                                  : "Başlangıç bakiyesini güncelle"
                                : isGerman
                                  ? "Anfangsbestand definieren"
                                  : "Başlangıç bakiyesi tanımla"}
                            </p>
                            <p className="mt-1 break-words text-xs leading-5 text-slate-500">
                              {isGerman
                                ? "Basisdatum und Betrag des erfassten Bestands verwalten."
                                : "Kayıtlı bakiyenin temel tarih ve tutarını yönet."}
                            </p>
                          </div>

                          <span
                            aria-hidden="true"
                            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-slate-300 bg-white text-lg font-black text-slate-600 shadow-sm transition group-open:rotate-45 motion-reduce:transition-none"
                          >
                            +
                          </span>
                        </summary>

                        <form
                          action={saveOpeningBalance}
                          className="space-y-5 border-t border-slate-300 p-4 sm:p-5"
                        >
                          <input
                            type="hidden"
                            name="accountId"
                            value={row.account.id}
                          />

                          <div>
                            <label
                              htmlFor={`balanceDate-${row.account.id}`}
                              className="mb-2 block text-sm font-bold text-slate-800"
                            >
                              {isGerman ? "Bestandsdatum *" : "Bakiye Tarihi *"}
                            </label>
                            <input
                              id={`balanceDate-${row.account.id}`}
                              name="balanceDate"
                              type="date"
                              required
                              defaultValue={
                                row.openingBalance?.balance_date ?? today
                              }
                              className={controlClass}
                            />
                            <p className="mt-2 text-xs leading-5 text-slate-500">
                              {isGerman
                                ? "Es wird angenommen, dass Bewegungen an und vor diesem Datum bereits im Anfangsbestand enthalten sind."
                                : "Bu tarih ve öncesindeki hareketlerin başlangıç bakiyesine dâhil olduğu kabul edilir."}
                            </p>
                          </div>

                          <div>
                            <label
                              htmlFor={`amount-${row.account.id}`}
                              className="mb-2 block text-sm font-bold text-slate-800"
                            >
                              {isGerman
                                ? "Anfangsbestand (€) *"
                                : "Başlangıç Bakiyesi (€) *"}
                            </label>
                            <input
                              id={`amount-${row.account.id}`}
                              name="amount"
                              type="number"
                              step="0.01"
                              required
                              defaultValue={String(row.openingAmount)}
                              className={controlClass}
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`note-${row.account.id}`}
                              className="mb-2 block text-sm font-bold text-slate-800"
                            >
                              {isGerman ? "Notiz" : "Not"}
                            </label>
                            <textarea
                              id={`note-${row.account.id}`}
                              name="note"
                              rows={3}
                              maxLength={500}
                              defaultValue={row.openingBalance?.note ?? ""}
                              placeholder={
                                isGerman
                                  ? "z. B. Abschlusssaldo des Kontoauszugs."
                                  : "Örn. Banka ekstresi kapanış bakiyesi."
                              }
                              className={`${controlClass} resize-y`}
                            />
                            <p className="mt-2 text-xs text-slate-500">
                              {isGerman
                                ? "Maximal 500 Zeichen."
                                : "En fazla 500 karakter."}
                            </p>
                          </div>

                          <button
                            type="submit"
                            className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-5 py-3 font-black text-white shadow-sm transition hover:-translate-y-0.5 hover:from-[#1d3542] hover:to-[#264253] motion-reduce:transform-none"
                          >
                            {isGerman
                              ? "Anfangsbestand speichern"
                              : "Başlangıç Bakiyesini Kaydet"}
                          </button>
                        </form>
                      </details>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title={
                isGerman
                  ? "Kein Kassen- oder Bankkonto gefunden"
                  : "Kasa ve banka hesabı bulunamadı"
              }
              description={
                isGerman
                  ? "Kein aktives Finanzkonto gefunden. Bitte prüfe die Startdaten und die Tabelle finance_accounts."
                  : "Aktif finans hesabı bulunamadı. Supabase başlangıç verilerini ve finance_accounts tablosunu kontrol et."
              }
            />
          )}
        </SectionCard>

        <details className="group mt-6 overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-black text-[#264253] transition hover:bg-slate-50">
            <span className="break-words">
              {isGerman
                ? "Methode der Saldenberechnung"
                : "Bakiye hesaplama yöntemi"}
            </span>
            <span
              aria-hidden="true"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#264253]/25 bg-[#edf4f7] text-lg text-[#264253] transition group-open:rotate-45 motion-reduce:transition-none"
            >
              +
            </span>
          </summary>

          <div className="border-t border-slate-300 bg-slate-50/70 px-5 py-4 text-sm leading-6 text-slate-700">
            <p>
              {isGerman
                ? "Der aktuelle erfasste Saldo ergibt sich aus dem Anfangsbestand zuzüglich gültiger Einnahmen und abzüglich gültiger Ausgaben nach dem Anfangsdatum."
                : "Güncel kayıtlı bakiye; başlangıç bakiyesi üzerine başlangıç tarihinden sonraki geçerli gelirlerin eklenmesi ve geçerli giderlerin çıkarılmasıyla hesaplanır."}
            </p>
            <p className="mt-2">
              {isGerman
                ? "Der ausgewählte Zeitraum verändert nur die monatliche Bewegungsübersicht. Der aktuelle Saldo basiert immer auf allen erfassten Bewegungen seit dem Anfangsdatum bis heute."
                : "Seçilen dönem yalnızca aylık hareket özetini değiştirir. Güncel bakiye her zaman başlangıç tarihinden bugüne kadar kaydedilmiş hareketleri temel alır."}
            </p>
          </div>
        </details>
      </div>
    </main>
  );
}
