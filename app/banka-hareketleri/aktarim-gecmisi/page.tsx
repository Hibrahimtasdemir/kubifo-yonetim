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
  getBankImportBatches,
  type BankImportBatchStatus,
} from "@/lib/bank-import/get-bank-import-batches";

export const dynamic = "force-dynamic";

const PAGE_PATH =
  "/banka-hareketleri/aktarim-gecmisi";

type PageProps = {
  searchParams: Promise<{
    page?: string | string[];
  }>;
};

const copy = {
  tr: {
    title: "Banka Aktarım Geçmişi",

    description:
      "Daha önce aktarılan banka dökümlerini ve aktarım kayıtlarını görüntüleyin.",

    bankTransactions:
      "Banka Hareketleri",

    newImport:
      "Yeni Banka Dökümü Aktar",

    totalImports:
      "Toplam aktarım",

    totalImportsDescription:
      "Tüm banka dökümü aktarımları",

    pageTransactions:
      "Aktarılan hareketler",

    pageTransactionsDescription:
      "Bu sayfadaki aktarım kayıtlarında",

    historyTitle:
      "Aktarım kayıtları",

    historyDescription:
      "Her aktarım, bir banka dökümünün aktarım kaydını temsil eder.",

    date:
      "Aktarım tarihi",

    account:
      "Banka hesabı",

    format:
      "Dosya formatı",

    rowCount:
      "Hareket sayısı",

    reference:
      "Aktarım referansı",

    viewTransactions:
      "Hareketleri Gör",

    actions:
      "İşlemler",

    status:
      "Durum",

    records:
      "kayıt",

    emptyTitle:
      "Aktarım kaydı bulunamadı",

    emptyDescription:
      "Henüz bir banka dökümü aktarılmamış.",

    previous:
      "Önceki",

    next:
      "Sonraki",

    page:
      "Sayfa",

    statuses: {
      imported: "Aktarıldı",
      reviewed: "İncelendi",
      archived: "Arşivlendi",
    },
  },

  de: {
    title: "Bankimport-Verlauf",

    description:
      "Bereits importierte Bankauszüge und Importvorgänge anzeigen.",

    bankTransactions:
      "Bankbewegungen",

    newImport:
      "Neuen Bankauszug importieren",

    totalImports:
      "Importe insgesamt",

    totalImportsDescription:
      "Alle Bankauszugimporte",

    pageTransactions:
      "Importierte Buchungen",

    pageTransactionsDescription:
      "In den Importen auf dieser Seite",

    historyTitle:
      "Importverlauf",

    historyDescription:
      "Jeder Import stellt einen Bankauszugimport dar.",

    date:
      "Importdatum",

    account:
      "Bankkonto",

    format:
      "Dateiformat",

    rowCount:
      "Anzahl Buchungen",

    reference:
      "Importreferenz",

    viewTransactions:
      "Buchungen anzeigen",

    actions:
      "Aktionen",

    status:
      "Status",

    records:
      "Einträge",

    emptyTitle:
      "Keine Importe gefunden",

    emptyDescription:
      "Es wurden noch keine Bankauszüge importiert.",

    previous:
      "Zurück",

    next:
      "Weiter",

    page:
      "Seite",

    statuses: {
      imported: "Importiert",
      reviewed: "Geprüft",
      archived: "Archiviert",
    },
  },
} as const;

const statusTones = {
  imported: "success",
  reviewed: "info",
  archived: "neutral",
} as const satisfies Record<
  BankImportBatchStatus,
  "success" | "info" | "neutral"
>;

const primaryButtonClass =
  "inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-4 py-3 text-center text-sm font-bold text-white transition hover:bg-[#1c3443]";

const secondaryButtonClass =
  "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-100";

export default async function BankImportHistoryPage({
  searchParams,
}: PageProps) {
  await requireBankAccess();


  const params = await searchParams;

  const result = await getBankImportBatches(
    params.page
  );

  if (
    result.page > 1 &&
    result.page > result.totalPages
  ) {
    redirect(PAGE_PATH);
  }

  const locale = await getLocale();

  const language =
    locale === "de" ? "de" : "tr";

  const t = copy[language];

  const dateFormatter =
    new Intl.DateTimeFormat(
      language === "de" ? "de-DE" : "tr-TR",
      {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZone: "Europe/Berlin",
      }
    );

  const numberFormatter =
    new Intl.NumberFormat(
      language === "de" ? "de-DE" : "tr-TR"
    );

  const pageTransactionCount =
    result.batches.reduce(
      (total, batch) =>
        total + batch.rowCount,
      0
    );

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">

      <div className="mx-auto max-w-[1500px]">

        <PageHeader
          title={t.title}
          description={t.description}
          actions={
            <>
              <Link
                href="/banka-hareketleri"
                prefetch={false}
                className={secondaryButtonClass}
              >
                {t.bankTransactions}
              </Link>

              <Link
                href="/banka-aktarim"
                prefetch={false}
                className={primaryButtonClass}
              >
                {t.newImport}
              </Link>
            </>
          }
        />

        <section className="mb-6 grid gap-4 sm:grid-cols-2">

          <StatCard
            title={t.totalImports}
            value={numberFormatter.format(
              result.totalCount
            )}
            description={t.totalImportsDescription}
            tone="brand"
          />

          <StatCard
            title={t.pageTransactions}
            value={numberFormatter.format(
              pageTransactionCount
            )}
            description={t.pageTransactionsDescription}
            tone="emerald"
          />

        </section>

        <SectionCard
          title={t.historyTitle}
          description={t.historyDescription}
          actions={
            <StatusPill tone="info">
              {numberFormatter.format(
                result.totalCount
              )}{" "}
              {t.records}
            </StatusPill>
          }
        >

          {result.batches.length === 0 ? (

            <EmptyState
              title={t.emptyTitle}
              description={t.emptyDescription}
              action={
                <Link
                  href="/banka-aktarim"
                  prefetch={false}
                  className={primaryButtonClass}
                >
                  {t.newImport}
                </Link>
              }
            />

          ) : (

            <>

              <div className="overflow-x-auto rounded-2xl border border-slate-200">

                <table className="kubifo-sticky-action w-full min-w-[960px] text-left text-sm">

                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">

                    <tr>

                      <th scope="col" className="p-4">
                        {t.date}
                      </th>

                      <th scope="col" className="p-4">
                        {t.account}
                      </th>

                      <th scope="col" className="p-4">
                        {t.format}
                      </th>

                      <th
                        scope="col"
                        className="p-4 text-right"
                      >
                        {t.rowCount}
                      </th>

                      <th scope="col" className="p-4">
                        {t.reference}
                      </th>

                      <th
                        scope="col"
                        className="p-4 text-center"
                      >
                        {t.status}
                      </th>

                      <th
                        scope="col"
                        className="p-4 text-right"
                      >
                        {t.actions}
                      </th>

                    </tr>

                  </thead>

                  <tbody className="divide-y divide-slate-200">

                    {result.batches.map(
                      (batch) => (
                        <tr
                          key={batch.id}
                          className="align-top transition hover:bg-slate-50"
                        >

                          <td className="whitespace-nowrap p-4 font-medium">
                            {dateFormatter.format(
                              new Date(batch.createdAt)
                            )}
                          </td>

                          <td className="max-w-[280px] break-words p-4 font-bold text-slate-900">
                            {batch.financeAccountName}
                          </td>

                          <td className="whitespace-nowrap p-4 text-slate-600">
                            Sparkasse CSV
                          </td>

                          <td className="whitespace-nowrap p-4 text-right font-black tabular-nums text-slate-900">
                            {numberFormatter.format(
                              batch.rowCount
                            )}
                          </td>

                          <td
                            className="whitespace-nowrap p-4 font-mono text-xs text-slate-500"
                            title={batch.id}
                          >
                            {batch.id.slice(0, 8)}…
                          </td>

                          <td className="p-4 text-center">

                            <StatusPill
                              tone={statusTones[
                                batch.status
                              ]}
                            >
                              {
                                t.statuses[
                                  batch.status
                                ]
                              }
                            </StatusPill>

                          </td>

                          <td className="whitespace-nowrap p-4 text-right">

                            <Link
                              href={`/banka-hareketleri?batchId=${encodeURIComponent(batch.id)}`}
                              prefetch={false}
                              className={secondaryButtonClass}
                            >
                              {t.viewTransactions}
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
                        href={`${PAGE_PATH}?page=${result.page - 1}`}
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
                        href={`${PAGE_PATH}?page=${result.page + 1}`}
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

      </div>

    </main>
  );
}