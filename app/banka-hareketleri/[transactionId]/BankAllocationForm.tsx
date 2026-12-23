"use client";

import {
  useActionState,
  useState,
} from "react";

import Link from "next/link";

import {
  approveBankCourseFeeAction,
  reverseBankCourseFeeAction,
  type BankAllocationActionState,
} from "./actions";


type Props = {
  german: boolean;
  transactionId: string;
} & (
  | {
      mode: "approve";
      studentId: string;
      forMonth: string;
      amountCents: number;
    }
  | {
      mode: "reverse";
    }
);


const initialState: BankAllocationActionState = {
  status: "idle",
  errorCode: null,
  transactionId: null,
  paymentId: null,
};


function getErrorMessage(
  code: string | null,
  german: boolean
): string {

  switch (code) {

    case "BANK_ACTION_CONFIRMATION_REQUIRED":
      return german
        ? "Bitte bestätigen Sie den Vorgang."
        : "Lütfen işlemi onaylayın.";

    case "BANK_ACTION_SUGGESTION_CHANGED":
    case "BANK_APPROVAL_ALREADY_PAID":
    case "BANK_APPROVAL_AMOUNT_MISMATCH":
      return german
        ? "Der Beitragsstand oder Zuordnungsvorschlag hat sich geändert. Bitte laden Sie die Seite neu."
        : "Aidat durumu veya eşleştirme önerisi değişti. Lütfen sayfayı yenileyin.";

    case "BANK_APPROVAL_ALREADY_ALLOCATED":
    case "BANK_APPROVAL_INVALID_STATUS":
    case "BANK_REVERSAL_INVALID_STATUS":
      return german
        ? "Der Buchungsstatus hat sich geändert. Bitte prüfen Sie den aktuellen Stand."
        : "Banka hareketinin durumu değişti. Lütfen güncel durumu kontrol edin.";

    case "BANK_APPROVAL_DUPLICATE_REVIEW_REQUIRED":
    case "BANK_APPROVAL_FINGERPRINT_REQUIRED":
      return german
        ? "Eine manuelle Prüfung dieser Bankbewegung ist erforderlich."
        : "Bu banka hareketinin manuel olarak incelenmesi gerekiyor.";

    case "BANK_REVERSAL_INVALID_REASON":
      return german
        ? "Der Grund muss zwischen 10 und 500 Zeichen enthalten."
        : "Geri alma sebebi 10 ile 500 karakter arasında olmalıdır.";

    case "BANK_APPROVAL_FORBIDDEN":
    case "BANK_REVERSAL_FORBIDDEN":
      return german
        ? "Sie sind zu diesem Vorgang nicht berechtigt."
        : "Bu işlem için yetkiniz bulunmuyor.";

    case "BANK_ACTION_RESULT_UNCERTAIN":
      return german
        ? "Das Ergebnis konnte nicht sicher bestätigt werden. Laden Sie die Seite neu und prüfen Sie den Status, bevor Sie den Vorgang wiederholen."
        : "İşlemin sonucu kesin olarak doğrulanamadı. Tekrar işlem yapmadan önce sayfayı yenileyerek mevcut durumu kontrol edin.";

    default:
      return german
        ? "Der Vorgang konnte nicht abgeschlossen werden. Bitte prüfen Sie die Angaben und den aktuellen Status."
        : "İşlem tamamlanamadı. Lütfen bilgileri ve mevcut durumu kontrol edin.";
  }
}


export default function BankAllocationForm(
  props: Props
) {

  const [confirmed, setConfirmed] =
    useState(false);

  const [reason, setReason] =
    useState("");

  const isApproval = props.mode === "approve";

  const action = isApproval
    ? approveBankCourseFeeAction
    : reverseBankCourseFeeAction;

  const [state, formAction, pending] =
    useActionState(action, initialState);

  const german = props.german;

  const needsRefresh = (
    state.status === "error" &&
    [
      "BANK_ACTION_RESULT_UNCERTAIN",
      "BANK_ACTION_SUGGESTION_CHANGED",
      "BANK_APPROVAL_ALREADY_ALLOCATED",
      "BANK_APPROVAL_ALREADY_PAID",
      "BANK_APPROVAL_AMOUNT_MISMATCH",
      "BANK_APPROVAL_INVALID_STATUS",
      "BANK_REVERSAL_INVALID_STATUS",
    ].includes(state.errorCode ?? "")
  );

  const reasonValid = isApproval || (
    reason.trim().length >= 10 &&
    reason.trim().length <= 500
  );

  const completed = state.status === "success";

  if (completed) {
    return (
      <div
        role="status"
        className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
      >
        <p className="font-bold">
          {
            isApproval
              ? (
                  german
                    ? "Die Zahlung wurde erstellt."
                    : "Ödeme kaydı oluşturuldu."
                )
              : (
                  german
                    ? "Die Zuordnung wurde rückgängig gemacht."
                    : "Eşleştirme geri alındı."
                )
          }
        </p>

        {state.paymentId && (
          <Link
            href={`/odemeler/${encodeURIComponent(state.paymentId)}`}
            className="mt-2 inline-flex font-bold underline"
          >
            {
              german
                ? "Zahlung anzeigen"
                : "Ödemeyi görüntüle"
            }
          </Link>
        )}
      </div>
    );
  }

  return (
    <form
      action={formAction}
      className="mt-4 space-y-4 rounded-2xl border border-slate-200 bg-white p-4"
    >

      <input
        type="hidden"
        name="transactionId"
        value={props.transactionId}
      />

      {props.mode === "approve" ? (
        <>
          <input
            type="hidden"
            name="expectedStudentId"
            value={props.studentId}
          />

          <input
            type="hidden"
            name="expectedForMonth"
            value={props.forMonth}
          />

          <input
            type="hidden"
            name="expectedAmountCents"
            value={String(props.amountCents)}
          />
        </>
      ) : (
        <>
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            {
              german
                ? "Die verknüpfte Zahlung wird storniert und der Kursbeitrag wieder geöffnet. Die Zahlungshistorie bleibt erhalten."
                : "Bağlı ödeme iptal edilir ve aidat borcu yeniden açılır. Ödeme geçmişi korunur."
            }
          </div>

          <label className="block space-y-2">

            <span className="text-sm font-bold text-slate-700">
              {
                german
                  ? "Grund der Rücknahme"
                  : "Geri alma sebebi"
              }
            </span>

            <textarea
              name="reversalReason"
              required
              minLength={10}
              maxLength={500}
              rows={3}
              value={reason}
              disabled={pending || needsRefresh}
              onChange={(event) =>
                setReason(event.target.value)
              }
              className="w-full rounded-xl border border-slate-300 p-3 text-sm"
            />

            <span className="block text-right text-xs text-slate-500">
              {reason.length} / 500
            </span>

          </label>
        </>
      )}

      <label className="flex items-start gap-3 text-sm text-slate-700">

        <input
          type="checkbox"
          name={
            isApproval
              ? "confirmAllocation"
              : "confirmReversal"
          }
          value="yes"
          required
          checked={confirmed}
          disabled={pending || needsRefresh}
          onChange={(event) =>
            setConfirmed(event.target.checked)
          }
          className="mt-1 h-4 w-4 accent-[#264253]"
        />

        <span>
          {
            isApproval
              ? (
                  german
                    ? "Ich habe die Angaben geprüft und bestätige die Erstellung der Zahlung."
                    : "Bilgileri kontrol ettim ve ödeme kaydının oluşturulmasını onaylıyorum."
                )
              : (
                  german
                    ? "Ich bestätige die Rücknahme der Zuordnung und die Stornierung der verknüpften Zahlung."
                    : "Eşleştirmenin geri alınmasını ve bağlı ödemenin iptal edilmesini onaylıyorum."
                )
          }
        </span>

      </label>

      {state.status === "error" && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {getErrorMessage(
            state.errorCode,
            german
          )}
        </div>
      )}

      <div className="flex flex-wrap justify-end gap-3">

        {needsRefresh && (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-11 rounded-xl border border-slate-300 px-4 py-2 text-sm font-bold text-slate-700"
          >
            {
              german
                ? "Seite neu laden"
                : "Sayfayı yenile"
            }
          </button>
        )}

        <button
          type="submit"
          disabled={
            pending ||
            !confirmed ||
            !reasonValid ||
            needsRefresh
          }
          className={`min-h-11 rounded-xl px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50 ${
            isApproval
              ? "bg-[#264253]"
              : "bg-red-700"
          }`}
        >
          {
            pending
              ? (
                  german
                    ? "Wird verarbeitet..."
                    : "İşlem yapılıyor..."
                )
              : isApproval
                ? (
                    german
                      ? "Bestätigen und Zahlung erstellen"
                      : "Onayla ve Ödeme Oluştur"
                  )
                : (
                    german
                      ? "Zuordnung rückgängig machen"
                      : "Eşleştirmeyi Geri Al"
                  )
          }
        </button>

      </div>

    </form>
  );
}