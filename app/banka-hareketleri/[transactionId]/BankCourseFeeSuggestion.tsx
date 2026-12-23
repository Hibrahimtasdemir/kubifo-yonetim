import "server-only";

import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";

import BankAllocationForm from "./BankAllocationForm";

import {
  getBankCourseFeeSuggestion,
  type BankCourseFeeSuggestion,
} from "@/lib/bank-import/get-bank-course-fee-suggestion";

import type {
  BankTransactionDetail,
} from "@/lib/bank-import/get-bank-transaction-detail";

type Props = {
  transaction: BankTransactionDetail;
  german: boolean;
};

const copy = {
  tr: {
    title: "Aidat Eşleştirme Önerisi",

    description:
      "Öğrenci, aidat dönemi ve mevcut kalan aidat tutarına göre hesaplanan öneri.",

    amount: "Banka hareketi tutarı",
    period: "Aidat dönemi",
    student: "Önerilen öğrenci",
    remaining: "Kalan aidat borcu",

    notDetermined: "Belirlenemedi",

    duplicateWarning:
      "Bu hareket için muhtemel mükerrer işlemler bulunmaktadır. Aidat önerisi, mükerrer işlem incelemesinin yerine geçmez.",

    readOnly:
      "Bu öneri bilgilendirme amaçlıdır. Henüz ödeme kaydı veya makbuz oluşturulmaz.",

    fallbackReason:
      "Manuel inceleme gereklidir.",

    statuses: {
      suggested: "Eşleştirme önerisi",
      needs_review: "Manuel inceleme",
      unmatched: "Eşleşmedi",
      not_applicable: "Uygulanamaz",
    },

    periodSources: {
      explicit:
        "Açıklamada açıkça belirtilmiş",

      month_name:
        "Ay adından tahmin edildi",

      booking_date:
        "İşlem tarihinden tahmin edildi",

      ambiguous:
        "Aidat dönemi belirsiz",
    },

    reasons: {
      not_positive_income:
        "Bu hareket gelen bir aidat ödemesi değildir.",

      transaction_not_open:
        "Bu hareketin mevcut durumu yeni aidat eşleştirme önerisine uygun değildir.",

      month_missing_or_ambiguous:
        "Aidat dönemi açık ve kesin olarak belirtilmemiştir.",

      multiple_students_named:
        "Açıklamada birden fazla uygun öğrenci bulunmuştur.",

      shared_payer_or_guardian:
        "Gönderen birden fazla uygun öğrenciyle ilişkilidir.",

      no_unique_student:
        "Ödenmemiş aidatı bulunan uygun ve tekil bir öğrenci belirlenemedi.",

      amount_differs:
        "Ödeme tutarı kalan aidat borcuyla tam olarak eşleşmiyor.",

      unique_name_month_amount:
        "Öğrenci, aidat dönemi ve kalan aidat tutarı eşleşiyor.",

      candidate_not_available:
        "Eşleştirme adayı doğrulanamadı.",
    },
  },

  de: {
    title: "Kursbeitrags-Zuordnungsvorschlag",

    description:
      "Vorschlag auf Grundlage des Schülers, des Beitragsmonats und des aktuell offenen Kursbeitrags.",

    amount: "Buchungsbetrag",
    period: "Beitragsmonat",
    student: "Vorgeschlagener Schüler",
    remaining: "Offener Kursbeitrag",

    notDetermined: "Nicht ermittelt",

    duplicateWarning:
      "Für diese Buchung bestehen mögliche Dubletten. Der Zuordnungsvorschlag ersetzt keine Dublettenprüfung.",

    readOnly:
      "Dieser Vorschlag dient nur zur Information. Es werden noch keine Zahlungen oder Belege erstellt.",

    fallbackReason:
      "Eine manuelle Prüfung ist erforderlich.",

    statuses: {
      suggested: "Zuordnungsvorschlag",
      needs_review: "Manuelle Prüfung",
      unmatched: "Nicht zugeordnet",
      not_applicable: "Nicht anwendbar",
    },

    periodSources: {
      explicit:
        "Im Verwendungszweck ausdrücklich angegeben",

      month_name:
        "Aus dem Monatsnamen abgeleitet",

      booking_date:
        "Aus dem Buchungsdatum abgeleitet",

      ambiguous:
        "Beitragsmonat nicht eindeutig",
    },

    reasons: {
      not_positive_income:
        "Diese Buchung ist kein eingehender Kursbeitrag.",

      transaction_not_open:
        "Der aktuelle Buchungsstatus erlaubt keinen neuen Zuordnungsvorschlag.",

      month_missing_or_ambiguous:
        "Der Beitragsmonat wurde nicht eindeutig angegeben.",

      multiple_students_named:
        "Im Verwendungszweck wurden mehrere geeignete Schüler gefunden.",

      shared_payer_or_guardian:
        "Der Auftraggeber ist mehreren geeigneten Schülern zugeordnet.",

      no_unique_student:
        "Es konnte kein eindeutiger geeigneter Schüler mit offenem Kursbeitrag ermittelt werden.",

      amount_differs:
        "Der Zahlungsbetrag entspricht nicht genau dem offenen Kursbeitrag.",

      unique_name_month_amount:
        "Schüler, Beitragsmonat und offener Kursbeitrag stimmen überein.",

      candidate_not_available:
        "Der Zuordnungskandidat konnte nicht bestätigt werden.",
    },
  },
} as const;

const statusTones = {
  suggested: "success",
  needs_review: "warning",
  unmatched: "neutral",
  not_applicable: "neutral",
} as const satisfies Record<
  BankCourseFeeSuggestion["status"],
  "success" | "warning" | "neutral"
>;

function SuggestionField({
  label,
  value,
  description,
}: {
  label: string;
  value: string;
  description?: string;
}) {

  return (
    <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50 p-4">

      <dt className="text-xs font-bold text-slate-500">
        {label}
      </dt>

      <dd className="mt-2 break-words text-lg font-black text-slate-900">
        {value}
      </dd>

      {description && (
        <p className="mt-2 text-xs leading-5 text-slate-500">
          {description}
        </p>
      )}

    </div>
  );
}

export default async function BankCourseFeeSuggestion({
  transaction,
  german,
}: Props) {

  const t = german
    ? copy.de
    : copy.tr;

  const suggestion =
    await getBankCourseFeeSuggestion(
      transaction
    );

  const currencyFormatter =
    new Intl.NumberFormat("de-DE", {
      style: "currency",
      currency: "EUR",
    });

  const monthFormatter =
    new Intl.DateTimeFormat(
      german ? "de-DE" : "tr-TR",
      {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }
    );

  const period = suggestion.periodHint?.month
    ? monthFormatter.format(
        new Date(
          `${suggestion.periodHint.month}T00:00:00Z`
        )
      )
    : t.notDetermined;

  const periodDescription =
    suggestion.periodHint
      ? t.periodSources[
          suggestion.periodHint.source
        ]
      : undefined;

  const reasons: Readonly<Record<string, string>> =
    t.reasons;

  const reason =
    reasons[suggestion.reason] ??
    t.fallbackReason;

  const isApplicable =
    suggestion.status !== "not_applicable";

  const hasDuplicateWarning =
    isApplicable &&
    transaction.duplicateCandidateCount > 0;

  return (
    <SectionCard
      className="mb-6"
      title={t.title}
      description={t.description}
      actions={
        <StatusPill
          tone={statusTones[
            suggestion.status
          ]}
        >
          {
            t.statuses[
              suggestion.status
            ]
          }
        </StatusPill>
      }
    >

      {isApplicable && (

        <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

          <SuggestionField
            label={t.amount}
            value={currencyFormatter.format(
              transaction.amountCents / 100
            )}
          />

          <SuggestionField
            label={t.period}
            value={period}
            description={periodDescription}
          />

          <SuggestionField
            label={t.student}
            value={
              suggestion.suggestedStudentName ??
              t.notDetermined
            }
          />

          <SuggestionField
            label={t.remaining}
            value={
              suggestion.remainingCents !== null
                ? currencyFormatter.format(
                    suggestion.remainingCents / 100
                  )
                : "—"
            }
          />

        </dl>

      )}

      <div
        className={`${
          isApplicable ? "mt-4 " : ""
        }rounded-2xl border p-4 text-sm leading-6 ${
          suggestion.status === "suggested"
            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
            : suggestion.status === "needs_review"
              ? "border-amber-200 bg-amber-50 text-amber-800"
              : "border-slate-200 bg-slate-50 text-slate-700"
        }`}
      >
        {reason}
      </div>

      {hasDuplicateWarning && (

        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-800">
          {t.duplicateWarning}
        </div>

      )}

      {(
        transaction.status === "pending" &&
        transaction.duplicateCheckAvailable &&
        transaction.duplicateCandidateCount === 0 &&
        transaction.amountCents > 0 &&
        suggestion.status === "suggested" &&
        suggestion.suggestedStudentId &&
        suggestion.periodHint?.source === "explicit" &&
        suggestion.periodHint.month &&
        suggestion.remainingCents === transaction.amountCents
      ) ? (
        <BankAllocationForm
          key={`${transaction.id}:${suggestion.suggestedStudentId}:${suggestion.periodHint.month}:${transaction.amountCents}`}
          german={german}
          mode="approve"
          transactionId={transaction.id}
          studentId={suggestion.suggestedStudentId}
          forMonth={suggestion.periodHint.month}
          amountCents={transaction.amountCents}
        />
      ) : (
        <p className="mt-4 text-xs leading-5 text-slate-500">
          {t.readOnly}
        </p>
      )}

    </SectionCard>
  );
}