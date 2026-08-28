import Link from "next/link";
import { getLocale } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { saveOpeningBalance } from "./actions";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";

type AccountCode =
  | "cash"
  | "manual_bank";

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

type PaymentMovement = {
  id: string;
  payment_date: string;
  amount: number | string;
  payment_method: AccountCode;
};

type ExpenseMovement = {
  id: string;
  expense_date: string;
  amount: number | string;
  payment_method: AccountCode;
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
  currentBalance: number;
};

type CashBankPageProps = {
  searchParams: Promise<{
    month?: string;
    success?: string;
    error?: string;
  }>;
};

function getBerlinDateParts() {
  const now = new Date();

  const parts =
    new Intl.DateTimeFormat(
      "en-GB",
      {
        timeZone: "Europe/Berlin",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }
    ).formatToParts(now);

  const year =
    parts.find(
      (part) =>
        part.type === "year"
    )?.value ??
    String(now.getFullYear());

  const month =
    parts.find(
      (part) =>
        part.type === "month"
    )?.value ??
    String(
      now.getMonth() + 1
    ).padStart(2, "0");

  const day =
    parts.find(
      (part) =>
        part.type === "day"
    )?.value ??
    String(
      now.getDate()
    ).padStart(2, "0");

  return {
    year,
    month,
    day,
  };
}

function getTodayInBerlin() {
  const { year, month, day } =
    getBerlinDateParts();

  return `${year}-${month}-${day}`;
}

function getCurrentMonth() {
  const { year, month } =
    getBerlinDateParts();

  return `${year}-${month}`;
}

function isValidMonth(
  value: string | undefined
): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(
      value
    )
  );
}

function getMonthBounds(
  monthValue: string
) {
  const [yearText, monthText] =
    monthValue.split("-");

  const year = Number(yearText);
  const month = Number(monthText);

  const firstDay = new Date(
    Date.UTC(
      year,
      month - 1,
      1
    )
  );

  const lastDay = new Date(
    Date.UTC(year, month, 0)
  );

  return {
    monthStart: firstDay
      .toISOString()
      .slice(0, 10),
    monthEnd: lastDay
      .toISOString()
      .slice(0, 10),
  };
}

function formatMonth(
  monthValue: string,
  locale: string
) {
  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      month: "long",
      year: "numeric",
    }
  ).format(
    new Date(
      `${monthValue}-01T12:00:00`
    )
  );
}

function formatDate(
  value: string | null,
  locale: string,
  isGerman: boolean
) {
  if (!value) {
    return isGerman ? "Nicht definiert" : "Tanımlanmadı";
  }

  const date = new Date(
    `${value.slice(
      0,
      10
    )}T12:00:00`
  );

  if (
    Number.isNaN(date.getTime())
  ) {
    return isGerman ? "Nicht definiert" : "Tanımlanmadı";
  }

  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      dateStyle: "medium",
    }
  ).format(date);
}

function toNumber(
  value:
    | number
    | string
    | null
    | undefined
) {
  const numberValue = Number(
    value ?? 0
  );

  return Number.isFinite(numberValue)
    ? numberValue
    : 0;
}

function toCents(
  value:
    | number
    | string
    | null
    | undefined
) {
  return Math.round(
    toNumber(value) * 100
  );
}

function fromCents(value: number) {
  return value / 100;
}

function formatEuro(
  amount: number | string
) {
  return new Intl.NumberFormat(
    "de-DE",
    {
      style: "currency",
      currency: "EUR",
    }
  ).format(
    fromCents(toCents(amount))
  );
}

function isAfterOpeningDate(
  movementDate: string,
  openingDate: string | null
) {
  if (!openingDate) {
    return true;
  }

  return movementDate > openingDate;
}

function isInMonth(
  movementDate: string,
  monthStart: string,
  monthEnd: string
) {
  return (
    movementDate >= monthStart &&
    movementDate <= monthEnd
  );
}

function accountMovementLabel(
  code: AccountCode,
  isGerman: boolean
) {
  return code === "cash"
    ? (isGerman ? "Barbewegungen" : "Elden hareketler")
    : (isGerman ? "Manuelle Bankbewegungen" : "Manuel banka hareketleri");
}

function accountTone(
  code: AccountCode
) {
  return code === "cash"
    ? ("success" as const)
    : ("info" as const);
}

function accountAccentClasses(
  code: AccountCode
) {
  if (code === "cash") {
    return {
      eyebrow:
        "text-emerald-700",
      icon:
        "bg-emerald-100 text-emerald-700",
      soft:
        "border-emerald-200 bg-emerald-50",
      button:
        "bg-emerald-600 hover:bg-emerald-700",
      bar: "bg-emerald-500",
    };
  }

  return {
    eyebrow: "text-blue-700",
    icon:
      "bg-blue-100 text-blue-700",
    soft:
      "border-blue-200 bg-blue-50",
    button:
      "bg-blue-600 hover:bg-blue-700",
    bar: "bg-blue-500",
  };
}

function percentageOfTotal(
  amount: number,
  total: number
) {
  if (
    total <= 0 ||
    amount <= 0
  ) {
    return 0;
  }

  return Math.min(
    (amount / total) * 100,
    100
  );
}

export default async function CashBankPage({
  searchParams,
}: CashBankPageProps) {
  await requireAnyRole(
    "admin",
    "finance"
  );

  const locale = await getLocale();
  const isGerman = locale === "de";

  const {
    month,
    success,
    error: formError,
  } = await searchParams;

  const selectedMonth =
    isValidMonth(month)
      ? month
      : getCurrentMonth();

  const {
    monthStart,
    monthEnd,
  } = getMonthBounds(
    selectedMonth
  );

  const today =
    getTodayInBerlin();

  const [
    accountsResponse,
    openingBalancesResponse,
    paymentsResponse,
    expensesResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("finance_accounts")
      .select(
        "id, code, name, description, sort_order"
      )
      .eq("is_active", true)
      .order("sort_order")
      .order("name"),

    supabaseAdmin
      .from(
        "finance_opening_balances"
      )
      .select(
        "id, account_id, balance_date, amount, note"
      )
      .order("balance_date", {
        ascending: false,
      }),

    supabaseAdmin
      .from("payments")
      .select(
        "id, payment_date, amount, payment_method"
      )
      .eq("status", "posted")
      .in("payment_method", [
        "cash",
        "manual_bank",
      ])
      .order("payment_date"),

    supabaseAdmin
      .from("expenses")
      .select(
        "id, expense_date, amount, payment_method"
      )
      .eq("status", "posted")
      .in("payment_method", [
        "cash",
        "manual_bank",
      ])
      .order("expense_date"),
  ]);

  const databaseError =
    accountsResponse.error ||
    openingBalancesResponse.error ||
    paymentsResponse.error ||
    expensesResponse.error;

  if (databaseError) {
    console.error(
      "[Kasa ve banka verileri alınamadı]",
      {
        accountsError:
          accountsResponse.error,
        openingBalancesError:
          openingBalancesResponse.error,
        paymentsError:
          paymentsResponse.error,
        expensesError:
          expensesResponse.error,
      }
    );
  }

  const accounts =
    (accountsResponse.data ??
      []) as unknown as FinanceAccount[];

  const openingBalances =
    (openingBalancesResponse.data ??
      []) as unknown as OpeningBalance[];

  const payments =
    (paymentsResponse.data ??
      []) as unknown as PaymentMovement[];

  const expenses =
    (expensesResponse.data ??
      []) as unknown as ExpenseMovement[];

  const openingBalanceByAccountId =
    new Map<
      string,
      OpeningBalance
    >();

  openingBalances.forEach(
    (openingBalance) => {
      if (
        !openingBalanceByAccountId.has(
          openingBalance.account_id
        )
      ) {
        openingBalanceByAccountId.set(
          openingBalance.account_id,
          openingBalance
        );
      }
    }
  );

  const accountRows:
    AccountBalanceRow[] =
    accounts.map((account) => {
      const openingBalance =
        openingBalanceByAccountId.get(
          account.id
        ) ?? null;

      const openingDate =
        openingBalance?.balance_date ??
        null;

      const openingAmount =
        toNumber(
          openingBalance?.amount
        );

      const accountPayments =
        payments.filter(
          (payment) =>
            payment.payment_method ===
              account.code &&
            payment.payment_date <=
              today &&
            isAfterOpeningDate(
              payment.payment_date,
              openingDate
            )
        );

      const accountExpenses =
        expenses.filter(
          (expense) =>
            expense.payment_method ===
              account.code &&
            expense.expense_date <=
              today &&
            isAfterOpeningDate(
              expense.expense_date,
              openingDate
            )
        );

      const totalIncome =
        fromCents(
          accountPayments.reduce(
            (total, payment) =>
              total +
              toCents(
                payment.amount
              ),
            0
          )
        );

      const totalExpense =
        fromCents(
          accountExpenses.reduce(
            (total, expense) =>
              total +
              toCents(
                expense.amount
              ),
            0
          )
        );

      const monthlyIncome =
        fromCents(
          accountPayments
            .filter((payment) =>
              isInMonth(
                payment.payment_date,
                monthStart,
                monthEnd
              )
            )
            .reduce(
              (
                total,
                payment
              ) =>
                total +
                toCents(
                  payment.amount
                ),
              0
            )
        );

      const monthlyExpense =
        fromCents(
          accountExpenses
            .filter((expense) =>
              isInMonth(
                expense.expense_date,
                monthStart,
                monthEnd
              )
            )
            .reduce(
              (
                total,
                expense
              ) =>
                total +
                toCents(
                  expense.amount
                ),
              0
            )
        );

      const monthlyNet =
        fromCents(
          toCents(
            monthlyIncome
          ) -
            toCents(
              monthlyExpense
            )
        );

      const currentBalance =
        fromCents(
          toCents(
            openingAmount
          ) +
            toCents(
              totalIncome
            ) -
            toCents(
              totalExpense
            )
        );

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

  const cashRow =
    accountRows.find(
      (row) =>
        row.account.code === "cash"
    );

  const bankRow =
    accountRows.find(
      (row) =>
        row.account.code ===
        "manual_bank"
    );

  const totalRecordedBalance =
    fromCents(
      accountRows.reduce(
        (total, row) =>
          total +
          toCents(
            row.currentBalance
          ),
        0
      )
    );

  const monthlyIncomeTotal =
    fromCents(
      accountRows.reduce(
        (total, row) =>
          total +
          toCents(
            row.monthlyIncome
          ),
        0
      )
    );

  const monthlyExpenseTotal =
    fromCents(
      accountRows.reduce(
        (total, row) =>
          total +
          toCents(
            row.monthlyExpense
          ),
        0
      )
    );

  const monthlyNetTotal =
    fromCents(
      toCents(
        monthlyIncomeTotal
      ) -
        toCents(
          monthlyExpenseTotal
        )
    );

  const configuredAccountCount =
    accountRows.filter(
      (row) =>
        row.openingBalance
    ).length;

  const negativeBalanceCount =
    accountRows.filter(
      (row) =>
        row.currentBalance < 0
    ).length;

  const missingOpeningBalanceCount =
    accountRows.length -
    configuredAccountCount;

  const summaryCards = [
    {
      title: isGerman ? "KASSENBESTAND" : "KASA BAKİYESİ",
      value: formatEuro(
        cashRow?.currentBalance ?? 0
      ),
      description:
        isGerman ? "Erfasster Bestand aus Bareinnahmen und Barausgaben" : "Elden gelir ve giderlere göre kayıtlı bakiye",
      tone:
        (cashRow?.currentBalance ??
          0) >= 0
          ? "emerald"
          : "red",
    },
    {
      title: isGerman ? "BANKSALDO" : "BANKA BAKİYESİ",
      value: formatEuro(
        bankRow?.currentBalance ?? 0
      ),
      description:
        isGerman ? "Erfasster Saldo aus manuellen Bankbewegungen" : "Manuel banka hareketlerine göre kayıtlı bakiye",
      tone:
        (bankRow?.currentBalance ??
          0) >= 0
          ? "brand"
          : "red",
    },
    {
      title:
        isGerman ? "GESAMTER ERFASSTER BESTAND" : "TOPLAM KAYITLI BAKİYE",
      value: formatEuro(
        totalRecordedBalance
      ),
      description:
        isGerman ? "Summe aus Kassen- und Bankkonten" : "Kasa ve banka hesaplarının toplamı",
      tone:
        totalRecordedBalance >= 0
          ? "brand"
          : "red",
    },
    {
      title:
        isGerman ? "NETTOBEWEGUNG DES ZEITRAUMS" : "DÖNEM NET HAREKETİ",
      value: formatEuro(
        monthlyNetTotal
      ),
      description: `${formatMonth(
        selectedMonth,
        locale
      )} ${isGerman ? "Einnahmen − Ausgaben" : "gelir − gider"}`,
      tone:
        monthlyNetTotal >= 0
          ? "violet"
          : "amber",
    },
  ] as const;

  const maximumMonthlyMovement =
    Math.max(
      ...accountRows.flatMap(
        (row) => [
          row.monthlyIncome,
          row.monthlyExpense,
        ]
      ),
      0
    );

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow={isGerman ? "FINANZVERWALTUNG" : "FİNANS YÖNETİMİ"}
          title={isGerman ? "Kasse und Bank" : "Kasa ve Banka"}
          description={isGerman ? "Kassen- und manuelle Banksalden anhand der in der Anwendung erfassten gültigen Einnahmen und Ausgaben verfolgen." : "Uygulamaya kaydedilen geçerli gelir ve gider hareketlerine göre kasa ile manuel banka bakiyelerini takip et."}
          actions={
            <>
              <Link
                href={`/finans-raporlari?month=${selectedMonth}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-center text-sm font-bold text-blue-700 transition hover:bg-blue-100"
              >
                {isGerman ? "Finanzbericht" : "Finans Raporu"}
              </Link>

              <Link
                href="/odemeler"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-sm font-bold text-emerald-700 transition hover:bg-emerald-100"
              >
                {isGerman ? "Zahlungen" : "Ödemeler"}
              </Link>

              <Link
                href={`/giderler?month=${selectedMonth}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-center text-sm font-bold text-red-700 transition hover:bg-red-100"
              >
                {isGerman ? "Ausgaben" : "Giderler"}
              </Link>
            </>
          }
        />

        {success ===
          "opening-balance-saved" && (
          <div
            role="status"
            className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800"
          >
            <p className="font-bold">
              {isGerman ? "Anfangsbestand wurde gespeichert." : "Başlangıç bakiyesi kaydedildi."}
            </p>

            <p className="mt-1 text-sm leading-6">
              {isGerman ? "Gültige Einnahmen und Ausgaben nach dem gewählten Datum werden automatisch in die Berechnung einbezogen." : "Seçilen tarihten sonraki geçerli gelir ve giderler hesaplamaya otomatik olarak dâhil edilir."}
            </p>
          </div>
        )}

        {formError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              {isGerman ? "Vorgang konnte nicht abgeschlossen werden." : "İşlem tamamlanamadı."}
            </p>

            <p className="mt-1 break-words text-sm leading-6">
              {formError}
            </p>
          </div>
        )}

        {databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              {isGerman ? "Kassen- und Bankdaten konnten nicht geladen werden." : "Kasa ve banka verileri alınamadı."}
            </p>

            <p className="mt-1 text-sm leading-6">
              {isGerman ? "Bitte prüfe die Fehlermeldung im Terminal." : "Terminaldeki hata mesajını kontrol et."}
            </p>
          </div>
        )}

        {(missingOpeningBalanceCount >
          0 ||
          negativeBalanceCount > 0) && (
          <div className="mb-6 grid gap-3 md:grid-cols-2">
            {missingOpeningBalanceCount >
              0 && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
                <p className="font-bold">
                  {isGerman ? "Anfangsbestand fehlt" : "Başlangıç bakiyesi eksik"}
                </p>

                <p className="mt-1 text-sm leading-6">
                  {
                    missingOpeningBalanceCount
                  }{" "}
                  {isGerman ? "Konten haben noch keinen definierten Anfangsbestand." : "hesap için başlangıç bakiyesi henüz tanımlanmadı."}
                </p>
              </div>
            )}

            {negativeBalanceCount >
              0 && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800">
                <p className="font-bold">
                  {isGerman ? "Warnung: negativer Saldo" : "Negatif bakiye uyarısı"}
                </p>

                <p className="mt-1 text-sm leading-6">
                  {
                    negativeBalanceCount
                  }{" "}
                  {isGerman ? "Konten weisen einen negativen erfassten Saldo auf." : "hesabın kayıtlı bakiyesi negatif görünüyor."}
                </p>
              </div>
            )}
          </div>
        )}

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map(
            (card) => (
              <StatCard
                key={card.title}
                title={card.title}
                value={card.value}
                description={
                  card.description
                }
                tone={card.tone}
              />
            )
          )}
        </section>

        <SectionCard
          className="mb-6"
          eyebrow={isGerman ? "ZEITRAUMAUSWAHL" : "DÖNEM SEÇİMİ"}
          title={isGerman ? "Monatliche Bewegungsübersicht" : "Aylık hareket görünümü"}
          description={isGerman ? "Der ausgewählte Monat ändert nur die Einnahmen-, Ausgaben- und Nettobewegungsübersicht des Zeitraums. Der aktuelle Saldo wird vom Anfangsdatum bis heute berechnet." : "Seçilen ay yalnızca dönem gelir, gider ve net hareket özetlerini değiştirir. Güncel bakiye başlangıç tarihinden bugüne hesaplanır."}
          actions={
            <StatusPill tone="info">
              {formatMonth(
                selectedMonth,
                locale
              )}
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
                defaultValue={
                  selectedMonth
                }
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              />
            </div>

            <button
              type="submit"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#1b3140]"
            >
              {isGerman ? "Zeitraum anzeigen" : "Dönemi Göster"}
            </button>
          </form>
        </SectionCard>

        <SectionCard
          className="mb-6"
          eyebrow={isGerman ? "ZEITRAUMBEWEGUNGEN" : "DÖNEM HAREKETLERİ"}
          title={`${formatMonth(
            selectedMonth,
            locale
          )} ${isGerman ? "Kontenübersicht" : "Hesap Dağılımı"}`}
          description={isGerman ? "Einnahmen, Ausgaben und Nettobewegungen der Kassen- und Bankkonten im ausgewählten Zeitraum vergleichen." : "Kasa ve banka hesaplarının seçilen dönemdeki gelir, gider ve net hareketlerini karşılaştır."}
          actions={
            <>
              <StatusPill tone="success">
                {isGerman ? "Einnahmen" : "Gelir"}:{" "}
                {formatEuro(
                  monthlyIncomeTotal
                )}
              </StatusPill>

              <StatusPill tone="danger">
                {isGerman ? "Ausgaben" : "Gider"}:{" "}
                {formatEuro(
                  monthlyExpenseTotal
                )}
              </StatusPill>

              <StatusPill
                tone={
                  monthlyNetTotal >= 0
                    ? "violet"
                    : "warning"
                }
              >
                {isGerman ? "Netto" : "Net"}:{" "}
                {formatEuro(
                  monthlyNetTotal
                )}
              </StatusPill>
            </>
          }
        >
          {accountRows.length >
          0 ? (
            <div className="grid min-w-0 gap-4 lg:grid-cols-2">
              {accountRows.map(
                (row) => {
                  const accent =
                    accountAccentClasses(
                      row.account.code
                    );

                  const incomeWidth =
                    percentageOfTotal(
                      row.monthlyIncome,
                      maximumMonthlyMovement
                    );

                  const expenseWidth =
                    percentageOfTotal(
                      row.monthlyExpense,
                      maximumMonthlyMovement
                    );

                  return (
                    <article
                      key={
                        row.account.id
                      }
                      className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"
                    >
                      <div className="flex min-w-0 items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p
                            className={`break-words text-xs font-black tracking-[0.14em] ${accent.eyebrow}`}
                          >
                            {accountMovementLabel(
                              row.account
                                .code,
                              isGerman
                            ).toUpperCase()}
                          </p>

                          <h3 className="mt-2 break-words text-xl font-black text-slate-950">
                            {
                              row.account
                                .name
                            }
                          </h3>
                        </div>

                        <StatusPill
                          tone={
                            row.monthlyNet >=
                            0
                              ? accountTone(
                                  row
                                    .account
                                    .code
                                )
                              : "warning"
                          }
                          className="shrink-0"
                        >
                          {isGerman ? "Netto" : "Net"}{" "}
                          {formatEuro(
                            row.monthlyNet
                          )}
                        </StatusPill>
                      </div>

                      <div className="mt-5 space-y-4">
                        <div>
                          <div className="flex min-w-0 items-center justify-between gap-3 text-sm">
                            <span className="font-semibold text-slate-600">
                              {isGerman ? "Einnahmen" : "Gelir"}
                            </span>

                            <span className="break-words text-right font-black tabular-nums text-emerald-700">
                              +{" "}
                              {formatEuro(
                                row.monthlyIncome
                              )}
                            </span>
                          </div>

                          <div
                            className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100"
                            role="progressbar"
                            aria-label={`${row.account.name} ${isGerman ? "Zeitraumeinnahmen" : "dönem geliri"}`}
                            aria-valuemin={0}
                            aria-valuemax={
                              maximumMonthlyMovement
                            }
                            aria-valuenow={
                              row.monthlyIncome
                            }
                          >
                            <div
                              className={`h-full rounded-full ${accent.bar}`}
                              style={{
                                width: `${incomeWidth}%`,
                              }}
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex min-w-0 items-center justify-between gap-3 text-sm">
                            <span className="font-semibold text-slate-600">
                              {isGerman ? "Ausgaben" : "Gider"}
                            </span>

                            <span className="break-words text-right font-black tabular-nums text-red-700">
                              −{" "}
                              {formatEuro(
                                row.monthlyExpense
                              )}
                            </span>
                          </div>

                          <div
                            className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100"
                            role="progressbar"
                            aria-label={`${row.account.name} ${isGerman ? "Zeitraumausgaben" : "dönem gideri"}`}
                            aria-valuemin={0}
                            aria-valuemax={
                              maximumMonthlyMovement
                            }
                            aria-valuenow={
                              row.monthlyExpense
                            }
                          >
                            <div
                              className="h-full rounded-full bg-red-500"
                              style={{
                                width: `${expenseWidth}%`,
                              }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 flex min-w-0 flex-col gap-3 rounded-xl bg-slate-50 p-4 sm:flex-row sm:items-end sm:justify-between">
                        <div className="min-w-0">
                          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            {isGerman ? "Aktueller erfasster Saldo" : "Güncel kayıtlı bakiye"}
                          </p>

                          <p
                            className={`mt-2 break-words text-2xl font-black tabular-nums ${
                              row.currentBalance >=
                              0
                                ? "text-slate-950"
                                : "text-red-700"
                            }`}
                          >
                            {formatEuro(
                              row.currentBalance
                            )}
                          </p>
                        </div>

                        <StatusPill
                          tone={
                            row.currentBalance >=
                            0
                              ? "success"
                              : "danger"
                          }
                        >
                          {row.currentBalance >=
                          0
                            ? (isGerman ? "Positiver Saldo" : "Pozitif bakiye")
                            : (isGerman ? "Negativer Saldo" : "Negatif bakiye")}
                        </StatusPill>
                      </div>
                    </article>
                  );
                }
              )}
            </div>
          ) : (
            <EmptyState
              title={isGerman ? "Kein Finanzkonto gefunden" : "Finans hesabı bulunamadı"}
              description={isGerman ? "Da kein aktives Kassen- oder Bankkonto vorhanden ist, können die Zeitraumbewegungen nicht angezeigt werden." : "Aktif kasa veya banka hesabı bulunmadığı için dönem hareketleri gösterilemiyor."}
            />
          )}
        </SectionCard>

        <SectionCard
          eyebrow={isGerman ? "KONTODETAILS" : "HESAP DETAYLARI"}
          title={isGerman ? "Kassen- und Bankkonten" : "Kasa ve Banka Hesapları"}
          description={isGerman ? "Der Anfangsbestand gilt als Tagesendbestand des gewählten Datums. Das System berücksichtigt nur gültige Bewegungen nach diesem Datum." : "Başlangıç bakiyesi seçilen tarihin gün sonu bakiyesi kabul edilir. Sistem yalnızca bu tarihten sonraki geçerli hareketleri bakiyeye ekler."}
          actions={
            <>
              <StatusPill
                tone={
                  configuredAccountCount ===
                    accountRows.length &&
                  accountRows.length > 0
                    ? "success"
                    : "warning"
                }
              >
                {isGerman ? "Anfangsbestand" : "Başlangıç bakiyesi"}:{" "}
                {
                  configuredAccountCount
                }
                /{accountRows.length}
              </StatusPill>

              {negativeBalanceCount >
                0 && (
                <StatusPill tone="danger">
                  {isGerman ? "Negative Konten" : "Negatif hesap"}:{" "}
                  {
                    negativeBalanceCount
                  }
                </StatusPill>
              )}
            </>
          }
        >
          {accountRows.length >
          0 ? (
            <div className="grid min-w-0 gap-5 xl:grid-cols-2">
              {accountRows.map(
                (row) => {
                  const accent =
                    accountAccentClasses(
                      row.account.code
                    );

                  return (
                    <article
                      key={
                        row.account.id
                      }
                      className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white"
                    >
                      <div
                        className={`border-b p-4 sm:p-5 ${accent.soft}`}
                      >
                        <div className="flex min-w-0 items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p
                              className={`break-words text-xs font-black tracking-[0.14em] ${accent.eyebrow}`}
                            >
                              {accountMovementLabel(
                                row
                                  .account
                                  .code,
                                isGerman
                              ).toUpperCase()}
                            </p>

                            <h3 className="mt-2 break-words text-xl font-black text-slate-950 sm:text-2xl">
                              {
                                row.account
                                  .name
                              }
                            </h3>

                            {row.account
                              .description && (
                              <p className="mt-2 break-words text-sm leading-6 text-slate-600">
                                {
                                  row
                                    .account
                                    .description
                                }
                              </p>
                            )}
                          </div>

                          <span
                            aria-hidden="true"
                            className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-lg font-black ${accent.icon}`}
                          >
                            €
                          </span>
                        </div>

                        <div className="mt-5 flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                          <div className="min-w-0">
                            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                              {isGerman ? "Aktueller erfasster Saldo" : "Güncel kayıtlı bakiye"}
                            </p>

                            <p
                              className={`mt-2 break-words text-3xl font-black tabular-nums ${
                                row.currentBalance >=
                                0
                                  ? "text-slate-950"
                                  : "text-red-700"
                              }`}
                            >
                              {formatEuro(
                                row.currentBalance
                              )}
                            </p>
                          </div>

                          <StatusPill
                            tone={
                              row.openingBalance
                                ? "success"
                                : "warning"
                            }
                          >
                            {row.openingBalance
                              ? `${isGerman ? "Anfang" : "Başlangıç"}: ${formatDate(
    row.openingBalance.balance_date,
    locale,
    isGerman
  )}`
                              : (isGerman ? "Anfangsbestand nicht definiert" : "Başlangıç tanımsız")}
                          </StatusPill>
                        </div>
                      </div>

                      <div className="p-4 sm:p-5">
                        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                          <div className="min-w-0 rounded-xl bg-slate-50 p-4">
                            <p className="text-xs font-black tracking-wider text-slate-500">
                              {isGerman ? "ANFANGSBESTAND" : "BAŞLANGIÇ BAKİYESİ"}
                            </p>

                            <p className="mt-2 break-words text-xl font-black tabular-nums text-slate-900">
                              {formatEuro(
                                row.openingAmount
                              )}
                            </p>

                            <p className="mt-2 text-xs text-slate-500">
                              {formatDate(
                                row
                                  .openingBalance
                                  ?.balance_date ??
                                  null,
                                locale,
                                isGerman
                              )}
                            </p>
                          </div>

                          <div className="min-w-0 rounded-xl bg-[#edf4f7] p-4">
                            <p className="text-xs font-black tracking-wider text-[#264253]">
                              {isGerman ? "GESAMTE NETTOBEWEGUNG" : "TOPLAM NET HAREKET"}
                            </p>

                            <p
                              className={`mt-2 break-words text-xl font-black tabular-nums ${
                                row.totalIncome -
                                  row.totalExpense >=
                                0
                                  ? "text-[#264253]"
                                  : "text-red-700"
                              }`}
                            >
                              {formatEuro(
                                row.totalIncome -
                                  row.totalExpense
                              )}
                            </p>

                            <p className="mt-2 text-xs text-[#264253]">
                              {isGerman ? "Seit dem Anfangsdatum bis heute" : "Başlangıç tarihinden bugüne"}
                            </p>
                          </div>

                          <div className="min-w-0 rounded-xl bg-emerald-50 p-4">
                            <p className="text-xs font-black tracking-wider text-emerald-700">
                              {isGerman ? "NACHFOLGENDE EINNAHMEN" : "SONRAKİ GELİRLER"}
                            </p>

                            <p className="mt-2 break-words text-xl font-black tabular-nums text-emerald-800">
                              +{" "}
                              {formatEuro(
                                row.totalIncome
                              )}
                            </p>
                          </div>

                          <div className="min-w-0 rounded-xl bg-red-50 p-4">
                            <p className="text-xs font-black tracking-wider text-red-700">
                              {isGerman ? "NACHFOLGENDE AUSGABEN" : "SONRAKİ GİDERLER"}
                            </p>

                            <p className="mt-2 break-words text-xl font-black tabular-nums text-red-800">
                              −{" "}
                              {formatEuro(
                                row.totalExpense
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 min-w-0 rounded-xl border border-slate-200 bg-white p-4">
                          <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <p className="break-words text-xs font-black tracking-[0.14em] text-violet-700">
                              {formatMonth(
                                selectedMonth,
                                locale
                              ).toUpperCase()}{" "}
                              {isGerman ? "ZEITRAUM" : "DÖNEMİ"}
                            </p>

                            <StatusPill
                              tone={
                                row.monthlyNet >=
                                0
                                  ? "violet"
                                  : "warning"
                              }
                            >
                              {isGerman ? "Netto" : "Net"}{" "}
                              {formatEuro(
                                row.monthlyNet
                              )}
                            </StatusPill>
                          </div>

                          <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-3">
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-500">
                                {isGerman ? "Einnahmen" : "Gelir"}
                              </p>

                              <p className="mt-1 break-words text-lg font-black tabular-nums text-emerald-700">
                                +{" "}
                                {formatEuro(
                                  row.monthlyIncome
                                )}
                              </p>
                            </div>

                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-500">
                                {isGerman ? "Ausgaben" : "Gider"}
                              </p>

                              <p className="mt-1 break-words text-lg font-black tabular-nums text-red-700">
                                −{" "}
                                {formatEuro(
                                  row.monthlyExpense
                                )}
                              </p>
                            </div>

                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-500">
                                {isGerman ? "Nettobewegung" : "Net hareket"}
                              </p>

                              <p
                                className={`mt-1 break-words text-lg font-black tabular-nums ${
                                  row.monthlyNet >=
                                  0
                                    ? "text-violet-700"
                                    : "text-amber-700"
                                }`}
                              >
                                {formatEuro(
                                  row.monthlyNet
                                )}
                              </p>
                            </div>
                          </div>
                        </div>

                        {row.openingBalance
                          ?.note && (
                          <div className="mt-4 min-w-0 rounded-xl border border-amber-200 bg-amber-50 p-4">
                            <p className="text-xs font-black tracking-wider text-amber-700">
                              {isGerman ? "NOTIZ ZUM ANFANGSBESTAND" : "BAŞLANGIÇ NOTU"}
                            </p>

                            <p className="mt-2 break-words text-sm leading-6 text-amber-900">
                              {
                                row
                                  .openingBalance
                                  .note
                              }
                            </p>
                          </div>
                        )}

                        <details className="group mt-5 min-w-0 overflow-hidden rounded-xl border border-slate-200">
                          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 bg-slate-50 px-4 py-4">
                            <div className="min-w-0">
                              <p className="break-words font-black text-slate-900">
                                {row.openingBalance
                                  ? (isGerman ? "Anfangsbestand aktualisieren" : "Başlangıç bakiyesini güncelle")
                                  : (isGerman ? "Anfangsbestand definieren" : "Başlangıç bakiyesi tanımla")}
                              </p>

                              <p className="mt-1 break-words text-xs leading-5 text-slate-500">
                                {isGerman ? "Basisdatum und Betrag des erfassten Bestands verwalten." : "Kayıtlı bakiyenin temel tarih ve tutarını yönet."}
                              </p>
                            </div>

                            <span
                              aria-hidden="true"
                              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-lg font-black text-slate-600 transition group-open:rotate-45 motion-reduce:transition-none"
                            >
                              +
                            </span>
                          </summary>

                          <form
                            action={
                              saveOpeningBalance
                            }
                            className="space-y-5 border-t border-slate-200 p-4 sm:p-5"
                          >
                            <input
                              type="hidden"
                              name="accountId"
                              value={
                                row.account
                                  .id
                              }
                            />

                            <div>
                              <label
                                htmlFor={`balanceDate-${row.account.id}`}
                                className="mb-2 block text-sm font-bold"
                              >
                                {isGerman ? "Bestandsdatum *" : "Bakiye Tarihi *"}
                              </label>

                              <input
                                id={`balanceDate-${row.account.id}`}
                                name="balanceDate"
                                type="date"
                                required
                                defaultValue={
                                  row
                                    .openingBalance
                                    ?.balance_date ??
                                  today
                                }
                                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
                              />

                              <p className="mt-2 text-xs leading-5 text-slate-500">
                                {isGerman ? "Es wird angenommen, dass Bewegungen an und vor diesem Datum bereits im Anfangsbestand enthalten sind." : "Bu tarih ve öncesindeki hareketlerin başlangıç bakiyesine dâhil olduğu kabul edilir."}
                              </p>
                            </div>

                            <div>
                              <label
                                htmlFor={`amount-${row.account.id}`}
                                className="mb-2 block text-sm font-bold"
                              >
                                {isGerman ? "Anfangsbestand (€) *" : "Başlangıç Bakiyesi (€) *"}
                              </label>

                              <input
                                id={`amount-${row.account.id}`}
                                name="amount"
                                type="number"
                                step="0.01"
                                required
                                defaultValue={String(
                                  row.openingAmount
                                )}
                                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
                              />
                            </div>

                            <div>
                              <label
                                htmlFor={`note-${row.account.id}`}
                                className="mb-2 block text-sm font-bold"
                              >
                                {isGerman ? "Notiz" : "Not"}
                              </label>

                              <textarea
                                id={`note-${row.account.id}`}
                                name="note"
                                rows={3}
                                maxLength={500}
                                defaultValue={
                                  row
                                    .openingBalance
                                    ?.note ??
                                  ""
                                }
                                placeholder={isGerman ? "z. B. Abschlusssaldo des Kontoauszugs." : "Örn. Banka ekstresi kapanış bakiyesi."}
                                className="w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
                              />
                              <p className="mt-2 text-xs text-slate-500">
                                 {isGerman ? "Maximal 500 Zeichen." : "En fazla 500 karakter."}
                              </p>
                            </div>

                            <button
                              type="submit"
                              className={`inline-flex min-h-11 w-full items-center justify-center rounded-xl px-5 py-3 font-bold text-white transition ${accent.button}`}
                            >
                              {isGerman ? "Anfangsbestand speichern" : "Başlangıç Bakiyesini Kaydet"}
                            </button>
                          </form>
                        </details>
                      </div>
                    </article>
                  );
                }
              )}
            </div>
          ) : (
            <EmptyState
              title={isGerman ? "Kein Kassen- oder Bankkonto gefunden" : "Kasa ve banka hesabı bulunamadı"}
              description={isGerman ? "Kein aktives Finanzkonto gefunden. Bitte prüfe die Startdaten und die Tabelle finance_accounts." : "Aktif finans hesabı bulunamadı. Supabase başlangıç verilerini ve finance_accounts tablosunu kontrol et."}
            />
          )}
        </SectionCard>

        <details className="group mt-6 overflow-hidden rounded-2xl border border-blue-100 bg-blue-50">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-bold text-blue-900">
            <span className="break-words">
              {isGerman ? "Methode der Saldenberechnung" : "Bakiye hesaplama yöntemi"}
            </span>

            <span
              aria-hidden="true"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white text-lg text-blue-700 transition group-open:rotate-45 motion-reduce:transition-none"
            >
              +
            </span>
          </summary>

          <div className="border-t border-blue-100 px-5 py-4 text-sm leading-6 text-blue-800">
            <p>
              {isGerman ? "Der aktuelle erfasste Saldo ergibt sich aus dem Anfangsbestand zuzüglich gültiger Einnahmen und abzüglich gültiger Ausgaben nach dem Anfangsdatum." : "Güncel kayıtlı bakiye; başlangıç bakiyesi üzerine başlangıç tarihinden sonraki geçerli gelirlerin eklenmesi ve geçerli giderlerin çıkarılmasıyla hesaplanır."}
            </p>

            <p className="mt-2">
              {isGerman ? "Der ausgewählte Zeitraum verändert nur die monatliche Bewegungsübersicht. Der aktuelle Saldo basiert immer auf allen erfassten Bewegungen seit dem Anfangsdatum bis heute." : "Seçilen dönem yalnızca aylık hareket özetini değiştirir. Güncel bakiye her zaman başlangıç tarihinden bugüne kadar kaydedilmiş hareketleri temel alır."}
            </p>
          </div>
        </details>
      </div>
    </main>
  );
}