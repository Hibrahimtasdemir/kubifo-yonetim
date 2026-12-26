"use client";

import {
  useActionState,
  useState,
  startTransition,
  type FormEvent,
} from "react";

import {
  importBankCsv,
  type BankImportState,
} from "./import-actions";

import type {
  PreviewState,
} from "./actions";
import { buttonClass } from "@/lib/ui/button-class";

const initialState: BankImportState = {
  status: "idle",
  errorCode: null,

  batchId: null,

  totalRows: 0,
  importedCount: 0,
  reviewCount: 0,

  pendingBankCount: 0,
  zeroAmountCount: 0,
};

type Props = {
  german: boolean;
  file: File;
  preview: PreviewState;
  onImportBusyChange: (busy: boolean) => void;
};

export default function BankImportConfirmation({
  german,
  file,
  preview,
  onImportBusyChange,
}: Props) {
  const [confirmed, setConfirmed] =
    useState(false);

  const [state, importAction, pending] =
    useActionState(
      async (
        previousState: BankImportState,
        formData: FormData
      ) => {
        try {
          return await importBankCsv(
            previousState,
            formData
          );
        } finally {
          onImportBusyChange(false);
        }
      },
      initialState
    );

  const completed =
    state.status === "success" ||
    state.status === "duplicate";

  const canImport =
    !!preview.previewTicket &&
    !!preview.previewFileSha256 &&
    !!preview.previewEncoding &&
    !preview.importBlockReason &&
    preview.eligibleCount > 0;

  function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      !confirmed ||
      !canImport ||
      pending ||
      completed
    ) {
      return;
    }

    const formData = new FormData();

    formData.set("file", file);

    formData.set(
      "encoding",
      preview.previewEncoding!
    );

    formData.set(
      "previewEncoding",
      preview.previewEncoding!
    );

    formData.set(
      "previewFileSha256",
      preview.previewFileSha256!
    );

    formData.set(
      "previewTicket",
      preview.previewTicket!
    );

    formData.set(
      "confirmImport",
      "yes"
    );

    onImportBusyChange(true);

startTransition(() => {
  importAction(formData);
});
  }

  const t = german
    ? {
        title: "Bankbewegungen importieren",
        verified: "Quellkonto geprüft",
        count: "Zu importierende Buchungen",
        confirm: "Ich habe die Vorschau geprüft und bestätige den Import.",
        submit: "Bankbewegungen speichern",
        pending: "Wird gespeichert...",
        blocked: "Der Import ist für diese Datei nicht verfügbar.",
        success: "Bankbewegungen wurden gespeichert.",
        duplicate: "Diese CSV-Datei wurde bereits importiert.",
        review: "Manuelle Prüfung erforderlich",
        imported: "Importierte Buchungen",
        expired: "Die Vorschau ist abgelaufen oder ungültig. Bitte erneut prüfen.",
        error: "Der Import konnte nicht abgeschlossen werden.",
        accountMissing: "Das Bankkonto wurde noch nicht eingerichtet.",
        sourceMismatch: "Die Datei gehört nicht zum konfigurierten Bankkonto.",
        sourceNotConfigured: "Das Quellkonto ist noch nicht konfiguriert.",
        unknownStatus: "Der Buchungsstatus konnte nicht eindeutig bestimmt werden.",
        note: "Es werden keine Zahlungen oder Belege erstellt.",
      }
    : {
        title: "Banka hareketlerini aktar",
        verified: "Kaynak banka hesabı doğrulandı",
        count: "Aktarılacak banka hareketi",
        confirm: "Ön izlemeyi kontrol ettim ve aktarımı onaylıyorum.",
        submit: "Banka hareketlerini kaydet",
        pending: "Kaydediliyor...",
        blocked: "Bu dosya için aktarım yapılamıyor.",
        success: "Banka hareketleri kaydedildi.",
        duplicate: "Bu CSV dosyası daha önce aktarılmış.",
        review: "Manuel inceleme gerekli",
        imported: "Kaydedilen banka hareketi",
        expired: "Ön izlemenin süresi dolmuş veya ön izleme geçersiz. Lütfen dosyayı tekrar kontrol edin.",
        error: "Banka aktarımı tamamlanamadı.",
        accountMissing: "Finans banka hesabı henüz oluşturulmamış.",
        sourceMismatch: "Dosya tanımlı banka hesabına ait değil.",
        sourceNotConfigured: "Kaynak banka hesabı henüz yapılandırılmamış.",
        unknownStatus: "Banka hareketlerinin işlem durumu belirlenemedi.",
        note: "Hiçbir ödeme veya makbuz oluşturulmaz.",
      };

  function getErrorLabel(
    code: string | null
  ): string {
    switch (code) {
      case "BANK_IMPORT_PREVIEW_EXPIRED_OR_INVALID":
      case "BANK_IMPORT_FILE_CHANGED":
      case "BANK_IMPORT_PREVIEW_REQUIRED":
        return t.expired;

      case "BANK_IMPORT_ACCOUNT_NOT_AVAILABLE":
        return t.accountMissing;

      case "BANK_IMPORT_SOURCE_ACCOUNT_MISMATCH":
        return t.sourceMismatch;

      case "BANK_IMPORT_SOURCE_ACCOUNT_NOT_CONFIGURED":
        return t.sourceNotConfigured;

      case "BANK_IMPORT_UNKNOWN_BOOKING_STATUS":
        return t.unknownStatus;

      default:
        return t.error;
    }
  }

  if (!canImport) {
    return (
      <div
        role="status"
        className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
      >
        <p className="font-bold">
          {t.blocked}
        </p>

        <p className="mt-1">
          {getErrorLabel(
            preview.importBlockReason
          )}
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-slate-300 bg-white p-5 shadow-sm"
    >
      <h2 className="text-xl font-bold text-slate-950">
        {t.title}
      </h2>

      <p className="text-sm font-semibold text-emerald-700">
        {t.verified}
      </p>

      <p className="text-sm text-slate-700">
        {t.count}:{" "}
        <strong>
          {preview.eligibleCount}
        </strong>
      </p>

      {!completed && (
        <>
          <label className="flex items-start gap-3 text-sm text-slate-700">
            <input
              type="checkbox"
              required
              checked={confirmed}
              disabled={pending}
              onChange={(event) =>
                setConfirmed(
                  event.target.checked
                )
              }
              className="mt-1 h-4 w-4"
            />

            <span>
              {t.confirm}
            </span>
          </label>

          <button
            type="submit"
            disabled={!confirmed || pending}
            className={buttonClass({ variant: "primary" })}
          >
            {pending
              ? t.pending
              : t.submit}
          </button>
        </>
      )}

      {state.status === "error" && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800"
        >
          {getErrorLabel(
            state.errorCode
          )}
        </div>
      )}

      {state.status === "success" && (
        <div
          role="status"
          className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          <p className="font-bold">
            {t.success}
          </p>

          <p className="mt-2">
            {t.imported}:{" "}
            <strong>
              {state.importedCount}
            </strong>
          </p>

          <p>
            {t.review}:{" "}
            <strong>
              {state.reviewCount}
            </strong>
          </p>
        </div>
      )}

      {state.status === "duplicate" && (
        <div
          role="status"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          {t.duplicate}
        </div>
      )}

      <p className="text-xs text-slate-500">
        {t.note}
      </p>
    </form>
  );
}