"use client";

import {
  useActionState,
  useState,
  startTransition,
  type FormEvent,
} from "react";

import {
  previewBankCsv,
  type PreviewState,
} from "./actions";
import { buttonClass } from "@/lib/ui/button-class";

import BankImportConfirmation
  from "./BankImportConfirmation";

const emptyPreviewState: PreviewState = {
  error: null,

  totalRows: 0,
  eligibleCount: 0,

  pendingBankCount: 0,
  zeroAmountCount: 0,
  unknownStatusCount: 0,

  incomingCount: 0,
  outgoingCount: 0,

  incomingTotal: "0,00",
  outgoingTotal: "0,00",

  previewFileSha256: null,
  previewEncoding: null,
  previewTicket: null,
  importBlockReason: null,

  rows: [],
};

type Props = {
  german: boolean;
};

function formatCents(cents: number): string {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(cents / 100);
}

function getMatchReasonLabel(
  reason: string,
  german: boolean
): string {
  const labels: Record<
    string,
    [string, string]
  > = {
    month_missing_or_ambiguous: [
      "Ödeme dönemi belirlenemedi",
      "Zahlungsmonat nicht eindeutig",
    ],

    shared_payer_or_guardian: [
      "Veli birden fazla öğrenciyle ilişkili",
      "Zahler ist mehreren Schülern zugeordnet",
    ],

    multiple_students_named: [
      "Birden fazla öğrenci adı bulundu",
      "Mehrere Schülernamen gefunden",
    ],

    amount_differs: [
      "Tutar kalan aidatla uyuşmuyor",
      "Betrag stimmt nicht mit dem Restbeitrag überein",
    ],

    no_unique_student: [
      "Öğrenci belirlenemedi",
      "Kein eindeutiger Schüler gefunden",
    ],

    not_positive_income: [
      "Gelen aidat ödemesi değil",
      "Keine eingehende Beitragszahlung",
    ],

    unique_name_month_amount: [
      "İsim, dönem ve tutar eşleşti",
      "Name, Zeitraum und Betrag stimmen überein",
    ],
  };

  const label = labels[reason];

  if (!label) {
    return german
      ? "Manuelle Prüfung erforderlich"
      : "Manuel kontrol gerekli";
  }

  return label[german ? 1 : 0];
}

export default function BankCsvPreview({
  german,
}: Props) {
  const [state, formAction, pending] =
    useActionState(
      previewBankCsv,
      emptyPreviewState
    );

  const [previewedFile, setPreviewedFile] =
    useState<File | null>(null);

  const [previewVersion, setPreviewVersion] =
    useState(0);

  const [importBusy, setImportBusy] =
    useState(false);

  const busy = pending || importBusy;

  function invalidatePreview() {
    setPreviewedFile(null);
  }

  function handlePreview(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (busy) {
      return;
    }

    const formData = new FormData(
      event.currentTarget
    );

    const file = formData.get("file");

    if (!(file instanceof File)) {
      return;
    }

    setPreviewedFile(file);

    setPreviewVersion(
      (previous) => previous + 1
    );

    startTransition(() => {
      formAction(formData);
    });
  }

  const t = german
    ? {
        heading: "Sparkasse CSV-Vorschau",
        file: "CSV-Datei",
        encoding: "Zeichencodierung",
        preview: "Datei prüfen",
        processing: "Wird geprüft...",

        incoming: "Eingänge",
        outgoing: "Ausgänge",
        count: "CSV-Zeilen",

        date: "Buchungsdatum",
        person: "Gegenpartei",
        purpose: "Verwendungszweck",
        amount: "Betrag",
        match: "Zuordnung",

        suggested: "Vorschlag",
        review: "Prüfen",
        unmatched: "Nicht zugeordnet",

        warning:
          "Nur Vorschau. Es werden keine Zahlungen gespeichert.",

        limited:
          "Es werden maximal 20 relevante Buchungen angezeigt.",

        eligible:
          "Für den Import grundsätzlich geeignet",

        excluded:
          "Nicht in der Vorschau berücksichtigt",

        pendingBank:
          "Vorgemerkte Umsätze",

        zeroAmount:
          "Buchungen mit 0,00 €",

        unknownStatus:
          "Buchungsstatus unbekannt. Diese Umsätze dürfen nicht importiert werden.",

        unknownStatusPreview:
          "Diese Umsätze werden nur zur Vorschau angezeigt.",

        empty:
          "Keine relevanten Buchungen zur Anzeige vorhanden.",
      }
    : {
        heading: "Sparkasse CSV Ön İzleme",
        file: "CSV dosyası",
        encoding: "Dosya kodlaması",
        preview: "Dosyayı kontrol et",
        processing: "Kontrol ediliyor...",

        incoming: "Gelen işlemler",
        outgoing: "Giden işlemler",
        count: "CSV satırı",

        date: "İşlem tarihi",
        person: "Gönderen / Alıcı",
        purpose: "Açıklama",
        amount: "Tutar",
        match: "Eşleştirme",

        suggested: "Öneri",
        review: "Kontrol gerekli",
        unmatched: "Eşleşmedi",

        warning:
          "Yalnızca ön izleme. Hiçbir ödeme kaydedilmez.",

        limited:
          "En fazla 20 ilgili işlem gösterilir.",

        eligible:
          "Aktarıma aday banka hareketi",

        excluded:
          "Ön izlemeye dahil edilmeyen hareketler",

        pendingBank:
          "Provizyondaki işlemler",

        zeroAmount:
          "0,00 € tutarlı işlemler",

        unknownStatus:
          "İşlem durumu bilinmiyor. Bu hareketler aktarıma uygun değildir.",

        unknownStatusPreview:
          "Bu hareketler yalnızca ön izleme için gösterilmektedir.",

        empty:
          "Gösterilebilecek banka hareketi bulunamadı.",
      };

  const excludedCount =
    state.pendingBankCount +
    state.zeroAmountCount;

  return (
    <section className="space-y-6">
      <form
        onSubmit={handlePreview}
        className="rounded-2xl border border-slate-300 bg-white p-5 shadow-sm"
      >
        <h2 className="text-xl font-bold text-slate-950">
          {t.heading}
        </h2>

        <p className="mt-2 text-sm text-slate-600">
          {t.warning}
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm font-semibold text-slate-800">
            <span className="block">
              {t.file}
            </span>

            <input
              type="file"
              name="file"
              accept=".csv,text/csv"
              required
              disabled={busy}
              onChange={invalidatePreview}
              className="block w-full rounded-lg border border-slate-300 p-3"
            />
          </label>

          <label className="space-y-2 text-sm font-semibold text-slate-800">
            <span className="block">
              {t.encoding}
            </span>

            <select
              name="encoding"
              defaultValue="utf-8"
              disabled={busy}
              onChange={invalidatePreview}
              className="min-h-12 w-full rounded-lg border border-slate-300 p-3"
            >
              <option value="utf-8">
                UTF-8
              </option>

              <option value="windows-1252">
                Windows-1252
              </option>

              <option value="iso-8859-15">
                ISO-8859-15
              </option>
            </select>
          </label>
        </div>

        <button
          type="submit"
          disabled={busy}
          className={buttonClass({ variant: "primary", className: "mt-5" })}
        >
          {pending
            ? t.processing
            : t.preview}
        </button>
      </form>

      {!pending &&
        previewedFile &&
        state.error && (
          <div
            role="alert"
            className="rounded-xl border border-red-300 bg-red-50 p-4 text-red-800"
          >
            {state.error}
          </div>
        )}

      {!pending &&
        previewedFile &&
        !state.error &&
        state.totalRows > 0 && (
          <div className="space-y-4">

            {/* Summary */}

            <div className="grid gap-3 md:grid-cols-3">
              <Summary
                label={t.count}
                value={String(state.totalRows)}
              />

              <Summary
                label={`${t.incoming} (${state.incomingCount})`}
                value={`${state.incomingTotal} €`}
              />

              <Summary
                label={`${t.outgoing} (${state.outgoingCount})`}
                value={`${state.outgoingTotal} €`}
              />
            </div>

            {/* Eligibility information */}

            <div className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-700">
              <span className="font-semibold">
                {t.eligible}:
              </span>

              {" "}

              <span className="font-bold text-emerald-700">
                {state.eligibleCount}
              </span>
            </div>

            {/* Excluded movements */}

            {excludedCount > 0 && (
              <div
                role="status"
                className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
              >
                <p className="font-bold">
                  {t.excluded}: {excludedCount}
                </p>

                <ul className="mt-2 space-y-1">
                  {state.pendingBankCount > 0 && (
                    <li>
                      {t.pendingBank}:{" "}
                      <strong>
                        {state.pendingBankCount}
                      </strong>
                    </li>
                  )}

                  {state.zeroAmountCount > 0 && (
                    <li>
                      {t.zeroAmount}:{" "}
                      <strong>
                        {state.zeroAmountCount}
                      </strong>
                    </li>
                  )}
                </ul>
              </div>
            )}

            {/* Unknown booking status */}

            {state.unknownStatusCount > 0 && (
              <div
                role="status"
                className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
              >
                <p className="font-semibold">
                  {state.unknownStatusCount}
                  {" — "}
                  {t.unknownStatus}
                </p>

                <p className="mt-1">
                  {t.unknownStatusPreview}
                </p>
              </div>
            )}

            {/* Transaction preview table */}

            {state.rows.length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-slate-300 bg-white">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead className="bg-slate-100 text-slate-800">
                    <tr>
                      <th className="p-3">
                        {t.date}
                      </th>

                      <th className="p-3">
                        {t.person}
                      </th>

                      <th className="p-3">
                        {t.purpose}
                      </th>

                      <th className="p-3 text-right">
                        {t.amount}
                      </th>

                      <th className="p-3">
                        {t.match}
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {state.rows.map((row) => (
                      <tr
                        key={row.sourceRowNumber}
                        className="border-t border-slate-200"
                      >
                        <td className="whitespace-nowrap p-3">
                          {row.bookingDate}
                        </td>

                        <td className="p-3">
                          {row.counterpartyName ?? "—"}
                        </td>

                        <td className="max-w-sm break-words p-3">
                          {row.remittanceInformation ?? "—"}
                        </td>

                        <td className="whitespace-nowrap p-3 text-right font-semibold">
                          {formatCents(
                            row.amountCents
                          )}
                        </td>

                        <td className="p-3">
                          {row.matchStatus === "suggested" ? (
                            <div className="space-y-1">
                              <span className="font-bold text-emerald-700">
                                {t.suggested}
                              </span>

                              <div>
                                {row.suggestedStudentName}
                              </div>

                              <div className="text-xs text-slate-500">
                                {row.forMonth}
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <span
                                className={
                                  row.amountCents < 0
                                    ? "font-bold text-slate-500"
                                    : row.matchStatus ===
                                        "needs_review"
                                      ? "font-bold text-amber-700"
                                      : "font-bold text-slate-600"
                                }
                              >
                                {row.amountCents < 0
                                  ? german
                                    ? "Kein Kursbeitrag"
                                    : "Aidat dışı"
                                  : row.matchStatus ===
                                      "needs_review"
                                    ? t.review
                                    : t.unmatched}
                              </span>

                              <div className="text-xs text-slate-500">
                                {getMatchReasonLabel(
                                  row.matchReason,
                                  german
                                )}

                                {row.amountCents > 0 &&
                                  row.periodHint.month &&
                                  row.periodHint.source !==
                                    "explicit" && (
                                    <div className="mt-1 text-xs font-medium text-amber-700">
                                      {german
                                        ? "Monatsvorschlag"
                                        : "Dönem önerisi"}
                                      :
                                      {" "}
                                      {row.periodHint.month.slice(
                                        0,
                                        7
                                      )}
                                      {" "}
                                      (
                                      {german
                                        ? "Bestätigung erforderlich"
                                        : "Onay gerekli"}
                                      )
                                    </div>
                                  )}
                              </div>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-300 bg-white p-4 text-sm text-slate-600">
                {t.empty}
              </div>
            )}

            <p className="text-sm text-slate-600">
              {t.limited} {t.warning}
            </p>

            {/* Permanent import confirmation */}

            <BankImportConfirmation
              key={previewVersion}
              german={german}
              file={previewedFile}
              preview={state}
              onImportBusyChange={setImportBusy}
            />

          </div>
        )}
    </section>
  );
}

function Summary({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-slate-300 bg-white p-4">
      <p className="text-sm text-slate-600">
        {label}
      </p>

      <p className="mt-1 text-xl font-bold text-slate-950">
        {value}
      </p>
    </div>
  );
}