"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

type ReminderLanguage = "tr" | "de";

type PaymentReminderButtonProps = {
  guardianName: string;
  studentName: string;
  monthValue: string;
  outstandingAmountText: string;
};

function formatMonth(monthValue: string, language: ReminderLanguage) {
  const locale = language === "tr" ? "tr-TR" : "de-DE";

  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
  }).format(new Date(`${monthValue}-01T12:00:00`));
}

function buildTurkishReminderText({
  guardianName,
  studentName,
  monthValue,
  outstandingAmountText,
}: PaymentReminderButtonProps) {
  const monthLabel = formatMonth(monthValue, "tr");

  return `Sayın ${guardianName},

${studentName} için ${monthLabel} dönemine ait kurs aidatında ${outstandingAmountText} açık bakiye görünmektedir.

Ödeme yapıldıysa lütfen bu mesajı dikkate almayınız.

Herhangi bir sorunuz olursa bizimle iletişime geçebilirsiniz.

Kunst- und Bildungsforum Bonn-Rhein-Sieg e.V.`;
}

function buildGermanReminderText({
  guardianName,
  studentName,
  monthValue,
  outstandingAmountText,
}: PaymentReminderButtonProps) {
  const monthLabel = formatMonth(monthValue, "de");

  return `Guten Tag ${guardianName},

für ${studentName} besteht für den Monat ${monthLabel} noch ein offener Kursbeitrag in Höhe von ${outstandingAmountText}.

Falls die Zahlung bereits erfolgt ist, betrachten Sie diese Nachricht bitte als gegenstandslos.

Bei Fragen können Sie sich gerne mit uns in Verbindung setzen.

Kunst- und Bildungsforum Bonn-Rhein-Sieg e.V.`;
}

export default function PaymentReminderButton(
  props: PaymentReminderButtonProps
) {
  const [isOpen, setIsOpen] = useState(false);
  const t = useTranslations("FinalI18nAudit6");
  const [language, setLanguage] = useState<ReminderLanguage>("tr");
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">(
    "idle"
  );

  const reminderText =
    language === "tr"
      ? buildTurkishReminderText(props)
      : buildGermanReminderText(props);

  async function copyReminderText() {
    try {
      await navigator.clipboard.writeText(reminderText);
      setCopyState("copied");

      window.setTimeout(() => {
        setCopyState("idle");
      }, 2500);
    } catch (error) {
      console.error("[Ödeme hatırlatma metni kopyalanamadı]", error);
      setCopyState("error");
    }
  }

  function changeLanguage(nextLanguage: ReminderLanguage) {
    setLanguage(nextLanguage);
    setCopyState("idle");
  }

  return (
    <>
      <button
  type="button"
  onClick={() => {
    setCopyState("idle");
    setLanguage("tr");
    setIsOpen(true);
  }}
  className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl border border-[#31596f] bg-[#31596f] px-4 py-2 text-sm font-black text-white shadow-sm transition hover:border-[#264253] hover:bg-[#264253] hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15 sm:flex-none"
>
  {t("paymentReminder.open")}
</button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-reminder-title"
        >
          <div className="w-full max-w-xl rounded-3xl border border-slate-300 bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-black tracking-widest text-[#264253]">
                  {t("paymentReminder.eyebrow")}
                </p>

                <h3
                  id="payment-reminder-title"
                  className="mt-2 text-xl font-black text-slate-950"
                >
                  {t("paymentReminder.title")}
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {t("paymentReminder.description")}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-300 bg-white font-black text-slate-500 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15"
                aria-label={t("paymentReminder.close")}
              >
                ✕
              </button>
            </div>

            <div
              className="mt-6 flex rounded-2xl border border-slate-300 bg-slate-100 p-1"
              role="group"
              aria-label={t("paymentReminder.language")}
            >
              <button
                type="button"
                onClick={() => changeLanguage("tr")}
                aria-pressed={language === "tr"}
                className={`min-h-10 flex-1 rounded-xl px-4 py-2 text-sm font-black transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15 ${
                  language === "tr"
                    ? "bg-white text-[#264253] shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Türkçe
              </button>

              <button
                type="button"
                onClick={() => changeLanguage("de")}
                aria-pressed={language === "de"}
                className={`min-h-10 flex-1 rounded-xl px-4 py-2 text-sm font-black transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15 ${
                  language === "de"
                    ? "bg-white text-[#264253] shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Deutsch
              </button>
            </div>

            <textarea
              readOnly
              value={reminderText}
              aria-label={t("paymentReminder.text")}
              className="mt-5 h-64 w-full resize-none rounded-2xl border border-slate-300 bg-slate-50 p-4 text-sm leading-6 text-slate-700 outline-none"
            />

            {copyState === "error" && (
              <p className="mt-3 text-sm font-semibold text-red-700">
                {t("paymentReminder.copyError")}
              </p>
            )}

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 font-bold text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15"
              >
                {t("paymentReminder.closeButton")}
              </button>

              <button
                type="button"
                onClick={copyReminderText}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-5 py-3 font-black text-white shadow-sm transition hover:from-[#1d3542] hover:to-[#264253] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/20"
              >
                {copyState === "copied"
                  ? t("paymentReminder.copied")
                  : language === "tr"
                    ? t("paymentReminder.turkishCopy")
                    : t("paymentReminder.germanCopy")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
