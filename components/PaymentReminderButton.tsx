"use client";

import { useState } from "react";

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
        className="text-sm font-bold text-violet-700 hover:underline"
      >
        Hatırlatma Metni
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-reminder-title"
        >
          <div className="w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-bold tracking-widest text-violet-700">
                  ÖDEME HATIRLATMASI
                </p>

                <h3
                  id="payment-reminder-title"
                  className="mt-2 text-xl font-bold text-slate-900"
                >
                  Veliye gönderilecek metin
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  Türkçe veya Almanca metni seçip WhatsApp, SMS ya da e-posta
                  üzerinden gönderebilirsin.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-xl px-3 py-2 font-bold text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                aria-label="Pencereyi kapat"
              >
                ✕
              </button>
            </div>

            <div className="mt-6 flex rounded-2xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => changeLanguage("tr")}
                className={`flex-1 rounded-xl px-4 py-2 text-sm font-bold transition ${
                  language === "tr"
                    ? "bg-white text-violet-700 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Türkçe
              </button>

              <button
                type="button"
                onClick={() => changeLanguage("de")}
                className={`flex-1 rounded-xl px-4 py-2 text-sm font-bold transition ${
                  language === "de"
                    ? "bg-white text-violet-700 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Deutsch
              </button>
            </div>

            <textarea
              readOnly
              value={reminderText}
              className="mt-5 h-64 w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-700 outline-none"
            />

            {copyState === "error" && (
              <p className="mt-3 text-sm font-semibold text-red-700">
                Metin otomatik kopyalanamadı. Metni seçip manuel olarak
                kopyalayabilirsin.
              </p>
            )}

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-xl border border-slate-200 px-5 py-3 font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Kapat
              </button>

              <button
                type="button"
                onClick={copyReminderText}
                className="rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
              >
                {copyState === "copied"
                  ? "Kopyalandı ✓"
                  : language === "tr"
                    ? "Türkçe Metni Kopyala"
                    : "Deutschen Text kopieren"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}