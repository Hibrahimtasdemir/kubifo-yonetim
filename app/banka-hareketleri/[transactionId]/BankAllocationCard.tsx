import "server-only";

import Link from "next/link";

import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";

import type {
  BankTransactionAllocation,
} from "@/lib/bank-import/get-bank-transaction-allocation";

import BankAllocationForm from "./BankAllocationForm";


type Props = {
  german: boolean;

  record: Exclude<
    BankTransactionAllocation,
    { kind: "none" }
  >;
};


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


export default function BankAllocationCard({
  german,
  record,
}: Props) {

  const title = german
    ? "Zahlungszuordnung"
    : "Ödeme Eşleştirmesi";

  if (record.kind === "inconsistent") {
    return (
      <SectionCard
        title={title}
        className="mb-6"
        actions={
          <StatusPill tone="warning">
            {
              german
                ? "Prüfung erforderlich"
                : "İnceleme gerekli"
            }
          </StatusPill>
        }
      >

        <div
          role="alert"
          className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          {
            german
              ? "Die Zuordnungsdaten sind nicht eindeutig oder nicht konsistent. Weitere Änderungen wurden gesperrt."
              : "Eşleştirme bilgileri kesin veya tutarlı değil. Yeni işlemler devre dışı bırakıldı."
          }
        </div>

      </SectionCard>
    );
  }

  const allocation = record.allocation;

  const reversed = record.kind === "reversed";

  const currencyFormatter = new Intl.NumberFormat(
    "de-DE",
    {
      style: "currency",
      currency: "EUR",
    }
  );

  const monthFormatter = new Intl.DateTimeFormat(
    german ? "de-DE" : "tr-TR",
    {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }
  );

  const dateFormatter = new Intl.DateTimeFormat(
    german ? "de-DE" : "tr-TR",
    {
      dateStyle: "short",
      timeStyle: "short",
      hourCycle: "h23",
      timeZone: "Europe/Berlin",
    }
  );

  return (
    <SectionCard
      title={title}
      className="mb-6"
      actions={
        <StatusPill
          tone={reversed ? "warning" : "success"}
        >
          {
            reversed
              ? (
                  german
                    ? "Rückgängig gemacht"
                    : "Geri alındı"
                )
              : (
                  german
                    ? "Zugeordnet"
                    : "Eşleştirildi"
                )
          }
        </StatusPill>
      }
    >

      <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <DetailField
          label={german ? "Schüler" : "Öğrenci"}
          value={allocation.studentName}
        />

        <DetailField
          label={
            german
              ? "Beitragsmonat"
              : "Aidat dönemi"
          }
          value={monthFormatter.format(
            new Date(`${allocation.forMonth}T00:00:00Z`)
          )}
        />

        <DetailField
          label={
            german
              ? "Zahlungsbetrag"
              : "Ödeme tutarı"
          }
          value={currencyFormatter.format(
            allocation.amountCents / 100
          )}
        />

        <DetailField
          label={
            german
              ? "Belegnummer"
              : "Makbuz numarası"
          }
          value={allocation.receiptNumber}
        />

        <DetailField
          label={
            german
              ? "Zahlungsstatus"
              : "Ödeme durumu"
          }
          value={
            reversed
              ? (german ? "Storniert" : "İptal edildi")
              : (german ? "Gebucht" : "Kaydedildi")
          }
        />

        <DetailField
          label={
            german
              ? "Zuordnungsdatum"
              : "Eşleştirme tarihi"
          }
          value={dateFormatter.format(
            new Date(allocation.createdAt)
          )}
        />

        {allocation.reversedAt && (
          <DetailField
            label={
              german
                ? "Rücknahmedatum"
                : "Geri alma tarihi"
            }
            value={dateFormatter.format(
              new Date(allocation.reversedAt)
            )}
          />
        )}

      </dl>

      <div className="mt-4 flex justify-end">

        <Link
          href={`/odemeler/${encodeURIComponent(allocation.paymentId)}`}
          prefetch={false}
          className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700"
        >
          {
            german
              ? "Zahlung anzeigen"
              : "Ödemeyi Görüntüle"
          }
        </Link>

      </div>

      {reversed ? (
        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
          {
            german
              ? "Die Zahlungs- und Zuordnungshistorie bleibt erhalten. Diese Bankbewegung kann nicht erneut zugeordnet werden."
              : "Ödeme ve eşleştirme geçmişi korunmaktadır. Bu banka hareketi yeniden onaylanamaz."
          }
        </div>
      ) : (
        <BankAllocationForm
          key={allocation.allocationId}
          german={german}
          mode="reverse"
          transactionId={allocation.transactionId}
        />
      )}

    </SectionCard>
  );
}