import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";

import { requireBankAccess } from "@/lib/bank-import/require-bank-access";

import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";

import {
  getBankTransactionDetail,
} from "@/lib/bank-import/get-bank-transaction-detail";

import BankCourseFeeSuggestion from "./BankCourseFeeSuggestion";
import BankAllocationCard from "./BankAllocationCard";

import {
  getBankTransactionAllocation,
} from "@/lib/bank-import/get-bank-transaction-allocation";

import type {
  BankTransactionStatus,
} from "@/lib/bank-import/get-bank-transactions";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{
    transactionId: string;
  }>;
};

const copy = {
  tr: {
    title: "Banka Hareketi Detayı",

    description:
      "Banka hareketinin bilgilerini ve muhtemel mükerrer işlemleri inceleyin.",

    backToList: "Banka Hareketleri",
    viewBatch: "Bu Aktarımın Hareketleri",

    incoming: "Gelen işlem",
    outgoing: "Giden işlem",

    amount: "İşlem tutarı",
    status: "İşlem durumu",
    duplicateCount: "Benzer hareketler",

    information: "İşlem bilgileri",

    bookingDate: "İşlem tarihi",
    valueDate: "Valör tarihi",

    account: "Banka hesabı",

    counterparty: "Gönderen / Alıcı",
    remittance: "Açıklama",

    sourceRowNumber: "CSV satır numarası",

    batchReference: "Aktarım referansı",
    importDate: "Aktarım tarihi",
    transactionReference: "İşlem referansı",
    reviewedAt: "İnceleme tarihi",

    duplicateTitle: "Muhtemel mükerrer işlemler",

    duplicateWarning:
      "Aynı işlem özelliklerine sahip başka banka hareketleri bulundu. Bu hareketler gerçek ve birbirinden bağımsız ödemeler olabilir. Manuel inceleme gereklidir.",

    duplicateEmpty:
      "Aynı karşılaştırma fingerprint'ine sahip başka bir hareket bulunamadı. Bu sonuç işlemin kesin olarak benzersiz olduğunu göstermez.",

    duplicateUnavailable:
      "Bu hareket için karşılaştırma bilgisi bulunmadığından mükerrer işlem kontrolü yapılamıyor.",

    sameBatch: "Aynı aktarım",
    differentBatch: "Farklı aktarım",

    sourceBatch: "Kaynak aktarım",

    details: "Detay",
    actions: "İşlemler",

    showing: "Gösterilen kayıt",
    total: "Toplam",

    readOnly:
      "Bu ekran yalnızca inceleme amaçlıdır. Henüz ödeme veya makbuz oluşturulmaz.",

    statuses: {
      pending: "Bekliyor",
      needs_review: "İncelenecek",
      partially_allocated: "Kısmen eşleştirildi",
      allocated: "Eşleştirildi",
      ignored: "Hariç tutuldu",
    },
  },

  de: {
    title: "Bankbewegungsdetails",

    description:
      "Informationen zur Bankbewegung und mögliche Dubletten prüfen.",

    backToList: "Bankbewegungen",
    viewBatch: "Buchungen dieses Imports",

    incoming: "Geldeingang",
    outgoing: "Geldausgang",

    amount: "Buchungsbetrag",
    status: "Buchungsstatus",
    duplicateCount: "Ähnliche Buchungen",

    information: "Buchungsinformationen",

    bookingDate: "Buchungsdatum",
    valueDate: "Wertstellung",

    account: "Bankkonto",

    counterparty: "Auftraggeber / Empfänger",
    remittance: "Verwendungszweck",

    sourceRowNumber: "CSV-Zeilennummer",

    batchReference: "Importreferenz",
    importDate: "Importdatum",
    transactionReference: "Buchungsreferenz",
    reviewedAt: "Prüfdatum",

    duplicateTitle: "Mögliche Dubletten",

    duplicateWarning:
      "Weitere Bankbewegungen mit übereinstimmenden Buchungsmerkmalen wurden gefunden. Diese können gültige, voneinander unabhängige Zahlungen sein. Eine manuelle Prüfung ist erforderlich.",

    duplicateEmpty:
      "Keine weitere Buchung mit demselben Vergleichsfingerabdruck gefunden. Dies beweist nicht, dass die Buchung eindeutig ist.",

    duplicateUnavailable:
      "Für diese Bankbewegung liegen keine Vergleichsinformationen vor. Eine Dublettenprüfung ist nicht möglich.",

    sameBatch: "Gleicher Import",
    differentBatch: "Anderer Import",

    sourceBatch: "Quellimport",

    details: "Details",
    actions: "Aktionen",

    showing: "Angezeigte Einträge",
    total: "Gesamt",

    readOnly:
      "Diese Ansicht dient ausschließlich der Prüfung. Es werden noch keine Zahlungen oder Belege erstellt.",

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

const primaryButtonClass =
  "inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-4 py-3 text-center text-sm font-bold text-white transition hover:bg-[#1c3443]";

const secondaryButtonClass =
  "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-100";

function DetailField({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50 p-4">

      <dt className="text-xs font-bold text-slate-500">
        {label}
      </dt>

      <dd className="mt-2 break-words text-sm font-bold text-slate-900">
        {value}
      </dd>

    </div>
  );
}

export default async function BankTransactionDetailPage({
  params,
}: PageProps) {
  await requireBankAccess();


  const { transactionId } = await params;

  const transaction =
    await getBankTransactionDetail(
      transactionId
    );

  if (!transaction) {
    notFound();
  }

  const allocation =
    await getBankTransactionAllocation(transaction);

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
        timeZone: "UTC",
      }
    );

  const dateTimeFormatter =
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

  function formatDateTime(
    value: string | null
  ): string {

    if (!value) {
      return "—";
    }

    return dateTimeFormatter.format(
      new Date(value)
    );
  }

  function formatAmount(
    amountCents: number
  ): string {

    const amount =
      currencyFormatter.format(
        amountCents / 100
      );

    return amountCents > 0
      ? `+${amount}`
      : amount;
  }

  const isIncoming =
    transaction.amountCents > 0;

  const hasDuplicates =
    transaction.duplicateCandidateCount > 0;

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
                {t.backToList}
              </Link>

              <Link
                href={`/banka-hareketleri?batchId=${encodeURIComponent(transaction.batchId)}`}
                prefetch={false}
                className={primaryButtonClass}
              >
                {t.viewBatch}
              </Link>
            </>
          }
        />

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">

          <StatCard
            title={t.amount}
            value={formatAmount(
              transaction.amountCents
            )}
            description={
              isIncoming
                ? t.incoming
                : t.outgoing
            }
            tone={
              isIncoming
                ? "emerald"
                : "red"
            }
          />

          <StatCard
            title={t.status}
            value={
              <StatusPill
                tone={statusTones[
                  transaction.status
                ]}
              >
                {
                  t.statuses[
                    transaction.status
                  ]
                }
              </StatusPill>
            }
            tone="slate"
          />

          <StatCard
            title={t.duplicateCount}
            value={
              transaction.duplicateCheckAvailable
                ? transaction.duplicateCandidateCount
                : "—"
            }
            tone={
              hasDuplicates
                ? "amber"
                : "slate"
            }
          />

        </section>

        <SectionCard
          className="mb-6"
          title={t.information}
        >

          <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

            <DetailField
              label={t.counterparty}
              value={
                transaction.counterpartyName ||
                "—"
              }
            />

            <DetailField
              label={t.account}
              value={
                transaction.financeAccountName
              }
            />

            <DetailField
              label={t.bookingDate}
              value={formatDate(
                transaction.bookingDate
              )}
            />

            <DetailField
              label={t.valueDate}
              value={formatDate(
                transaction.valueDate
              )}
            />

            <DetailField
              label={t.sourceRowNumber}
              value={String(
                transaction.sourceRowNumber
              )}
            />

            <DetailField
              label={t.batchReference}
              value={`${transaction.batchId.slice(0, 8)}…`}
            />

            <DetailField
              label={t.importDate}
              value={formatDateTime(
                transaction.batchCreatedAt
              )}
            />

            <DetailField
              label={t.transactionReference}
              value={transaction.id}
            />

            {transaction.reviewedAt && (

              <DetailField
                label={t.reviewedAt}
                value={formatDateTime(
                  transaction.reviewedAt
                )}
              />

            )}

          </dl>

          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-5">

            <p className="text-xs font-bold text-slate-500">
              {t.remittance}
            </p>

            <p className="mt-3 whitespace-pre-wrap break-words text-base leading-7 text-slate-900">
              {
                transaction.remittanceInformation ||
                "—"
              }
            </p>

          </div>

        </SectionCard>

        <SectionCard
          className="mb-6"
          title={t.duplicateTitle}
          actions={
            <StatusPill
              tone={
                hasDuplicates
                  ? "warning"
                  : "neutral"
              }
            >
              {t.duplicateCount}:{" "}
              {
                transaction.duplicateCheckAvailable
                  ? transaction.duplicateCandidateCount
                  : "—"
              }
            </StatusPill>
          }
        >

          {!transaction.duplicateCheckAvailable ? (

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-700">
              {t.duplicateUnavailable}
            </div>

          ) : !hasDuplicates ? (

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-700">
              {t.duplicateEmpty}
            </div>

          ) : (

            <>

              <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-800">
                {t.duplicateWarning}
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-200">

                <table className="kubifo-sticky-action w-full min-w-[980px] text-left text-sm">

                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">

                    <tr>

                      <th scope="col" className="p-4">
                        {t.bookingDate}
                      </th>

                      <th scope="col" className="p-4">
                        {t.valueDate}
                      </th>

                      <th scope="col" className="p-4">
                        {t.sourceBatch}
                      </th>

                      <th scope="col" className="p-4">
                        {t.sourceRowNumber}
                      </th>

                      <th
                        scope="col"
                        className="p-4 text-right"
                      >
                        {t.amount}
                      </th>

                      <th scope="col" className="p-4">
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

                    {transaction.duplicateCandidates.map(
                      (candidate) => (
                        <tr
                          key={candidate.id}
                          className="align-top transition hover:bg-slate-50"
                        >

                          <td className="whitespace-nowrap p-4 font-medium">
                            {formatDate(
                              candidate.bookingDate
                            )}
                          </td>

                          <td className="whitespace-nowrap p-4 text-slate-600">
                            {formatDate(
                              candidate.valueDate
                            )}
                          </td>

                          <td className="p-4">

                            <StatusPill
                              tone={
                                candidate.batchId ===
                                transaction.batchId
                                  ? "warning"
                                  : "info"
                              }
                            >
                              {
                                candidate.batchId ===
                                transaction.batchId
                                  ? t.sameBatch
                                  : t.differentBatch
                              }
                            </StatusPill>

                            <p className="mt-2 font-mono text-xs text-slate-500">
                              {candidate.batchId.slice(0, 8)}…
                            </p>

                          </td>

                          <td className="p-4 font-medium">
                            {candidate.sourceRowNumber}
                          </td>

                          <td
                            className={`whitespace-nowrap p-4 text-right font-black tabular-nums ${
                              candidate.amountCents > 0
                                ? "text-emerald-700"
                                : "text-red-700"
                            }`}
                          >
                            {formatAmount(
                              candidate.amountCents
                            )}
                          </td>

                          <td className="p-4">

                            <StatusPill
                              tone={statusTones[
                                candidate.status
                              ]}
                            >
                              {
                                t.statuses[
                                  candidate.status
                                ]
                              }
                            </StatusPill>

                          </td>

                          <td className="p-4 text-right">

                            <Link
                              href={`/banka-hareketleri/${encodeURIComponent(candidate.id)}`}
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

              <p className="mt-4 text-sm text-slate-500">
                {t.showing}:{" "}
                {transaction.duplicateCandidates.length}
                {" / "}
                {t.total}:{" "}
                {transaction.duplicateCandidateCount}
              </p>

            </>

          )}

        </SectionCard>

        {allocation.kind === "none" ? (
          <BankCourseFeeSuggestion
            transaction={transaction}
            german={language === "de"}
          />
        ) : (
          <BankAllocationCard
            record={allocation}
            german={language === "de"}
          />
        )}



      </div>

    </main>
  );
}