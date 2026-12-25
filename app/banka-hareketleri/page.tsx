import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";

import { requireBankAccess } from "@/lib/bank-import/require-bank-access";

import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";

import {
  getBankTransactions,
  type BankTransactionStatus,
  type BankTransactionSearchParams,
  type BankTransactionFilters,
} from "@/lib/bank-import/get-bank-transactions";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<BankTransactionSearchParams>;
};

const copy = {
  tr: {
    title: "Banka Hareketleri",
    description:
      "Aktarılan banka hareketlerini görüntüleyin ve inceleyin.",

    importAction: "Banka Dökümü Aktar",
    historyAction: "Aktarım Geçmişi",

    totalTransactions: "Toplam banka hareketi",
    incoming: "Gelen işlemler",
    outgoing: "Giden işlemler",
    review: "İnceleme bekleyen",

    allRecords: "Tüm aktarılmış banka hareketleri",
    filteredRecords: "Seçilen filtrelere uygun hareketler",

    filterTitle: "Hareketleri filtrele",
    batchFilter: "Seçilen aktarım",
    dateFrom: "Başlangıç tarihi",
    dateTo: "Bitiş tarihi",
    direction: "İşlem yönü",

    allDirections: "Tüm işlemler",
    allStatuses: "Tüm durumlar",

    applyFilters: "Filtrele",
    resetFilters: "Filtreleri temizle",

    invalidFilters:
      "Filtre değerlerini ve tarih aralığını kontrol edin.",

    tableTitle: "Banka hareketleri",
    tableDescription:
      "Bankadan aktarılan hareketler. Henüz ödeme kaydı oluşturulmaz.",

    bookingDate: "İşlem tarihi",
    valueDate: "Valör tarihi",
    counterparty: "Gönderen / Alıcı",
    remittance: "Açıklama",
    amount: "Tutar",
    status: "Durum",
    actions: "İşlemler",
    details: "Detay",

    emptyTitle: "Banka hareketi bulunamadı",

    emptyDescription:
      "Banka hareketlerini görüntülemek için önce bir banka dökümü aktarın.",

    filteredEmpty:
      "Seçilen filtrelere uygun banka hareketi bulunamadı.",

    previous: "Önceki",
    next: "Sonraki",
    page: "Sayfa",
    records: "kayıt",

    statuses: {
      pending: "Bekliyor",
      needs_review: "İncelenecek",
      partially_allocated: "Kısmen eşleştirildi",
      allocated: "Eşleştirildi",
      ignored: "Hariç tutuldu",
    },
  },

  de: {
    title: "Bankbewegungen",
    description:
      "Importierte Bankbewegungen anzeigen und prüfen.",

    importAction: "Bankauszug importieren",
    historyAction: "Importverlauf",

    totalTransactions: "Bankbewegungen insgesamt",
    incoming: "Geldeingänge",
    outgoing: "Geldausgänge",
    review: "Prüfung erforderlich",

    allRecords: "Alle importierten Bankbewegungen",
    filteredRecords: "Buchungen entsprechend der Filter",

    filterTitle: "Bankbewegungen filtern",
    batchFilter: "Ausgewählter Import",
    dateFrom: "Startdatum",
    dateTo: "Enddatum",
    direction: "Buchungsrichtung",

    allDirections: "Alle Buchungen",
    allStatuses: "Alle Status",

    applyFilters: "Filtern",
    resetFilters: "Filter zurücksetzen",

    invalidFilters:
      "Bitte überprüfen Sie die Filterwerte und den Zeitraum.",

    tableTitle: "Bankbewegungen",
    tableDescription:
      "Importierte Bankbewegungen. Es werden noch keine Zahlungen erfasst.",

    bookingDate: "Buchungsdatum",
    valueDate: "Wertstellung",
    counterparty: "Auftraggeber / Empfänger",
    remittance: "Verwendungszweck",
    amount: "Betrag",
    status: "Status",
    actions: "Aktionen",
    details: "Details",

    emptyTitle: "Keine Bankbewegungen gefunden",

    emptyDescription:
      "Importieren Sie zunächst einen Bankauszug.",

    filteredEmpty:
      "Keine Bankbewegungen für die ausgewählten Filter gefunden.",

    previous: "Zurück",
    next: "Weiter",
    page: "Seite",
    records: "Einträge",

    statuses: {
      pending: "Offen",
      needs_review: "Zu prüfen",
      partially_allocated: "Teilweise zugeordnet",
      allocated: "Zugeordnet",
      ignored: "Ausgeschlossen",
    },
  },
} as const;

const statusTones = {
  pending: "info",
  needs_review: "warning",
  partially_allocated: "violet",
  allocated: "success",
  ignored: "neutral",
} as const satisfies Record<
  BankTransactionStatus,
  "info" | "warning" | "violet" | "success" | "neutral"
>;

const statuses = [
  "pending",
  "needs_review",
  "partially_allocated",
  "allocated",
  "ignored",
] as const;

const primaryButtonClass =
  "inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-4 py-3 text-center text-sm font-bold text-white transition hover:bg-[#1c3443]";

const secondaryButtonClass =
  "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-100";

const inputClass =
  "min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-[#264253] focus:ring-2 focus:ring-[#264253]/15";

const labelClass =
  "mb-2 block text-sm font-bold text-slate-700";

function buildPageHref(
  filters: BankTransactionFilters,
  page = 1
): string {
  const params = new URLSearchParams();

  if (filters.batchId) {
    params.set("batchId", filters.batchId);
  }

  if (filters.dateFrom) {
    params.set("dateFrom", filters.dateFrom);
  }

  if (filters.dateTo) {
    params.set("dateTo", filters.dateTo);
  }

  if (filters.direction) {
    params.set("direction", filters.direction);
  }

  if (filters.status) {
    params.set("status", filters.status);
  }

  if (page > 1) {
    params.set("page", String(page));
  }

  const query = params.toString();

  return query
    ? `/banka-hareketleri?${query}`
    : "/banka-hareketleri";
}

function formatSummaryAmount(
  value: string
): string {
  const cents = BigInt(value);

  const whole = cents / BigInt(100);

  const fraction = String(
    cents % BigInt(100)
  ).padStart(2, "0");

  return `${whole.toLocaleString("de-DE")},${fraction} €`;
}

export default async function BankTransactionsPage({
  searchParams,
}: PageProps) {
  await requireBankAccess();


  const params = await searchParams;

  const result = await getBankTransactions(
    params
  );

  const filters = result.filters;

  if (
    result.ok &&
    result.page > 1 &&
    result.page > result.totalPages
  ) {
    redirect(buildPageHref(filters));
  }

  const locale = await getLocale();

  const language =
    locale === "de" ? "de" : "tr";

  const t = copy[language];

  const hasFilters = Boolean(
    filters.batchId ||
    filters.dateFrom ||
    filters.dateTo ||
    filters.direction ||
    filters.status
  );

  const summaryDescription = hasFilters
    ? t.filteredRecords
    : t.allRecords;

  const dateFormatter =
    new Intl.DateTimeFormat(
      language === "de" ? "de-DE" : "tr-TR",
      {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        timeZone: "UTC",
      }
    );

  const currencyFormatter =
    new Intl.NumberFormat("de-DE", {
      style: "currency",
      currency: "EUR",
    });

  function formatDate(
    value: string | null
  ): string {
    if (!value) {
      return "—";
    }

    return dateFormatter.format(
      new Date(`${value}T00:00:00Z`)
    );
  }

  function formatAmount(
    amountCents: number
  ): string {
    return currencyFormatter.format(
      amountCents / 100
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">

      <div className="mx-auto max-w-[1500px]">

        <PageHeader
          title={t.title}
          description={t.description}
          actions={
            <>
              <Link
                href="/banka-hareketleri/aktarim-gecmisi"
                prefetch={false}
                className={secondaryButtonClass}
              >
                {t.historyAction}
              </Link>

              <Link
                href="/banka-aktarim"
                prefetch={false}
                className={primaryButtonClass}
              >
                {t.importAction}
              </Link>
            </>
          }
        />

        {result.ok && (

          <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

            <StatCard
              title={t.totalTransactions}
              value={result.summary.totalCount}
              description={summaryDescription}
              tone="brand"
            />

            <StatCard
              title={t.incoming}
              value={formatSummaryAmount(
                result.summary.incomingCents
              )}
              description={summaryDescription}
              tone="emerald"
            />

            <StatCard
              title={t.outgoing}
              value={formatSummaryAmount(
                result.summary.outgoingCents
              )}
              description={summaryDescription}
              tone="red"
            />

            <StatCard
              title={t.review}
              value={result.summary.needsReviewCount}
              description={summaryDescription}
              tone="amber"
            />

          </section>

        )}

        <SectionCard
          className="mb-6"
          title={t.filterTitle}
          actions={
            filters.batchId ? (
              <StatusPill tone="info">
                {t.batchFilter}:{" "}
                {filters.batchId.slice(0, 8)}…
              </StatusPill>
            ) : undefined
          }
        >

          <form
            method="get"
            action="/banka-hareketleri"
          >

            {filters.batchId && (
              <input
                type="hidden"
                name="batchId"
                value={filters.batchId}
              />
            )}

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

              <div className="min-w-0">
                <label
                  htmlFor="dateFrom"
                  className={labelClass}
                >
                  {t.dateFrom}
                </label>

                <input
                  id="dateFrom"
                  name="dateFrom"
                  type="date"
                  defaultValue={filters.dateFrom}
                  className={inputClass}
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="dateTo"
                  className={labelClass}
                >
                  {t.dateTo}
                </label>

                <input
                  id="dateTo"
                  name="dateTo"
                  type="date"
                  defaultValue={filters.dateTo}
                  className={inputClass}
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="direction"
                  className={labelClass}
                >
                  {t.direction}
                </label>

                <select
                  id="direction"
                  name="direction"
                  defaultValue={filters.direction}
                  className={inputClass}
                >
                  <option value="">
                    {t.allDirections}
                  </option>

                  <option value="incoming">
                    {t.incoming}
                  </option>

                  <option value="outgoing">
                    {t.outgoing}
                  </option>
                </select>
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="status"
                  className={labelClass}
                >
                  {t.status}
                </label>

                <select
                  id="status"
                  name="status"
                  defaultValue={filters.status}
                  className={inputClass}
                >
                  <option value="">
                    {t.allStatuses}
                  </option>

                  {statuses.map((status) => (
                    <option
                      key={status}
                      value={status}
                    >
                      {t.statuses[status]}
                    </option>
                  ))}
                </select>
              </div>

            </div>

            {!result.ok && (

              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700"
              >
                {t.invalidFilters}
              </div>

            )}

            <div className="mt-5 flex flex-wrap items-center justify-end gap-3">

              <Link
                href="/banka-hareketleri"
                prefetch={false}
                className={secondaryButtonClass}
              >
                {t.resetFilters}
              </Link>

              <button
                type="submit"
                className={primaryButtonClass}
              >
                {t.applyFilters}
              </button>

            </div>

          </form>

        </SectionCard>

        {result.ok && (

          <SectionCard
            title={t.tableTitle}
            description={t.tableDescription}
            actions={
              <StatusPill tone="info">
                {result.totalCount} {t.records}
              </StatusPill>
            }
          >

            {result.transactions.length === 0 ? (

              <EmptyState
                title={t.emptyTitle}
                description={
                  hasFilters
                    ? t.filteredEmpty
                    : t.emptyDescription
                }
                action={
                  <Link
                    href={
                      hasFilters
                        ? "/banka-hareketleri"
                        : "/banka-aktarim"
                    }
                    prefetch={false}
                    className={primaryButtonClass}
                  >
                    {hasFilters
                      ? t.resetFilters
                      : t.importAction}
                  </Link>
                }
              />

            ) : (

              <>

                <div className="overflow-x-auto rounded-2xl border border-slate-200">

                  <table className="kubifo-sticky-action w-full min-w-[1100px] text-left text-sm">

                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">

                      <tr>
                        <th scope="col" className="p-4">
                          {t.bookingDate}
                        </th>

                        <th scope="col" className="p-4">
                          {t.valueDate}
                        </th>

                        <th scope="col" className="p-4">
                          {t.counterparty}
                        </th>

                        <th scope="col" className="p-4">
                          {t.remittance}
                        </th>

                        <th
                          scope="col"
                          className="p-4 text-right"
                        >
                          {t.amount}
                        </th>

                        <th
                          scope="col"
                          className="p-4 text-center"
                        >
                          {t.status}
                        </th>
                        <th scope="col" className="p-4 text-right">
                          {t.actions}
                        </th>
                      </tr>

                    </thead>

                    <tbody className="divide-y divide-slate-200">

                      {result.transactions.map(
                        (transaction) => (
                          <tr
                            key={transaction.id}
                            className="align-top transition hover:bg-slate-50"
                          >

                            <td className="whitespace-nowrap p-4 font-medium">
                              {formatDate(
                                transaction.bookingDate
                              )}
                            </td>

                            <td className="whitespace-nowrap p-4 text-slate-600">
                              {formatDate(
                                transaction.valueDate
                              )}
                            </td>

                            <td className="max-w-[240px] break-words p-4 font-bold text-slate-900">
                              {transaction.counterpartyName ||
                                "—"}
                            </td>

                            <td className="max-w-[420px] whitespace-pre-wrap break-words p-4 text-slate-600">
                              {transaction.remittanceInformation ||
                                "—"}
                            </td>

                            <td
                              className={`whitespace-nowrap p-4 text-right font-black tabular-nums ${
                                transaction.amountCents > 0
                                  ? "text-emerald-700"
                                  : "text-red-700"
                              }`}
                            >
                              {transaction.amountCents > 0
                                ? "+"
                                : ""}

                              {formatAmount(
                                transaction.amountCents
                              )}
                            </td>

                            <td className="p-4 text-center">

                              <StatusPill
                                tone={
                                  statusTones[
                                    transaction.status
                                  ]
                                }
                              >
                                {
                                  t.statuses[
                                    transaction.status
                                  ]
                                }
                              </StatusPill>

                            </td>

                            <td className="whitespace-nowrap p-4 text-right">
                              <Link
                                href={`/banka-hareketleri/${encodeURIComponent(transaction.id)}`}
                                prefetch={false}
                                className={secondaryButtonClass}
                              >
                                {t.details}
                              </Link>
                            </td>
                          </tr>
                        )
                      )}

                    </tbody>

                  </table>

                </div>

                {result.totalPages > 1 && (

                  <nav
                    aria-label={t.page}
                    className="mt-5 flex flex-wrap items-center justify-between gap-3"
                  >

                    <p className="text-sm font-medium text-slate-500">
                      {t.page} {result.page} /{" "}
                      {result.totalPages}
                    </p>

                    <div className="flex items-center gap-2">

                      {result.page > 1 && (

                        <Link
                          href={buildPageHref(
                            filters,
                            result.page - 1
                          )}
                          prefetch={false}
                          className={secondaryButtonClass}
                        >
                          {t.previous}
                        </Link>

                      )}

                      {result.page <
                        Math.min(
                          result.totalPages,
                          10_000
                        ) && (

                        <Link
                          href={buildPageHref(
                            filters,
                            result.page + 1
                          )}
                          prefetch={false}
                          className={secondaryButtonClass}
                        >
                          {t.next}
                        </Link>

                      )}

                    </div>

                  </nav>

                )}

              </>

            )}

          </SectionCard>

        )}

      </div>

    </main>
  );
}